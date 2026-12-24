"""Unauthenticated API used by the public website: /api/public/..."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.crm.views import PublicApplicationView, PublicEnquiryView, PublicSubscribeView

from . import views

router = DefaultRouter()
router.register("services", views.PublicServiceViewSet, basename="public-service")
router.register("products", views.PublicProductViewSet, basename="public-product")
router.register("industries", views.PublicIndustryViewSet, basename="public-industry")
router.register("testimonials", views.PublicTestimonialViewSet, basename="public-testimonial")
router.register("case-studies", views.PublicCaseStudyViewSet, basename="public-case-study")
router.register("posts", views.PublicBlogPostViewSet, basename="public-post")
router.register("jobs", views.PublicJobViewSet, basename="public-job")

urlpatterns = [
    path("settings/", views.PublicSettingsView.as_view(), name="public-settings"),
    path("content/", views.PublicContentView.as_view(), name="public-content"),
    path("enquiries/", PublicEnquiryView.as_view(), name="public-enquiry"),
    path("applications/", PublicApplicationView.as_view(), name="public-application"),
    path("subscribe/", PublicSubscribeView.as_view(), name="public-subscribe"),
    path("", include(router.urls)),
]
