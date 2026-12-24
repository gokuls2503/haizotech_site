import json

from rest_framework import serializers

from .models import BlogPost, CaseStudy, Industry, JobOpening, PageContent, Product, Service, SiteSettings, Testimonial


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
        if len(json.dumps(value)) > self.MAX_BYTES:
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

    def validate_rating(self, value):
        if value is not None and not 1 <= value <= 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value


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
