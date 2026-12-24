import uuid

from django.core.files.storage import default_storage
from django.http import Http404
from rest_framework import generics, status, viewsets
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminRole, IsManager

from .models import BlogPost, CaseStudy, Industry, JobOpening, PageContent, Product, Service, SiteSettings, Testimonial
from .serializers import (
    BlogPostListSerializer,
    BlogPostSerializer,
    CaseStudySerializer,
    IndustrySerializer,
    JobOpeningSerializer,
    PageContentSerializer,
    ProductSerializer,
    ServiceSerializer,
    SiteSettingsSerializer,
    TestimonialSerializer,
)

# ---------------------------------------------------------------------------
# Public (read-only, no auth)
# ---------------------------------------------------------------------------


class PublicMixin:
    permission_classes = [AllowAny]
    authentication_classes = []
    pagination_class = None
    filter_backends = []


class PublicSettingsView(PublicMixin, generics.RetrieveAPIView):
    serializer_class = SiteSettingsSerializer

    def get_object(self):
        return SiteSettings.load()


class PublicContentView(PublicMixin, APIView):
    """All page content in one request: {"home": {...}, "global": {...}}."""

    def get(self, request):
        return Response(dict(PageContent.objects.values_list("key", "data")))


class PublicServiceViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = ServiceSerializer
    lookup_field = "slug"
    queryset = Service.objects.filter(is_published=True)


class PublicProductViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = ProductSerializer
    lookup_field = "slug"
    queryset = Product.objects.filter(is_published=True)


class PublicIndustryViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = IndustrySerializer
    queryset = Industry.objects.filter(is_published=True)


class PublicTestimonialViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = TestimonialSerializer
    queryset = Testimonial.objects.filter(is_published=True)


class PublicCaseStudyViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = CaseStudySerializer
    queryset = CaseStudy.objects.filter(is_published=True)


class PublicBlogPostViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    lookup_field = "slug"
    queryset = BlogPost.objects.filter(status=BlogPost.Status.PUBLISHED).select_related("author")

    def get_serializer_class(self):
        return BlogPostListSerializer if self.action == "list" else BlogPostSerializer


class PublicJobViewSet(PublicMixin, viewsets.ReadOnlyModelViewSet):
    serializer_class = JobOpeningSerializer
    lookup_field = "slug"
    queryset = JobOpening.objects.filter(is_published=True, is_open=True)


# ---------------------------------------------------------------------------
# Admin (managers and admins)
# ---------------------------------------------------------------------------


class ContentAdminViewSet(viewsets.ModelViewSet):
    permission_classes = [IsManager]
    search_fields = ["title"]
    ordering_fields = ["order", "created_at", "updated_at"]


class ServiceAdminViewSet(ContentAdminViewSet):
    serializer_class = ServiceSerializer
    queryset = Service.objects.all()
    filterset_fields = ["is_published", "is_core"]


class ProductAdminViewSet(ContentAdminViewSet):
    serializer_class = ProductSerializer
    queryset = Product.objects.all()
    search_fields = ["name", "tagline"]
    filterset_fields = ["is_published"]


class IndustryAdminViewSet(ContentAdminViewSet):
    serializer_class = IndustrySerializer
    queryset = Industry.objects.all()
    search_fields = ["name", "tag"]
    filterset_fields = ["is_published"]


class TestimonialAdminViewSet(ContentAdminViewSet):
    serializer_class = TestimonialSerializer
    queryset = Testimonial.objects.all()
    search_fields = ["name", "company", "quote"]
    filterset_fields = ["is_published"]


class CaseStudyAdminViewSet(ContentAdminViewSet):
    serializer_class = CaseStudySerializer
    queryset = CaseStudy.objects.all()
    search_fields = ["title", "client_name", "industry", "review"]
    filterset_fields = ["is_published"]


class BlogPostAdminViewSet(ContentAdminViewSet):
    serializer_class = BlogPostSerializer
    queryset = BlogPost.objects.select_related("author")
    search_fields = ["title", "excerpt", "category"]
    filterset_fields = ["status", "category"]
    ordering_fields = ["published_at", "created_at", "updated_at"]

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class JobOpeningAdminViewSet(ContentAdminViewSet):
    serializer_class = JobOpeningSerializer
    queryset = JobOpening.objects.all()
    search_fields = ["title", "department"]
    filterset_fields = ["is_open", "is_published", "employment_type"]


class SiteSettingsAdminView(generics.RetrieveUpdateAPIView):
    serializer_class = SiteSettingsSerializer
    permission_classes = [IsAdminRole]

    def get_object(self):
        return SiteSettings.load()


class PageContentAdminView(generics.RetrieveUpdateAPIView):
    """One page's content. DELETE brings back the original text."""

    serializer_class = PageContentSerializer
    permission_classes = [IsManager]
    http_method_names = ["get", "put", "delete", "options"]

    def get_object(self):
        key = self.kwargs["key"]
        if key not in PageContent.Key.values:
            raise Http404
        return PageContent.objects.filter(key=key).first() or PageContent(key=key)

    def delete(self, request, *args, **kwargs):
        PageContent.objects.filter(key=self.get_object().key).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def image_extension(head):
    """File extension for the image types we accept, judged by content rather than by name.

    SVG is left out on purpose: it can carry scripts, and uploads are served from this site.
    """
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "png"
    if head.startswith(b"\xff\xd8\xff"):
        return "jpg"
    if head[:6] in (b"GIF87a", b"GIF89a"):
        return "gif"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "webp"
    if head[4:12] in (b"ftypavif", b"ftypavis"):
        return "avif"
    return None


class ImageUploadView(APIView):
    """Stores an image for use anywhere on the website and returns its address."""

    permission_classes = [IsManager]
    parser_classes = [MultiPartParser]
    MAX_BYTES = 8 * 1024 * 1024

    def post(self, request):
        f = request.FILES.get("file")
        if not f:
            return Response({"detail": "Choose an image to upload."}, status=status.HTTP_400_BAD_REQUEST)
        if f.size > self.MAX_BYTES:
            return Response({"detail": "The image is over 8 MB. Make it smaller and try again."}, status=status.HTTP_400_BAD_REQUEST)
        ext = image_extension(f.read(16))
        if not ext:
            return Response({"detail": "Use a JPG, PNG, WebP, AVIF or GIF image."}, status=status.HTTP_400_BAD_REQUEST)
        f.seek(0)
        name = default_storage.save(f"site/{uuid.uuid4().hex}.{ext}", f)
        return Response({"url": default_storage.url(name)}, status=status.HTTP_201_CREATED)
