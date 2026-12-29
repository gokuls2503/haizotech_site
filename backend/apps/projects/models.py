from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.constraints import at_least, one_of
from apps.core.models import TimeStamped, save_with_unique

User = settings.AUTH_USER_MODEL


class Priority(models.IntegerChoices):
    LOW = 1, "Low"
    MEDIUM = 2, "Medium"
    HIGH = 3, "High"
    URGENT = 4, "Urgent"


class ProjectStatus(models.TextChoices):
    PLANNING = "planning", "Planning"
    ACTIVE = "active", "Active"
    ON_HOLD = "on_hold", "On hold"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class ProjectKind(models.TextChoices):
    CLIENT = "client", "Client project"
    PRODUCT = "product", "Our product"


class Project(TimeStamped):
    """Work for a client (HTC-001) or on one of our own products (HTP-001)."""

    Status = ProjectStatus
    Kind = ProjectKind
    PREFIXES = {ProjectKind.CLIENT: "HTC", ProjectKind.PRODUCT: "HTP"}

    name = models.CharField(max_length=160)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.CLIENT)
    code = models.CharField(max_length=16, unique=True, blank=True)
    client = models.ForeignKey(
        "crm.Client", null=True, blank=True, on_delete=models.SET_NULL, related_name="projects"
    )
    description = models.TextField(blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PLANNING)
    priority = models.IntegerField(choices=Priority.choices, default=Priority.MEDIUM)
    start_date = models.DateField(null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)
    budget = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True, validators=[MinValueValidator(0)])
    payment_due_on = models.DateField(null=True, blank=True, help_text="When the budget has to be paid; the due date of the work counts without it")
    color = models.CharField(max_length=9, default="#1E82E8")
    manager = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="managed_projects"
    )
    members = models.ManyToManyField(User, blank=True, related_name="projects")
    repo_url = models.URLField(blank=True)
    staging_url = models.URLField(blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            one_of("project", "kind", ProjectKind), one_of("project", "status", ProjectStatus), one_of("project", "priority", Priority), at_least("project", "budget"),
            models.CheckConstraint(condition=models.Q(due_date__gte=models.F("start_date")), name="project_dates_in_order"),
        ]

    def save(self, *args, **kwargs):
        save = lambda: super(Project, self).save(*args, **kwargs)  # noqa: E731
        return save() if self.code else save_with_unique(self, "code", self.free_code, save)

    def free_code(self):
        """The next number of this kind: client projects and products are counted apart."""
        stem = f"{self.PREFIXES[self.kind]}-"
        used = Project.objects.filter(code__startswith=stem).values_list("code", flat=True)
        return f"{stem}{max((int(n) for c in used if (n := c[len(stem):]).isdecimal()), default=0) + 1:03d}"

    @property
    def progress(self):
        """Share of tasks done; a completed project is always at 100."""
        if self.status == ProjectStatus.COMPLETED:
            return 100
        total = getattr(self, "task_total", None)
        done = getattr(self, "task_done", None)
        if total is None:
            tasks = list(self.tasks.all())
            total = len(tasks)
            done = sum(1 for t in tasks if t.status == Task.Status.DONE)
        return round(100 * done / total) if total else 0

    def __str__(self):
        return f"{self.code} · {self.name}"


class Milestone(TimeStamped):
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="milestones")
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    due_date = models.DateField(null=True, blank=True)
    is_done = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "due_date", "id"]

    def __str__(self):
        return self.title


class TaskStatus(models.TextChoices):
    TODO = "todo", "To do"
    IN_PROGRESS = "in_progress", "In progress"
    REVIEW = "review", "In review"
    DONE = "done", "Done"


class Task(TimeStamped):
    Status = TaskStatus

    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name="tasks")
    milestone = models.ForeignKey(
        Milestone, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks"
    )
    title = models.CharField(max_length=240)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.TODO)
    priority = models.IntegerField(choices=Priority.choices, default=Priority.MEDIUM)
    assignee = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks"
    )
    reporter = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="reported_tasks"
    )
    due_date = models.DateField(null=True, blank=True)
    estimate_hours = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True, validators=[MinValueValidator(0)])
    labels = models.JSONField(default=list, blank=True)
    order = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["order", "-priority", "id"]
        constraints = [one_of("task", "status", TaskStatus), one_of("task", "priority", Priority), at_least("task", "estimate_hours")]
        indexes = [
            # someone's open tasks, by date
            models.Index(fields=["assignee", "due_date"], condition=~models.Q(status="done"), name="task_open_by_assignee"),
        ]

    def save(self, *args, **kwargs):
        if self.status == self.Status.DONE and not self.completed_at:
            self.completed_at = timezone.now()
        elif self.status != self.Status.DONE:
            self.completed_at = None
        super().save(*args, **kwargs)

    def __str__(self):
        return self.title


class TaskComment(TimeStamped):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="comments")
    author = models.ForeignKey(User, null=True, on_delete=models.SET_NULL)
    body = models.TextField()

    class Meta:
        ordering = ["created_at"]


class TimeEntry(TimeStamped):
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name="time_entries")
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="time_entries")
    date = models.DateField(default=timezone.localdate)
    hours = models.DecimalField(max_digits=5, decimal_places=2)
    note = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["-date", "-created_at"]
        verbose_name_plural = "time entries"
        constraints = [models.CheckConstraint(condition=models.Q(hours__gt=0, hours__lte=24), name="timeentry_hours_range")]
        indexes = [models.Index(fields=["user", "-date"], name="timeentry_user_date")]


class Activity(models.Model):
    """Human-readable feed: '<actor> <verb> <target>'."""

    project = models.ForeignKey(
        Project, null=True, blank=True, on_delete=models.CASCADE, related_name="activity"
    )
    actor = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    verb = models.CharField(max_length=120)
    target = models.CharField(max_length=240, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name_plural = "activity"
        indexes = [
            models.Index(fields=["-created_at"], name="activity_recent"),
            models.Index(fields=["project", "-created_at"], name="activity_project_recent"),
        ]

    @classmethod
    def log(cls, actor, verb, target="", project=None):
        return cls.objects.create(actor=actor, verb=verb, target=str(target)[:240], project=project)
