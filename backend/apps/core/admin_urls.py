"""All authenticated (admin portal) API routes live under /api/admin/."""
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.accounts.views import UserViewSet
from apps.billing import views as billing
from apps.cms import views as cms
from apps.crm import views as crm
from apps.projects import views as projects

from .dashboard import DashboardView

router = DefaultRouter()
# team
router.register("users", UserViewSet, basename="user")
# content
router.register("services", cms.ServiceAdminViewSet, basename="service")
router.register("products", cms.ProductAdminViewSet, basename="product")
router.register("industries", cms.IndustryAdminViewSet, basename="industry")
router.register("testimonials", cms.TestimonialAdminViewSet, basename="testimonial")
router.register("case-studies", cms.CaseStudyAdminViewSet, basename="case-study")
router.register("posts", cms.BlogPostAdminViewSet, basename="post")
router.register("jobs", cms.JobOpeningAdminViewSet, basename="job")
# crm
router.register("clients", crm.ClientViewSet, basename="client")
router.register("leads", crm.LeadViewSet, basename="lead")
router.register("applications", crm.JobApplicationViewSet, basename="application")
router.register("subscriptions", crm.SubscriptionViewSet, basename="subscription")
router.register("subscribers", crm.SubscriberViewSet, basename="subscriber")
# projects
router.register("projects", projects.ProjectViewSet, basename="project")
router.register("milestones", projects.MilestoneViewSet, basename="milestone")
router.register("tasks", projects.TaskViewSet, basename="task")
router.register("comments", projects.TaskCommentViewSet, basename="comment")
router.register("time-entries", projects.TimeEntryViewSet, basename="timeentry")
router.register("activity", projects.ActivityViewSet, basename="activity")
# billing
router.register("quotations", billing.QuotationViewSet, basename="quotation")
router.register("invoices", billing.InvoiceViewSet, basename="invoice")
router.register("payments", billing.PaymentViewSet, basename="payment")
router.register("expenses", billing.ExpenseViewSet, basename="expense")
router.register("bank-accounts", billing.BankAccountViewSet, basename="bank-account")
router.register("receivables", billing.ReceivableViewSet, basename="receivable")
router.register("bank-transactions", billing.BankTransactionViewSet, basename="bank-transaction")

urlpatterns = [
    path("accounting/", billing.AccountingView.as_view(), name="accounting"),
    path("outstanding/", billing.OutstandingView.as_view(), name="outstanding"),
    path("billing-settings/", billing.BillingSettingsView.as_view(), name="billing-settings"),
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
    path("settings/", cms.SiteSettingsAdminView.as_view(), name="site-settings"),
    path("content/<slug:key>/", cms.PageContentAdminView.as_view(), name="page-content"),
    path("uploads/", cms.ImageUploadView.as_view(), name="image-upload"),
    path("", include(router.urls)),
]
