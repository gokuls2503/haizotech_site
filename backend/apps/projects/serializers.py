from rest_framework import serializers

from apps.accounts.serializers import UserMiniSerializer
from apps.crm.serializers import ClientNameField

from .models import Activity, Milestone, Project, Task, TaskComment, TimeEntry


class ProjectSerializer(serializers.ModelSerializer):
    progress = serializers.IntegerField(read_only=True)
    task_total = serializers.IntegerField(read_only=True, default=0)
    task_done = serializers.IntegerField(read_only=True, default=0)
    client_name = ClientNameField()
    manager_detail = UserMiniSerializer(source="manager", read_only=True)
    members_detail = UserMiniSerializer(source="members", many=True, read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Project
        fields = "__all__"
        read_only_fields = ["code"]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        due = attrs.get("due_date", getattr(self.instance, "due_date", None))
        if start and due and due < start:
            raise serializers.ValidationError({"due_date": "Due date is before the start date."})
        if attrs.get("kind", getattr(self.instance, "kind", None)) == Project.Kind.PRODUCT:
            attrs["client"] = None  # our own work has no client
        return attrs

    def update(self, instance, validated_data):
        if validated_data.get("kind", instance.kind) != instance.kind:
            instance.code = ""  # it moves to the other list and takes the next number there
        return super().update(instance, validated_data)


class MilestoneSerializer(serializers.ModelSerializer):
    task_total = serializers.IntegerField(read_only=True, default=0)
    task_done = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Milestone
        fields = "__all__"


class TaskSerializer(serializers.ModelSerializer):
    assignee_detail = UserMiniSerializer(source="assignee", read_only=True)
    project_name = serializers.CharField(source="project.name", read_only=True)
    project_code = serializers.CharField(source="project.code", read_only=True)
    project_color = serializers.CharField(source="project.color", read_only=True)
    comment_count = serializers.IntegerField(read_only=True, default=0)
    logged_hours = serializers.DecimalField(max_digits=8, decimal_places=2, read_only=True, default=0)

    class Meta:
        model = Task
        fields = "__all__"
        read_only_fields = ["reporter", "completed_at"]

    def validate(self, attrs):
        project = attrs.get("project", getattr(self.instance, "project", None))
        milestone = attrs.get("milestone")
        if milestone and project and milestone.project_id != project.id:
            raise serializers.ValidationError({"milestone": "Milestone belongs to another project."})
        return attrs


class TaskCommentSerializer(serializers.ModelSerializer):
    author_detail = UserMiniSerializer(source="author", read_only=True)

    class Meta:
        model = TaskComment
        fields = "__all__"
        read_only_fields = ["author"]


class TimeEntrySerializer(serializers.ModelSerializer):
    user_detail = UserMiniSerializer(source="user", read_only=True)
    task_title = serializers.CharField(source="task.title", read_only=True)
    project_name = serializers.CharField(source="task.project.name", read_only=True)

    class Meta:
        model = TimeEntry
        fields = "__all__"
        read_only_fields = ["user"]

    def validate_hours(self, v):
        if v <= 0 or v > 24:
            raise serializers.ValidationError("Hours must be between 0 and 24.")
        return v


class ActivitySerializer(serializers.ModelSerializer):
    actor_detail = UserMiniSerializer(source="actor", read_only=True)
    project_name = serializers.CharField(source="project.name", read_only=True, default=None)

    class Meta:
        model = Activity
        fields = "__all__"
