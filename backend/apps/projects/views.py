from django.db import transaction
from django.db.models import Count, OuterRef, Q, Subquery, Sum
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from apps.accounts.permissions import ReadAnyWriteManager

from .models import Activity, Milestone, Project, Task, TaskComment, TimeEntry
from .serializers import (
    ActivitySerializer,
    MilestoneSerializer,
    ProjectSerializer,
    TaskCommentSerializer,
    TaskSerializer,
    TimeEntrySerializer,
)


def visible_projects(user):
    """Managers see every project; members see the ones they belong to."""
    qs = Project.objects.all()
    if user.is_manager_role:
        return qs
    return qs.filter(Q(manager=user) | Q(pk__in=user.projects.order_by().values("pk")))  # no join, so counts stay right


def check_project_access(user, project):
    if not visible_projects(user).filter(pk=project.pk).exists():
        raise PermissionDenied("You are not on this project.")


class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [ReadAnyWriteManager]
    search_fields = ["name", "code", "description", "client__name", "client__company"]
    filterset_fields = ["kind", "status", "priority", "client", "manager"]
    ordering_fields = ["updated_at", "created_at", "due_date", "name", "priority"]

    def get_queryset(self):
        return (
            visible_projects(self.request.user)
            .select_related("client", "manager")
            .prefetch_related("members")
            .annotate(
                task_total=Count("tasks", distinct=True),
                task_done=Count("tasks", filter=Q(tasks__status=Task.Status.DONE), distinct=True),
            )
            .order_by("-created_at", "-id")  # a stack: the newest on top
        )

    def perform_create(self, serializer):
        project = serializer.save()
        if not project.manager:
            project.manager = self.request.user
            project.save(update_fields=["manager"])
        Activity.log(self.request.user, "created project", project.name, project)

    def perform_update(self, serializer):
        old = serializer.instance.status
        project = serializer.save()
        if old != project.status:
            Activity.log(self.request.user, f"set status to {project.get_status_display()} on", project.name, project)

    @transaction.atomic
    def perform_destroy(self, instance):
        Activity.log(self.request.user, "deleted project", instance.name)
        instance.delete()

    @action(detail=True, methods=["get"])
    def summary(self, request, pk=None):
        project = self.get_object()
        tasks = project.tasks.all()
        hours = TimeEntry.objects.filter(task__project=project).aggregate(h=Sum("hours"))["h"] or 0
        estimate = tasks.aggregate(e=Sum("estimate_hours"))["e"] or 0
        return Response({
            "by_status": dict(tasks.values_list("status").annotate(c=Count("id")).values_list("status", "c")),
            "hours_logged": float(hours),
            "hours_estimated": float(estimate),
            "by_assignee": [
                {"name": r["assignee__first_name"] or r["assignee__username"] or "Unassigned", "count": r["c"]}
                for r in tasks.values("assignee__first_name", "assignee__username").annotate(c=Count("id"))
            ],
        })


class MilestoneViewSet(viewsets.ModelViewSet):
    serializer_class = MilestoneSerializer
    permission_classes = [ReadAnyWriteManager]
    filterset_fields = ["project", "is_done"]

    def get_queryset(self):
        return Milestone.objects.filter(project__in=visible_projects(self.request.user)).annotate(
            task_total=Count("tasks", distinct=True),
            task_done=Count("tasks", filter=Q(tasks__status=Task.Status.DONE), distinct=True),
        ).order_by("order", "due_date", "id")

    def perform_create(self, serializer):
        m = serializer.save()
        Activity.log(self.request.user, "added milestone", m.title, m.project)

    def perform_update(self, serializer):
        was_done = serializer.instance.is_done
        m = serializer.save()
        if m.is_done and not was_done:
            Activity.log(self.request.user, "completed milestone", m.title, m.project)


class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    search_fields = ["title", "description"]
    filterset_fields = ["project", "status", "priority", "assignee", "milestone"]
    ordering_fields = ["order", "due_date", "priority", "created_at", "updated_at"]

    def get_queryset(self):
        qs = (
            Task.objects.filter(project__in=visible_projects(self.request.user))
            .select_related("project", "assignee")
            .annotate(
                comment_count=Count("comments", distinct=True),
                # Subquery, so the comments join can't multiply the sum.
                logged_hours=Subquery(
                    TimeEntry.objects.filter(task=OuterRef("pk"))
                    .values("task")
                    .annotate(h=Sum("hours"))
                    .values("h")[:1]
                ),
            )
            .order_by("order", "-priority", "id")
        )
        if self.request.query_params.get("mine"):
            qs = qs.filter(assignee=self.request.user)
        if self.request.query_params.get("open"):
            qs = qs.exclude(status=Task.Status.DONE)
        return qs

    def perform_create(self, serializer):
        check_project_access(self.request.user, serializer.validated_data["project"])
        task = serializer.save(reporter=self.request.user)
        Activity.log(self.request.user, "created task", task.title, task.project)

    def perform_update(self, serializer):
        if "project" in serializer.validated_data:
            check_project_access(self.request.user, serializer.validated_data["project"])
        old = serializer.instance.status
        task = serializer.save()
        if old != task.status:
            Activity.log(self.request.user, f"moved to {task.get_status_display()}:", task.title, task.project)

    def perform_destroy(self, instance):
        user = self.request.user
        if not (user.is_manager_role or instance.reporter_id == user.id):
            raise PermissionDenied("Only a manager or the task's creator can delete it.")
        Activity.log(user, "deleted task", instance.title, instance.project)
        instance.delete()

    class ReorderItem(serializers.Serializer):
        id = serializers.IntegerField()
        status = serializers.ChoiceField(choices=Task.Status.choices)
        order = serializers.IntegerField(min_value=0, max_value=2_147_483_647)

    @action(detail=False, methods=["post"])
    def reorder(self, request):
        """Kanban drag & drop: [{id, status, order}, ...]."""
        ser = self.ReorderItem(data=request.data, many=True)
        ser.is_valid(raise_exception=True)
        items = {i["id"]: i for i in ser.validated_data}
        tasks = Task.objects.filter(
            id__in=items.keys(), project__in=visible_projects(request.user)
        ).select_related("project")
        with transaction.atomic():
            for task in tasks:
                item = items[task.id]
                moved = task.status != item["status"]
                task.status, task.order = item["status"], item["order"]
                task.save()
                if moved:
                    Activity.log(request.user, f"moved to {task.get_status_display()}:", task.title, task.project)
        return Response(status=status.HTTP_204_NO_CONTENT)


class OwnedMixin:
    """Only the author can edit or delete their own entries."""

    owner_field = "author"

    def check_owner(self, instance):
        if getattr(instance, f"{self.owner_field}_id") != self.request.user.id and not self.request.user.is_manager_role:
            raise PermissionDenied("You can only change your own entries.")

    def perform_update(self, serializer):
        self.check_owner(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self.check_owner(instance)
        instance.delete()


class TaskCommentViewSet(OwnedMixin, viewsets.ModelViewSet):
    serializer_class = TaskCommentSerializer
    filterset_fields = ["task"]
    pagination_class = None

    def get_queryset(self):
        return TaskComment.objects.filter(
            task__project__in=visible_projects(self.request.user)
        ).select_related("author")

    def perform_create(self, serializer):
        task = serializer.validated_data["task"]
        check_project_access(self.request.user, task.project)
        serializer.save(author=self.request.user)
        Activity.log(self.request.user, "commented on", task.title, task.project)


class TimeEntryViewSet(OwnedMixin, viewsets.ModelViewSet):
    serializer_class = TimeEntrySerializer
    owner_field = "user"
    filterset_fields = ["task", "task__project", "user", "date"]
    ordering_fields = ["date", "hours"]

    def get_queryset(self):
        return TimeEntry.objects.filter(
            task__project__in=visible_projects(self.request.user)
        ).select_related("user", "task__project")

    def perform_create(self, serializer):
        task = serializer.validated_data["task"]
        check_project_access(self.request.user, task.project)
        entry = serializer.save(user=self.request.user)
        Activity.log(self.request.user, f"logged {entry.hours}h on", task.title, task.project)


class ActivityViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = ActivitySerializer
    filterset_fields = ["project", "actor"]

    def get_queryset(self):
        user = self.request.user
        qs = Activity.objects.select_related("actor", "project")
        if user.is_manager_role:
            return qs
        return qs.filter(project__in=visible_projects(user))
