from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView

from .permissions import ReadAnyWriteAdmin
from .serializers import (
    ChangePasswordSerializer,
    EmailTokenObtainSerializer,
    MeSerializer,
    UserSerializer,
)

User = get_user_model()


class LoginView(TokenObtainPairView):
    serializer_class = EmailTokenObtainSerializer
    throttle_scope = "login"

    def post(self, request, *args, **kwargs):
        if not settings.PASSWORD_LOGIN:
            raise PermissionDenied("Password sign-in is turned off. Use Google.")
        return super().post(request, *args, **kwargs)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class ChangePasswordView(generics.GenericAPIView):
    serializer_class = ChangePasswordSerializer
    permission_classes = [IsAuthenticated]

    def post(self, request):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        request.user.set_password(ser.validated_data["new_password"])
        request.user.save()
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserViewSet(viewsets.ModelViewSet):
    """Team management. Everyone can list (for assignee pickers); admins edit."""

    serializer_class = UserSerializer
    permission_classes = [ReadAnyWriteAdmin]
    search_fields = ["first_name", "last_name", "email", "username", "title"]
    filterset_fields = ["role", "is_active"]
    ordering_fields = ["first_name", "date_joined", "last_login"]

    def get_queryset(self):
        return User.objects.all()

    def perform_destroy(self, instance):
        # Deactivate instead of deleting, so project history stays intact.
        instance.is_active = False
        instance.save(update_fields=["is_active"])

    @action(detail=False, methods=["get"])
    def lookup(self, request):
        users = User.objects.filter(is_active=True)
        return Response([{"id": u.id, "name": u.display_name, "avatar_color": u.avatar_color} for u in users])
