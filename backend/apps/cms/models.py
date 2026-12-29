from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from django.utils.text import slugify

from apps.core.constraints import one_of
from apps.core.models import TimeStamped, save_with_unique


class SluggedMixin(models.Model):
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    slug_source = "title"

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        save = lambda: super(SluggedMixin, self).save(*args, **kwargs)  # noqa: E731
        return save() if self.slug else save_with_unique(self, "slug", self.free_slug, save)

    def free_slug(self):
        base = slugify(getattr(self, self.slug_source))[:120] or "item"
        slug, n = base, 2
        while type(self).objects.filter(slug=slug).exclude(pk=self.pk).exists():
            slug, n = f"{base}-{n}", n + 1
        return slug


class SiteSettings(TimeStamped):
    """Singleton: company details used across the site."""

    company_name = models.CharField(max_length=120, default="HaizoTech")
    tagline = models.CharField(max_length=200, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    whatsapp = models.CharField(max_length=40, blank=True, help_text="Digits only, with country code")
    address = models.TextField(blank=True, help_text="Working address, shown across the site")
    registered_address = models.TextField(blank=True, help_text="Shown in the footer")
    linkedin = models.URLField(blank=True)
    instagram = models.URLField(blank=True)
    response_time = models.CharField(max_length=60, default="within 24 hours")
    stats = models.JSONField(default=list, blank=True, help_text='[{"value": "100%", "label": "..."}]')
    announcement = models.CharField(max_length=200, blank=True, help_text="Optional top banner")

    class Meta:
        verbose_name = verbose_name_plural = "Site settings"
        constraints = [models.CheckConstraint(condition=models.Q(id=1), name="sitesettings_single_row")]

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj

    def __str__(self):
        return "Site settings"


class PageContent(TimeStamped):
    """Everything editable on one page, as JSON: section text, visibility and order.

    The shape and the original text live in frontend/src/content/schema.js; whatever is missing
    here falls back to that, so a page without a row simply shows its original content.
    """

    class Key(models.TextChoices):
        GLOBAL = "global", "Header, footer & shared"
        HOME = "home", "Home"
        SERVICES = "services", "Services & Solutions"
        PRODUCTS = "products", "Products"
        ABOUT = "about", "About"
        CAREERS = "careers", "Careers"
        BLOG = "blog", "Blog"
        CONTACT = "contact", "Contact"
        LEGAL = "legal", "Privacy & terms"

    key = models.CharField(max_length=20, choices=Key.choices, unique=True)
    data = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["key"]
        verbose_name_plural = "page content"

    def __str__(self):
        return self.get_key_display()


class Ordered(models.Model):
    order = models.PositiveIntegerField(default=0)
    is_published = models.BooleanField(default=True)

    class Meta:
        abstract = True
        ordering = ["order", "id"]


class Service(SluggedMixin, Ordered, TimeStamped):
    title = models.CharField(max_length=120)
    summary = models.CharField(max_length=300)
    description = models.TextField(blank=True, help_text="Markdown")
    icon = models.CharField(max_length=40, default="code", help_text="Lucide icon name")
    bullets = models.JSONField(default=list, blank=True)
    tech = models.JSONField(default=list, blank=True)
    is_core = models.BooleanField(default=False, help_text="Shown with a full detail page")

    class Meta(Ordered.Meta):
        pass

    def __str__(self):
        return self.title


class Product(SluggedMixin, Ordered, TimeStamped):
    slug_source = "name"

    name = models.CharField(max_length=120)
    tagline = models.CharField(max_length=200)
    summary = models.TextField()
    description = models.TextField(blank=True, help_text="Markdown")
    bullets = models.JSONField(default=list, blank=True)
    tech = models.JSONField(default=list, blank=True)
    status_label = models.CharField(max_length=60, blank=True)
    highlight = models.CharField(max_length=120, blank=True)
    image = models.CharField(max_length=500, blank=True, help_text="Image URL or /path")
    external_url = models.URLField(blank=True)
    accent = models.CharField(max_length=9, default="#1E82E8")
    use_animation = models.BooleanField(default=True, help_text="Show the built-in animation (if there is one) instead of the image")

    class Meta(Ordered.Meta):
        pass

    def __str__(self):
        return self.name


class Industry(Ordered, TimeStamped):
    name = models.CharField(max_length=120)
    tag = models.CharField(max_length=60, blank=True)
    description = models.CharField(max_length=300)
    icon = models.CharField(max_length=40, default="building-2")
    image = models.CharField(max_length=500, blank=True)

    class Meta(Ordered.Meta):
        verbose_name_plural = "industries"

    def __str__(self):
        return self.name


class Testimonial(Ordered, TimeStamped):
    name = models.CharField(max_length=120)
    role = models.CharField(max_length=120, blank=True)
    company = models.CharField(max_length=120, blank=True)
    quote = models.TextField()

    class Meta(Ordered.Meta):
        pass

    def __str__(self):
        return f"{self.name} ({self.company})"


class CardPreview(models.TextChoices):
    LIVE = "live", "Live website"
    IMAGE = "image", "Screenshot"


class CaseStudy(Ordered, TimeStamped):
    """A delivered (handed-over) client project shown on the Our work page, with the client's review."""

    Preview = CardPreview

    title = models.CharField(max_length=140, help_text="Project name, e.g. 'Fleet dispatch platform'")
    client_name = models.CharField(max_length=120)
    industry = models.CharField(max_length=80, blank=True)
    summary = models.TextField(help_text="What we built and why it mattered")
    outcomes = models.JSONField(default=list, blank=True, help_text="Short result bullets")
    tech = models.JSONField(default=list, blank=True)
    image = models.CharField(max_length=500, blank=True, help_text="Screenshot URL or /path")
    website_url = models.URLField(blank=True, help_text="The customer's live website or app")
    preview = models.CharField(max_length=8, choices=CardPreview.choices, default=CardPreview.LIVE, help_text="What the card shows")
    preview_status = models.CharField(max_length=12, blank=True, editable=False, help_text="Set on save: ok, blocked or unreachable")
    delivered = models.CharField(max_length=40, blank=True, help_text="e.g. 'Mar 2026'")
    accent = models.CharField(max_length=9, default="#1E82E8")
    # client review
    review = models.TextField(blank=True)
    reviewer_name = models.CharField(max_length=120, blank=True)
    reviewer_role = models.CharField(max_length=120, blank=True)
    rating = models.PositiveSmallIntegerField(null=True, blank=True, help_text="1–5", validators=[MinValueValidator(1), MaxValueValidator(5)])

    class Meta(Ordered.Meta):
        ordering = ["order", "-id"]  # the newest on top; a sort order set by hand comes first
        verbose_name = "client project"
        verbose_name_plural = "client projects"
        constraints = [
            models.CheckConstraint(condition=models.Q(rating__range=(1, 5)), name="casestudy_rating_range"),
            one_of("casestudy", "preview", CardPreview),
        ]

    def __str__(self):
        return f"{self.title} ({self.client_name})"


class PostStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"


class BlogPost(SluggedMixin, TimeStamped):
    Status = PostStatus

    title = models.CharField(max_length=200)
    excerpt = models.CharField(max_length=320, blank=True)
    body = models.TextField(help_text="Markdown")
    category = models.CharField(max_length=60, default="Engineering")
    tags = models.JSONField(default=list, blank=True)
    cover = models.CharField(max_length=500, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT)
    published_at = models.DateTimeField(null=True, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="posts"
    )

    class Meta:
        ordering = [models.F("published_at").desc(nulls_last=True), "-created_at"]
        constraints = [one_of("blogpost", "status", PostStatus)]

    @property
    def reading_minutes(self):
        return max(1, round(len(self.body.split()) / 220))

    def save(self, *args, **kwargs):
        if self.status == self.Status.PUBLISHED and not self.published_at:
            self.published_at = timezone.now()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class EmploymentType(models.TextChoices):
    FULL_TIME = "full_time", "Full-time"
    PART_TIME = "part_time", "Part-time"
    CONTRACT = "contract", "Contract"
    INTERNSHIP = "internship", "Internship"


class JobOpening(SluggedMixin, Ordered, TimeStamped):
    Type = EmploymentType

    title = models.CharField(max_length=140)
    department = models.CharField(max_length=80, default="Engineering")
    location = models.CharField(max_length=120, default="Coimbatore / Remote")
    employment_type = models.CharField(max_length=16, choices=Type.choices, default=Type.FULL_TIME)
    summary = models.CharField(max_length=300)
    description = models.TextField(blank=True, help_text="Markdown")
    requirements = models.JSONField(default=list, blank=True)
    is_open = models.BooleanField(default=True)

    class Meta(Ordered.Meta):
        constraints = [one_of("jobopening", "employment_type", EmploymentType)]

    def __str__(self):
        return self.title
