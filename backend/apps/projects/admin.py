from django.contrib import admin

from .models import Activity, Milestone, Project, Task, TaskComment, TimeEntry


class MilestoneInline(admin.TabularInline):
    model = Milestone
    extra = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ["code", "name", "client", "status", "due_date", "manager"]
    list_filter = ["status", "priority"]
    search_fields = ["name", "code"]
    filter_horizontal = ["members"]
    inlines = [MilestoneInline]


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ["title", "project", "status", "priority", "assignee", "due_date"]
    list_filter = ["status", "priority", "project"]
    search_fields = ["title"]


admin.site.register(TaskComment)
admin.site.register(TimeEntry)
admin.site.register(Activity)
