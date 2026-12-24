from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import TimeStamped

User = settings.AUTH_USER_MODEL


class Priority(models.IntegerChoices):
    LOW = 1, "Low"
    MEDIUM = 2, "Medium"
    HIGH = 3, "High"
    URGENT = 4, "Urgent"


class Project(TimeStamped):
    class Status(models.TextChoices):
        PLANNING = "planning", "Planning"
        ACTIVE = "active", "Active"
        ON_HOLD = "on_hold", "On hold"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    name = models.CharField(max_length=160)
    code = models.CharField(max_length=16, unique=True, blank=True)
    client = models.ForeignKey(
        "crm.Client", null=True, blank=True, on_delete=models.SET_NULL, related_name="projects"
    )
    description = models.TextField(blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.PLANNING)
    priority = models.IntegerField(choices=Priority.choices, default=Priority.MEDIUM)
    start_date = models.DateField(null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)
    budget = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    color = models.CharField(max_length=9, default="#1E82E8")
    manager = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="managed_projects"
    )
    members = models.ManyToManyField(User, blank=True, related_name="projects")
    repo_url = models.URLField(blank=True)
    staging_url = models.URLField(blank=True)

    class Meta:
        ordering = ["-updated_at"]

    def save(self, *args, **kwargs):
        if not self.code:
            last = Project.objects.order_by("-id").first()
            self.code = f"HZ-{(last.id + 1 if last else 1):03d}"
            while Project.objects.filter(code=self.code).exists():
                self.code = f"HZ-{int(self.code[3:]) + 1:03d}"
        super().save(*args, **kwargs)

    @property
    def progress(self):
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


class Task(TimeStamped):
    class Status(models.TextChoices):
        TODO = "todo", "To do"
        IN_PROGRESS = "in_progress", "In progress"
        REVIEW = "review", "In review"
        DONE = "done", "Done"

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
    estimate_hours = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True)
    labels = models.JSONField(default=list, blank=True)
    order = models.PositiveIntegerField(default=0)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["order", "-priority", "id"]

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

    @classmethod
    def log(cls, actor, verb, target="", project=None):
        return cls.objects.create(actor=actor, verb=verb, target=str(target)[:240], project=project)
