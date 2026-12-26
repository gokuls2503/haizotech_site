from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.validators import UniqueValidator
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserMiniSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="display_name", read_only=True)

    class Meta:
        model = User
        fields = ["id", "name", "email", "avatar_color", "title", "role"]


class UserSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="display_name", read_only=True)
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = [
            "id", "username", "email", "first_name", "last_name", "name", "role",
            "title", "phone", "avatar_color", "is_active", "last_login", "date_joined",
            "password",
        ]
        read_only_fields = ["last_login", "date_joined"]
        extra_kwargs = {
            "username": {"required": False},
            "email": {"validators": [UniqueValidator(User.objects.all(), message="Someone on the team already uses this email.", lookup="iexact")]},
        }

    def validate_password(self, value):
        if value:
            validate_password(value)
        return value

    def create(self, validated):
        password = validated.pop("password", None)
        validated.setdefault("username", validated["email"].split("@")[0])
        user = User(**validated)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated):
        password = validated.pop("password", None)
        if validated.get("email", instance.email).lower() != instance.email:
            instance.google_sub = None  # the old address's Google account loses access
        for k, v in validated.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class MeSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="display_name", read_only=True)
    is_manager = serializers.BooleanField(source="is_manager_role", read_only=True)
    is_admin = serializers.BooleanField(source="is_admin_role", read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "username", "email", "first_name", "last_name", "name", "role",
            "title", "phone", "avatar_color", "is_manager", "is_admin",
        ]
        read_only_fields = ["username", "role", "email"]


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField()
    new_password = serializers.CharField()

    def validate(self, attrs):
        user = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "Incorrect password."})
        validate_password(attrs["new_password"], user)
        return attrs


class EmailTokenObtainSerializer(TokenObtainPairSerializer):
    """Sign in with email (or username) + password."""

    def validate(self, attrs):
        login = attrs.get(self.username_field, "")
        if "@" in login:
            match = User.objects.filter(email=login.lower()).first()
            if match:
                attrs[self.username_field] = match.get_username()
        return super().validate(attrs)
