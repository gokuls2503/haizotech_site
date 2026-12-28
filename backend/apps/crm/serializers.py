from rest_framework import serializers
from rest_framework.validators import UniqueValidator

from apps.accounts.serializers import UserMiniSerializer

from .models import Client, JobApplication, Lead, Subscriber, Subscription

ALLOWED_RESUME_EXT = {".pdf", ".doc", ".docx"}
MAX_RESUME_BYTES = 5 * 1024 * 1024


class ClientNameField(serializers.ReadOnlyField):
    """The client's display name, or null when there is no client."""

    def __init__(self, **kwargs):
        super().__init__(source="client", **kwargs)

    def to_representation(self, value):
        return str(value)


class ClientSerializer(serializers.ModelSerializer):
    project_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Client
        fields = "__all__"

    def validate_gst_number(self, value):
        return value.upper()


class LeadSerializer(serializers.ModelSerializer):
    assigned_to_detail = UserMiniSerializer(source="assigned_to", read_only=True)
    service_label = serializers.CharField(source="get_service_display", read_only=True)
    budget_label = serializers.CharField(source="get_budget_display", read_only=True)
    client_name = ClientNameField()

    class Meta:
        model = Lead
        fields = "__all__"
        read_only_fields = ["ip_address"]


class PublicEnquirySerializer(serializers.ModelSerializer):
    # Honeypot: real visitors never see or fill this field.
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = Lead
        fields = ["name", "email", "company", "phone", "service", "budget", "message", "website"]

    def validate_message(self, value):
        if len(value.strip()) < 10:
            raise serializers.ValidationError("Tell us a little more about the project.")
        return value


class JobApplicationSerializer(serializers.ModelSerializer):
    job_title = serializers.CharField(source="job.title", read_only=True, default="General application")
    has_resume = serializers.SerializerMethodField()

    class Meta:
        model = JobApplication
        exclude = ["resume"]  # downloaded via /applications/<id>/resume/

    def get_has_resume(self, obj):
        return bool(obj.resume)


class PublicApplicationSerializer(serializers.ModelSerializer):
    website = serializers.CharField(required=False, allow_blank=True, write_only=True)

    class Meta:
        model = JobApplication
        fields = ["job", "name", "email", "phone", "portfolio_url", "resume", "cover_letter", "website"]

    def validate_resume(self, f):
        if not f:
            return f
        name = f.name.lower()
        if not any(name.endswith(ext) for ext in ALLOWED_RESUME_EXT):
            raise serializers.ValidationError("Upload a PDF or Word document.")
        if f.size > MAX_RESUME_BYTES:
            raise serializers.ValidationError("Résumé must be under 5 MB.")
        return f

    def validate_job(self, job):
        if job and not (job.is_open and job.is_published):
            raise serializers.ValidationError("This role is no longer open.")
        return job


class SubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subscriber
        fields = "__all__"
        extra_kwargs = {"email": {"validators": [UniqueValidator(Subscriber.objects.all(), message="This email is already on the list.", lookup="iexact")]}}


class SubscriptionSerializer(serializers.ModelSerializer):
    client_name = ClientNameField()
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    cycle_label = serializers.CharField(source="get_cycle_display", read_only=True)
    monthly_cost = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = Subscription
        fields = "__all__"
