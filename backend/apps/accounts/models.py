from django.contrib.auth.models import AbstractUser
from django.db import models

from apps.core.constraints import lowercase, one_of


class Role(models.TextChoices):
    ADMIN = "admin", "Admin"
    MANAGER = "manager", "Manager"
    MEMBER = "member", "Member"


class User(AbstractUser):
    """Staff account for the admin portal.

    Roles:
      admin   – everything, including team and site settings
      manager – projects, CRM and website content
      member  – projects they belong to and their own tasks
    """

    Role = Role

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.MEMBER)
    title = models.CharField(max_length=120, blank=True)
    phone = models.CharField(max_length=40, blank=True)
    avatar_color = models.CharField(max_length=9, default="#1E82E8")
    # Google's permanent account id, set the first time this person signs in with Google.
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True, editable=False)

    class Meta:
        ordering = ["first_name", "username"]
        constraints = [one_of("user", "role", Role), lowercase("user", "email")]

    def save(self, *args, **kwargs):
        self.email = self.email.lower()
        super().save(*args, **kwargs)

    @property
    def is_admin_role(self):
        return self.is_superuser or self.role == self.Role.ADMIN

    @property
    def is_manager_role(self):
        return self.is_superuser or self.role in (self.Role.ADMIN, self.Role.MANAGER)

    @property
    def display_name(self):
        return self.get_full_name() or self.username

    def __str__(self):
        return self.display_name
