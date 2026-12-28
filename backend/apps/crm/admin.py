from django.contrib import admin

from .models import Client, JobApplication, Lead, Subscriber, Subscription


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ["name", "email", "service", "budget", "status", "created_at"]
    list_filter = ["status", "service", "budget", "source"]
    search_fields = ["name", "email", "company"]


@admin.register(Client)
class ClientAdmin(admin.ModelAdmin):
    list_display = ["name", "company", "email", "is_active", "is_prospect"]
    list_filter = ["is_active", "is_prospect"]
    search_fields = ["name", "company", "email"]


@admin.register(JobApplication)
class JobApplicationAdmin(admin.ModelAdmin):
    list_display = ["name", "email", "job", "status", "created_at"]
    list_filter = ["status"]


admin.site.register(Subscriber)


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "provider", "cost", "currency", "cycle", "next_renewal", "status"]
    list_filter = ["category", "status", "cycle"]
    search_fields = ["name", "provider"]
