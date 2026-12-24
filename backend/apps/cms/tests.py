import tempfile

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APITestCase

from apps.accounts.models import User

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 32


class PageContentTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.manager = User.objects.create_user("m", "m@test.local", "x", role="manager")
        self.member = User.objects.create_user("d", "d@test.local", "x", role="member")

    def test_edit_publish_and_reset(self):
        self.assertEqual(self.client.get("/api/public/content/").data, {})
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get("/api/admin/content/about/").data["data"], {})
        data = {"order": ["values"], "values": {"visible": False, "title": "Hi"}}
        r = self.client.put("/api/admin/content/about/", {"data": data}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get("/api/public/content/").data, {"about": data})
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.delete("/api/admin/content/about/").status_code, 204)
        self.assertEqual(self.client.get("/api/public/content/").data, {})

    def test_rejects_bad_input(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.put("/api/admin/content/nope/", {"data": {}}, format="json").status_code, 404)
        for bad in (["x"], "x", {"a": "x" * 300_001}):
            self.assertEqual(self.client.put("/api/admin/content/home/", {"data": bad}, format="json").status_code, 400)

    def test_only_managers(self):
        for user, code in ((None, 401), (self.member, 403)):
            self.client.force_authenticate(user)
            self.assertEqual(self.client.put("/api/admin/content/home/", {"data": {}}, format="json").status_code, code)
            self.assertEqual(self.client.post("/api/admin/uploads/", {}).status_code, code)

    def test_image_upload(self):
        self.client.force_authenticate(self.manager)
        up = lambda name, body: self.client.post("/api/admin/uploads/", {"file": SimpleUploadedFile(name, body)})
        with tempfile.TemporaryDirectory() as tmp, override_settings(MEDIA_ROOT=tmp):
            r = up("../../evil.html", PNG)
            self.assertEqual(r.status_code, 201, r.content)
            self.assertRegex(r.data["url"], r"^/media/site/[0-9a-f]{32}\.png$")
            self.assertEqual(up("a.png", b"<svg onload=alert(1)></svg>").status_code, 400)
            self.assertEqual(up("big.png", PNG + b"0" * (8 * 1024 * 1024)).status_code, 400)
            self.assertEqual(self.client.post("/api/admin/uploads/", {}).status_code, 400)
