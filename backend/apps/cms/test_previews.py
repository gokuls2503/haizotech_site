from unittest import mock

from django.test import SimpleTestCase, override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import User

from . import previews


@override_settings(ALLOWED_HOSTS=["our.site"])
class PreviewCheckTests(SimpleTestCase):
    def allowed(self, **headers):
        return previews.allows_framing("https://client.com/", {k.replace("_", "-"): v for k, v in headers.items()})

    def test_headers(self):
        self.assertTrue(self.allowed())
        self.assertFalse(self.allowed(X_Frame_Options="DENY"))
        self.assertFalse(self.allowed(X_Frame_Options="SAMEORIGIN"))
        csp = lambda v: self.allowed(Content_Security_Policy=v)  # noqa: E731
        self.assertTrue(csp("default-src 'self'"))
        self.assertFalse(csp("default-src *; frame-ancestors 'self'"))
        self.assertFalse(csp("frame-ancestors 'none'"))
        self.assertFalse(csp("frame-ancestors https://other.site"))
        self.assertTrue(csp("frame-ancestors 'self' https://our.site"))
        self.assertFalse(csp("frame-ancestors *, frame-ancestors 'none'"))
        self.assertTrue(self.allowed(Content_Security_Policy="frame-ancestors *", X_Frame_Options="DENY"))

    def test_private_addresses_are_never_fetched(self):
        with mock.patch.object(previews.requests, "get") as get:
            for host in ["localhost", "127.0.0.1", "10.0.0.5", "169.254.169.254", "[::1]"]:
                self.assertEqual(previews.check(f"http://{host}/"), "unreachable", host)
        get.assert_not_called()

    def test_redirect_to_a_private_address_is_not_followed(self):
        first = mock.MagicMock(is_redirect=True, headers={"Location": "https://127.0.0.1/"})
        first.__enter__.return_value = first
        with mock.patch.object(previews, "is_public", lambda h: h == "client.com"), \
                mock.patch.object(previews.requests, "get", return_value=first) as get:
            self.assertEqual(previews.check("http://client.com/"), "unreachable")
        self.assertEqual([c.args[0] for c in get.call_args_list], ["https://client.com/"])


class PreviewSaveTests(APITestCase):
    def test_status_follows_the_link_and_cannot_be_sent(self):
        self.client.force_authenticate(User.objects.create_user("m", "m@test.local", "x", role="manager"))
        body = {"title": "T", "client_name": "C", "summary": "S", "website_url": "https://a.com", "preview_status": "ok"}
        with mock.patch("apps.cms.serializers.check_preview", return_value="blocked") as check:
            r = self.client.post("/api/admin/case-studies/", body, format="json")
            self.assertEqual((r.status_code, r.data["preview"], r.data["preview_status"]), (201, "live", "blocked"))
            url = f"/api/admin/case-studies/{r.data['id']}/"
            self.client.patch(url, {"is_published": False}, format="json")
            self.assertEqual(check.call_count, 1)  # nothing about the preview changed
            check.return_value = "ok"
            self.assertEqual(self.client.patch(url, {"website_url": "https://b.com"}, format="json").data["preview_status"], "ok")
            self.assertEqual(self.client.patch(url, {"preview": "image"}, format="json").data["preview_status"], "")
            self.assertEqual(self.client.patch(url, {"preview": "live", "website_url": ""}, format="json").data["preview_status"], "")
            self.assertEqual(check.call_count, 2)
            self.assertEqual(self.client.patch(url, {"preview": "x"}, format="json").status_code, 400)
