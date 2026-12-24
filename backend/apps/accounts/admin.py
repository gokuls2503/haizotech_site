from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["username", "email", "first_name", "last_name", "role", "is_active"]
    list_filter = ["role", "is_active", "is_superuser"]
    fieldsets = BaseUserAdmin.fieldsets + (
        ("HaizoTech", {"fields": ("role", "title", "phone", "avatar_color")}),
    )

    def save_model(self, request, obj, form, change):
        if "email" in form.changed_data:
            obj.google_sub = None  # the old address's Google account loses access
        super().save_model(request, obj, form, change)
