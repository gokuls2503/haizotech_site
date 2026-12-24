from datetime import timedelta

from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.crm.models import JobApplication, Lead, add_months
from apps.crm.serializers import SubscriptionSerializer
from apps.crm.views import renewals_due
from apps.projects.models import Activity, Project, Task, TimeEntry
from apps.projects.serializers import ActivitySerializer, TaskSerializer
from apps.projects.views import visible_projects


class DashboardView(APIView):
    """One call that feeds the admin dashboard."""

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        now = timezone.now()
        projects = visible_projects(user)
        tasks = Task.objects.filter(project__in=projects)
        open_tasks = tasks.exclude(status=Task.Status.DONE)

        my_tasks = (
            open_tasks.filter(assignee=user)
            .select_related("project", "assignee")
            .order_by("due_date", "-priority")[:8]
        )

        week_start = today - timedelta(days=today.weekday())
        hours_week = (
            TimeEntry.objects.filter(user=user, date__gte=week_start).aggregate(h=Sum("hours"))["h"]
            or 0
        )

        data = {
            "projects": {
                "total": projects.count(),
                "by_status": dict(
                    projects.values_list("status").annotate(c=Count("id")).values_list("status", "c")
                ),
            },
            "tasks": {
                "open": open_tasks.count(),
                "overdue": open_tasks.filter(due_date__lt=today).count(),
                "overdue_mine": open_tasks.filter(assignee=user, due_date__lt=today).count(),
                "due_this_week": open_tasks.filter(
                    due_date__gte=today, due_date__lte=today + timedelta(days=7)
                ).count(),
                "completed_30d": tasks.filter(
                    status=Task.Status.DONE, completed_at__gte=now - timedelta(days=30)
                ).count(),
            },
            "my_tasks": TaskSerializer(my_tasks, many=True).data,
            "hours_this_week": float(hours_week),
            "recent_activity": ActivitySerializer(
                Activity.objects.filter(Q(project__in=projects) | Q(project__isnull=True))
                .select_related("actor", "project")[:12],
                many=True,
            ).data,
            "active_projects": [
                {
                    "id": p.id,
                    "name": p.name,
                    "code": p.code,
                    "color": p.color,
                    "progress": p.progress,
                    "due_date": p.due_date,
                    "status": p.status,
                    "client": p.client.name if p.client else None,
                }
                for p in projects.filter(status=Project.Status.ACTIVE)
                .select_related("client")
                .prefetch_related("tasks")[:6]
            ],
        }

        if user.is_manager_role:
            six_months_ago = add_months(today.replace(day=1), -5)
            monthly = (
                Lead.objects.filter(created_at__date__gte=six_months_ago)
                .annotate(m=TruncMonth("created_at"))
                .values("m")
                .annotate(c=Count("id"))
                .order_by("m")
            )
            counts = {(row["m"].year, row["m"].month): row["c"] for row in monthly}
            data["leads"] = {
                "new": Lead.objects.filter(status=Lead.Status.NEW).count(),
                "this_month": Lead.objects.filter(
                    created_at__date__gte=today.replace(day=1)
                ).count(),
                "by_status": dict(
                    Lead.objects.values_list("status").annotate(c=Count("id")).values_list("status", "c")
                ),
                "monthly": [  # months without enquiries count too
                    {"month": m.strftime("%b"), "count": counts.get((m.year, m.month), 0)}
                    for m in (add_months(six_months_ago, i) for i in range(6))
                ],
            }
            data["applications_new"] = JobApplication.objects.filter(
                status=JobApplication.Status.NEW
            ).count()

            due = renewals_due()
            data["renewals"] = {"count": due.count(), "items": SubscriptionSerializer(due[:4], many=True).data}

        return Response(data)
