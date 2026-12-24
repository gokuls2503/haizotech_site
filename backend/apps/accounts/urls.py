from django.urls import path
from rest_framework_simplejwt.views import TokenBlacklistView, TokenRefreshView

from .google import GoogleCallbackView, GoogleFinishView, GoogleStartView, SignInOptionsView
from .views import ChangePasswordView, LoginView, MeView

urlpatterns = [
    path("login/", LoginView.as_view(), name="login"),
    path("options/", SignInOptionsView.as_view(), name="login-options"),
    path("google/start/", GoogleStartView.as_view(), name="google-start"),
    path("google/callback/", GoogleCallbackView.as_view(), name="google-callback"),
    path("google/finish/", GoogleFinishView.as_view(), name="google-finish"),
    path("refresh/", TokenRefreshView.as_view(), name="token-refresh"),
    path("logout/", TokenBlacklistView.as_view(), name="logout"),
    path("me/", MeView.as_view(), name="me"),
    path("change-password/", ChangePasswordView.as_view(), name="change-password"),
]
