from django.contrib import admin

from .models import BlogPost, CaseStudy, Industry, JobOpening, PageContent, Product, Service, SiteSettings, Testimonial

admin.site.register(SiteSettings)
admin.site.register(PageContent)


@admin.register(CaseStudy)
class CaseStudyAdmin(admin.ModelAdmin):
    list_display = ["title", "client_name", "rating", "order", "is_published"]


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ["title", "is_core", "order", "is_published"]
    list_editable = ["order", "is_published"]


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "status_label", "order", "is_published"]


@admin.register(Industry)
class IndustryAdmin(admin.ModelAdmin):
    list_display = ["name", "tag", "order", "is_published"]


@admin.register(BlogPost)
class BlogPostAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "status", "published_at"]
    list_filter = ["status", "category"]


admin.site.register(Testimonial)
admin.site.register(JobOpening)
