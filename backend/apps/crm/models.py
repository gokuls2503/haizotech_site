import calendar
from decimal import Decimal

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models

from apps.core.constraints import at_least, lowercase, one_of
from apps.core.models import TimeStamped


def private_storage():
    """Résumés live outside MEDIA_ROOT, so Nginx never serves them publicly.
    They are downloaded through an authenticated API endpoint instead."""
    return FileSystemStorage(location=settings.PRIVATE_MEDIA_ROOT)


def add_months(date, months):
    """Same day some months later, or the last day of a shorter month."""
    year, month = divmod(date.year * 12 + date.month - 1 + months, 12)
    return date.replace(year=year, month=month + 1, day=min(date.day, calendar.monthrange(year, month + 1)[1]))


gst_validator = RegexValidator(r"^\d{2}[A-Za-z0-9]{13}\Z", "A GST number has 15 letters and digits, starting with 2 digits.")


class Client(TimeStamped):
    name = models.CharField(max_length=160)
    company = models.CharField(max_length=160, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    website = models.URLField(blank=True)
    industry = models.CharField(max_length=80, blank=True)
    address = models.TextField(blank=True)
    gst_number = models.CharField(max_length=15, blank=True, validators=[gst_validator])
    notes = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.company or self.name


class LeadStatus(models.TextChoices):
    NEW = "new", "New"
    CONTACTED = "contacted", "Contacted"
    QUALIFIED = "qualified", "Qualified"
    PROPOSAL = "proposal", "Proposal sent"
    WON = "won", "Won"
    LOST = "lost", "Lost"


class LeadSource(models.TextChoices):
    WEBSITE = "website", "Website form"
    REFERRAL = "referral", "Referral"
    LINKEDIN = "linkedin", "LinkedIn"
    WHATSAPP = "whatsapp", "WhatsApp"
    OTHER = "other", "Other"


class Lead(TimeStamped):
    """An enquiry from the website contact form (or added by hand)."""

    Status = LeadStatus
    Source = LeadSource

    SERVICE_CHOICES = [
        ("custom_software", "Custom software"),
        ("web_mobile", "Web & mobile app"),
        ("ai_systems", "AI systems & integrations"),
        ("network_it", "Network & IT solutions"),
        ("not_sure", "Not sure yet"),
    ]
    BUDGET_CHOICES = [
        ("lt_2l", "Under ₹2L"),
        ("2_5l", "₹2–5L"),
        ("5_15l", "₹5–15L"),
        ("gt_15l", "₹15L+"),
        ("not_sure", "Not sure yet"),
    ]

    name = models.CharField(max_length=160)
    email = models.EmailField()
    company = models.CharField(max_length=160, blank=True)
    phone = models.CharField(max_length=40, blank=True)
    service = models.CharField(max_length=32, choices=SERVICE_CHOICES, default="not_sure")
    budget = models.CharField(max_length=16, choices=BUDGET_CHOICES, default="not_sure")
    message = models.TextField()
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    source = models.CharField(max_length=16, choices=Source.choices, default=Source.WEBSITE)
    value = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)])
    notes = models.TextField(blank=True)
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="leads"
    )
    client = models.ForeignKey(Client, null=True, blank=True, on_delete=models.SET_NULL, related_name="leads")
    ip_address = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [one_of("lead", "status", LeadStatus), one_of("lead", "source", LeadSource), at_least("lead", "value")]
        indexes = [
            models.Index(fields=["-created_at"], name="lead_recent"),
            models.Index(fields=["status", "-created_at"], name="lead_status_recent"),
        ]

    def __str__(self):
        return f"{self.name} – {self.get_service_display()}"


class ApplicationStatus(models.TextChoices):
    NEW = "new", "New"
    REVIEWING = "reviewing", "Reviewing"
    INTERVIEW = "interview", "Interview"
    OFFER = "offer", "Offer"
    HIRED = "hired", "Hired"
    REJECTED = "rejected", "Rejected"


class JobApplication(TimeStamped):
    Status = ApplicationStatus

    job = models.ForeignKey(
        "cms.JobOpening", null=True, blank=True, on_delete=models.SET_NULL, related_name="applications"
    )
    name = models.CharField(max_length=160)
    email = models.EmailField()
    phone = models.CharField(max_length=40, blank=True)
    portfolio_url = models.URLField(blank=True)
    resume = models.FileField(upload_to="resumes/%Y/%m/", storage=private_storage, blank=True)
    cover_letter = models.TextField(blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.NEW)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [one_of("application", "status", ApplicationStatus)]
        indexes = [models.Index(fields=["status", "-created_at"], name="application_status_recent")]

    def __str__(self):
        return f"{self.name} → {self.job or 'General'}"


class Subscriber(TimeStamped):
    email = models.EmailField(unique=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [lowercase("subscriber", "email")]

    def save(self, *args, **kwargs):
        self.email = self.email.lower()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class SubscriptionCategory(models.TextChoices):
    AI = "ai", "AI tools"
    DOMAIN = "domain", "Domains"
    HOSTING = "hosting", "Hosting & cloud"
    SOFTWARE = "software", "Software"
    OTHER = "other", "Other"


class SubscriptionStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    TRIAL = "trial", "Trial"
    PAUSED = "paused", "Paused"
    CANCELLED = "cancelled", "Cancelled"


class BillingCycle(models.TextChoices):
    MONTHLY = "monthly", "Every month"
    QUARTERLY = "quarterly", "Every 3 months"
    HALF_YEARLY = "half_yearly", "Every 6 months"
    YEARLY = "yearly", "Every year"
    TWO_YEARLY = "two_yearly", "Every 2 years"
    THREE_YEARLY = "three_yearly", "Every 3 years"
    ONCE = "once", "One-time payment"


class Currency(models.TextChoices):
    INR = "INR", "₹ INR"
    USD = "USD", "$ USD"
    EUR = "EUR", "€ EUR"
    GBP = "GBP", "£ GBP"


class Subscription(TimeStamped):
    """Something the company pays for on a schedule: AI tools, domains, hosting, software."""

    Category = SubscriptionCategory
    Status = SubscriptionStatus
    Cycle = BillingCycle
    Currency = Currency

    CYCLE_MONTHS = {
        Cycle.MONTHLY: 1, Cycle.QUARTERLY: 3, Cycle.HALF_YEARLY: 6,
        Cycle.YEARLY: 12, Cycle.TWO_YEARLY: 24, Cycle.THREE_YEARLY: 36,
    }

    name = models.CharField(max_length=160)
    provider = models.CharField(max_length=160, blank=True)
    category = models.CharField(max_length=16, choices=Category.choices, default=Category.OTHER)
    plan = models.CharField(max_length=120, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.ACTIVE)
    cost = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)])
    currency = models.CharField(max_length=3, choices=Currency.choices, default=Currency.INR)
    cycle = models.CharField(max_length=16, choices=Cycle.choices, default=Cycle.MONTHLY)
    started_on = models.DateField(null=True, blank=True)
    next_renewal = models.DateField(null=True, blank=True)
    auto_renew = models.BooleanField(default=True)
    account_email = models.EmailField(blank=True)
    payment_method = models.CharField(max_length=120, blank=True)
    website = models.URLField(blank=True)
    client = models.ForeignKey(Client, null=True, blank=True, on_delete=models.SET_NULL, related_name="subscriptions")
    notes = models.TextField(blank=True)

    class Meta:
        ordering = [models.F("next_renewal").asc(nulls_last=True), "name"]
        constraints = [
            one_of("subscription", "category", SubscriptionCategory), one_of("subscription", "status", SubscriptionStatus),
            one_of("subscription", "cycle", BillingCycle), one_of("subscription", "currency", Currency),
            at_least("subscription", "cost"),
        ]

    def __str__(self):
        return self.name

    @property
    def monthly_cost(self):
        """The price spread over its cycle, so monthly and yearly plans can be compared."""
        months = self.CYCLE_MONTHS.get(self.cycle)
        return (self.cost / months).quantize(Decimal("0.01")) if months and self.cost is not None else None

    def renewal_after(self, today):
        """The first renewal date after today, keeping the current rhythm."""
        step, start = self.CYCLE_MONTHS[self.cycle], self.next_renewal or today
        months, date = step, add_months(start, step)
        while date <= today:
            months += step
            date = add_months(start, months)
        return date
