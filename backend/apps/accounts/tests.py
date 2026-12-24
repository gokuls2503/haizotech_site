from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlparse
import time

import jwt
import requests
from django.core.cache import cache
from django.test import override_settings
from rest_framework.test import APITestCase

from .models import User

GOOGLE = dict(
    GOOGLE_LOGIN=True, GOOGLE_CLIENT_ID="cid", GOOGLE_CLIENT_SECRET="shh",
    GOOGLE_REDIRECT_URI="http://localhost:5173/api/auth/google/callback/",
)


@override_settings(**GOOGLE)
class GoogleLoginTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user("asha", "asha@test.local", "Str0ng!Pass#1", role="manager")

    def start(self):
        r = self.client.get("/api/auth/google/start/")
        self.assertEqual(r.status_code, 302)
        return {k: v[0] for k, v in parse_qs(urlparse(r["Location"]).query).items()}

    def callback(self, q, state=None, **claims):
        """Return from Google with an ID token carrying `claims`; gives the login page's result code."""
        body = {
            "iss": "https://accounts.google.com", "aud": "cid", "sub": "g-1", "exp": time.time() + 600,
            "email": "Asha@test.local", "email_verified": True, "nonce": q["nonce"], **claims,
        }
        token = jwt.encode(body, "x" * 32, algorithm="HS256")
        with patch("apps.accounts.google.requests.post", return_value=Mock(json=lambda: {"id_token": token})) as self.post:
            r = self.client.get("/api/auth/google/callback/", {"code": "c", "state": state or q["state"]})
        return parse_qs(urlparse(r["Location"]).query)["google"][0]

    def finish(self):
        return self.client.post("/api/auth/google/finish/")

    def test_full_sign_in(self):
        q = self.start()
        self.assertEqual((q["code_challenge_method"], q["response_type"]), ("S256", "code"))
        self.assertEqual(self.callback(q), "ok")
        self.assertIn("code_verifier", self.post.call_args.kwargs["data"])
        r = self.finish()
        self.assertEqual(r.status_code, 200)
        self.assertEqual(self.finish().status_code, 400)  # single use
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        self.assertEqual(self.client.get("/api/auth/me/").data["email"], "asha@test.local")
        self.user.refresh_from_db()
        self.assertEqual(self.user.google_sub, "g-1")
        self.assertIsNotNone(self.user.last_login)

    def test_only_active_team_members(self):
        self.assertEqual(self.callback(self.start(), email="stranger@test.local"), "unknown")
        self.assertEqual(self.callback(self.start(), email_verified=False), "unknown")
        self.assertEqual(self.finish().status_code, 400)
        self.assertEqual(User.objects.count(), 1)
        self.assertEqual(self.callback(self.start()), "ok")
        User.objects.update(is_active=False)
        self.assertEqual(self.finish().status_code, 400)
        self.assertEqual(self.callback(self.start()), "unknown")

    def test_second_google_account_cannot_take_over(self):
        self.assertEqual(self.callback(self.start()), "ok")
        self.assertEqual(self.callback(self.start(), sub="g-2"), "unknown")

    def test_changing_email_unlinks_google(self):
        self.callback(self.start())
        admin = User.objects.create_user("boss", "boss@test.local", "Str0ng!Pass#1", role="admin")
        self.client.force_authenticate(admin)
        url = f"/api/admin/users/{self.user.pk}/"
        self.client.patch(url, {"title": "Lead"})
        self.user.refresh_from_db()
        self.assertEqual(self.user.google_sub, "g-1")
        self.assertEqual(self.client.patch(url, {"email": "new@test.local"}).status_code, 200)
        self.user.refresh_from_db()
        self.assertIsNone(self.user.google_sub)

    def test_bad_state_and_replay(self):
        q = self.start()
        self.assertEqual(self.callback(q, state="forged"), "expired")
        self.assertEqual(self.callback(q), "expired")  # flow was used up
        self.post.assert_not_called()

    def test_bad_tokens(self):
        for bad in ({"nonce": "x"}, {"aud": "other"}, {"iss": "https://evil.example"}, {"exp": time.time() - 600}):
            self.assertEqual(self.callback(self.start(), **bad), "failed", bad)

    def test_cancel_and_google_down(self):
        q = self.start()
        r = self.client.get("/api/auth/google/callback/", {"error": "access_denied", "state": q["state"]})
        self.assertIn("google=cancelled", r["Location"])
        q = self.start()
        with patch("apps.accounts.google.requests.post", side_effect=requests.ConnectionError):
            r = self.client.get("/api/auth/google/callback/", {"code": "c", "state": q["state"]})
        self.assertIn("google=failed", r["Location"])

    def test_switches(self):
        creds = {"username": "asha@test.local", "password": "Str0ng!Pass#1"}
        self.assertEqual(self.client.post("/api/auth/login/", creds).status_code, 200)
        with override_settings(PASSWORD_LOGIN=False):
            self.assertEqual(self.client.post("/api/auth/login/", creds).status_code, 403)
            self.assertEqual(self.client.get("/api/auth/options/").data, {"google": True, "password": False})
        with override_settings(GOOGLE_LOGIN=False):
            self.assertIn("google=off", self.client.get("/api/auth/google/start/")["Location"])
