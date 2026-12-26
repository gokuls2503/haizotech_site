import json

from rest_framework import serializers

from .models import BlogPost, CaseStudy, Industry, JobOpening, PageContent, Product, Service, SiteSettings, Testimonial
from .previews import check as check_preview


class SiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSettings
        exclude = ["id", "created_at"]


class PageContentSerializer(serializers.ModelSerializer):
    MAX_BYTES = 300_000

    class Meta:
        model = PageContent
        fields = ["key", "data", "updated_at"]
        read_only_fields = ["key"]

    def validate_data(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError("Expected an object of sections.")
        text = json.dumps(value)
        if "\\u0000" in text:  # PostgreSQL cannot store this character
            raise serializers.ValidationError("The text contains a character that can't be saved.")
        if len(text) > self.MAX_BYTES:
            raise serializers.ValidationError("This page has too much content to save.")
        return value


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = "__all__"


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = "__all__"


class IndustrySerializer(serializers.ModelSerializer):
    class Meta:
        model = Industry
        fields = "__all__"


class TestimonialSerializer(serializers.ModelSerializer):
    class Meta:
        model = Testimonial
        fields = "__all__"


class CaseStudySerializer(serializers.ModelSerializer):
    class Meta:
        model = CaseStudy
        fields = "__all__"
        read_only_fields = ["preview_status"]

    def validate(self, attrs):
        if "website_url" in attrs or "preview" in attrs:
            url = attrs.get("website_url", getattr(self.instance, "website_url", ""))
            shows = attrs.get("preview", getattr(self.instance, "preview", CaseStudy.Preview.LIVE))
            attrs["preview_status"] = check_preview(url) if url and shows == CaseStudy.Preview.LIVE else ""
        return attrs


class BlogPostSerializer(serializers.ModelSerializer):
    reading_minutes = serializers.IntegerField(read_only=True)
    author_name = serializers.CharField(source="author.display_name", read_only=True, default=None)

    class Meta:
        model = BlogPost
        fields = "__all__"
        read_only_fields = ["author"]


class BlogPostListSerializer(BlogPostSerializer):
    class Meta(BlogPostSerializer.Meta):
        fields = None
        exclude = ["body"]


class JobOpeningSerializer(serializers.ModelSerializer):
    employment_type_label = serializers.CharField(source="get_employment_type_display", read_only=True)

    class Meta:
        model = JobOpening
        fields = "__all__"
