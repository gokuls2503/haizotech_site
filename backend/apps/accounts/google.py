"""Sign in with Google: OAuth 2.0 authorization code flow with PKCE (OpenID Connect).

  1. GET  /api/auth/google/start/     browser is sent to Google
  2. GET  /api/auth/google/callback/  Google sends it back with a one-time code
  3. POST /api/auth/google/finish/    the login page collects the usual JWT pair

The Django session ties the three steps to one browser, so tokens never appear in a URL.
Nobody can sign up this way: the Google address must belong to an active team account.
"""
import base64
import hashlib
import logging
import secrets
import time
from urllib.parse import urlencode

import jwt
import requests
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import update_last_login
from django.http import HttpResponseRedirect
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()
log = logging.getLogger(__name__)

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
ISSUERS = ["https://accounts.google.com", "accounts.google.com"]
FLOW_KEY = "google_flow"
USER_KEY = "google_user"
FLOW_SECONDS = 600
FINISH_SECONDS = 120


def back_to_login(result):
    return HttpResponseRedirect(f"/admin/login?{urlencode({'google': result})}")


def fetch_claims(code, flow):
    """Swap the one-time code for an ID token and return its checked claims."""
    r = requests.post(TOKEN_URL, timeout=10, data={
        "grant_type": "authorization_code",
        "code": code,
        "code_verifier": flow["verifier"],
        "client_id": settings.GOOGLE_CLIENT_ID,
        "client_secret": settings.GOOGLE_CLIENT_SECRET,
        "redirect_uri": settings.GOOGLE_REDIRECT_URI,
    })
    r.raise_for_status()
    # The token comes straight from Google over TLS, so OpenID Connect (core 3.1.3.7) lets the
    # connection stand in for the signature. Every claim is still checked.
    claims = jwt.decode(
        r.json()["id_token"],
        audience=settings.GOOGLE_CLIENT_ID,
        issuer=ISSUERS,
        leeway=30,
        options={
            "verify_signature": False, "verify_exp": True, "verify_aud": True, "verify_iss": True,
            "require": ["exp", "aud", "iss", "sub"],
        },
    )
    if not secrets.compare_digest(str(claims.get("nonce", "")), flow["nonce"]):
        raise jwt.InvalidTokenError("nonce mismatch")
    return claims


def find_user(claims):
    """The active team member for this Google account, or None. Links it on first use."""
    linked = User.objects.filter(google_sub=claims["sub"]).first()
    if linked:
        return linked if linked.is_active else None
    if claims.get("email_verified") is not True or not claims.get("email"):
        return None
    matches = list(User.objects.filter(email__iexact=claims["email"], is_active=True)[:2])
    if len(matches) != 1 or matches[0].google_sub:
        return None
    user = matches[0]
    user.google_sub = claims["sub"]
    user.save(update_fields=["google_sub"])
    return user


class PublicAuthView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]


class SignInOptionsView(PublicAuthView):
    """Tells the login page which ways in are switched on."""

    def get(self, request):
        return Response({"google": settings.GOOGLE_LOGIN, "password": settings.PASSWORD_LOGIN})


class GoogleStartView(PublicAuthView):
    def get(self, request):
        if not settings.GOOGLE_LOGIN:
            return back_to_login("off")
        flow = {
            "state": secrets.token_urlsafe(32),
            "nonce": secrets.token_urlsafe(32),
            "verifier": secrets.token_urlsafe(64),
            "at": time.time(),
        }
        request.session[FLOW_KEY] = flow
        challenge = base64.urlsafe_b64encode(hashlib.sha256(flow["verifier"].encode()).digest()).rstrip(b"=").decode()
        return HttpResponseRedirect(f"{AUTHORIZE_URL}?" + urlencode({
            "response_type": "code",
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "scope": "openid email",
            "state": flow["state"],
            "nonce": flow["nonce"],
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "prompt": "select_account",
        }))


class GoogleCallbackView(PublicAuthView):
    def get(self, request):
        flow = request.session.pop(FLOW_KEY, None)
        state = request.query_params.get("state", "")
        if (
            not settings.GOOGLE_LOGIN or not flow or time.time() - flow["at"] > FLOW_SECONDS
            or not secrets.compare_digest(state.encode(), flow["state"].encode())
        ):
            return back_to_login("expired")
        if request.query_params.get("error") == "access_denied":
            return back_to_login("cancelled")
        code = request.query_params.get("code")
        if not code:
            return back_to_login("failed")
        try:
            claims = fetch_claims(code, flow)
        except (requests.RequestException, jwt.InvalidTokenError, KeyError, ValueError) as e:
            log.warning("Google sign-in failed: %s", e)
            return back_to_login("failed")
        user = find_user(claims)
        if not user:
            return back_to_login("unknown")
        request.session[USER_KEY] = {"id": user.pk, "at": time.time()}
        return back_to_login("ok")


class GoogleFinishView(PublicAuthView):
    def post(self, request):
        done = request.session.pop(USER_KEY, None)
        user = None
        if done and time.time() - done["at"] <= FINISH_SECONDS:
            user = User.objects.filter(pk=done["id"], is_active=True).first()
        if not user:
            return Response({"detail": "Sign-in expired. Try again."}, status=status.HTTP_400_BAD_REQUEST)
        refresh = RefreshToken.for_user(user)
        update_last_login(None, user)
        return Response({"access": str(refresh.access_token), "refresh": str(refresh)})
