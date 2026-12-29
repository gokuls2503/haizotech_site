import ipaddress
import logging
import os
from datetime import timedelta

from django.conf import settings
from django.http import FileResponse, Http404
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Case, Count, F, ProtectedError, Sum, Value, When
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.billing.recurring import correct_last, record_due
from apps.projects.models import Activity

from .models import Client, JobApplication, Lead, Subscriber, Subscription
from .serializers import (
    ClientSerializer,
    JobApplicationSerializer,
    LeadSerializer,
    PublicApplicationSerializer,
    PublicEnquirySerializer,
    SubscriberSerializer,
    SubscriptionSerializer,
)

log = logging.getLogger(__name__)


def client_ip(request):
    # Nginx sets X-Real-IP; X-Forwarded-For's first entry is client-controlled.
    ip = request.META.get("HTTP_X_REAL_IP") or request.META.get("REMOTE_ADDR")
    try:
        return str(ipaddress.ip_address(ip))
    except ValueError:  # e.g. empty behind a Unix socket; PostgreSQL only stores real addresses
        return None


def notify(subject, body):
    if not settings.NOTIFY_EMAILS:
        return
    try:
        send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, settings.NOTIFY_EMAILS)
    except Exception:  # never fail a visitor's submission because mail is down
        log.exception("Notification email failed")


# ---------------------------------------------------------------------------
# Public forms
# ---------------------------------------------------------------------------


class PublicFormView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_scope = "public_forms"

    def get_throttles(self):
        from rest_framework.throttling import ScopedRateThrottle

        return [ScopedRateThrottle()]


class PublicEnquiryView(PublicFormView):
    def post(self, request):
        ser = PublicEnquirySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data.pop("website", ""):
            return Response({"ok": True}, status=status.HTTP_201_CREATED)  # bot: pretend success
        lead = ser.save(ip_address=client_ip(request), source=Lead.Source.WEBSITE)
        Activity.log(None, "received enquiry from", lead.name)
        notify(
            f"New enquiry: {lead.name} ({lead.get_service_display()})",
            f"Name: {lead.name}\nEmail: {lead.email}\nCompany: {lead.company}\n"
            f"Service: {lead.get_service_display()}\nBudget: {lead.get_budget_display()}\n\n{lead.message}",
        )
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


class PublicApplicationView(PublicFormView):
    def post(self, request):
        ser = PublicApplicationSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        if ser.validated_data.pop("website", ""):
            return Response({"ok": True}, status=status.HTTP_201_CREATED)
        app = ser.save()
        Activity.log(None, "received application from", app.name)
        notify(f"New application: {app.name}", f"{app.name} <{app.email}> applied for {app.job or 'a general role'}.")
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


class PublicSubscribeView(PublicFormView):
    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        ser = SubscriberSerializer(data={"email": email})
        if not ser.is_valid():
            if Subscriber.objects.filter(email=email).exists():
                return Response({"ok": True})
            return Response(ser.errors, status=status.HTTP_400_BAD_REQUEST)
        ser.save()
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# Admin
# ---------------------------------------------------------------------------


class ClientViewSet(viewsets.ModelViewSet):
    serializer_class = ClientSerializer
    permission_classes = [IsManager]
    search_fields = ["name", "company", "email", "phone", "industry"]
    filterset_fields = ["is_active", "industry"]
    ordering_fields = ["name", "created_at"]

    def get_queryset(self):
        rows = Client.objects.annotate(project_count=Count("projects")).order_by("name")
        if self.action == "list":  # people who only asked for a quotation are listed when asked for
            rows = rows.filter(is_prospect=self.request.query_params.get("prospects") == "true")
        return rows

    @action(detail=True, methods=["post"])
    def promote(self, request, pk=None):
        """Someone who asked for a quotation becomes a client."""
        client = self.get_object()
        client.is_prospect = False
        client.save(update_fields=["is_prospect", "updated_at"])
        return Response(self.get_serializer(client).data)

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            message = "This client has quotations, invoices, payments or money to pay. Set them to inactive instead."
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)


class LeadViewSet(viewsets.ModelViewSet):
    serializer_class = LeadSerializer
    permission_classes = [IsManager]
    search_fields = ["name", "email", "company", "message"]
    filterset_fields = ["status", "service", "budget", "source", "assigned_to"]
    ordering_fields = ["created_at", "updated_at", "status", "value"]

    def get_queryset(self):
        return Lead.objects.select_related("assigned_to", "client")

    def perform_update(self, serializer):
        old = serializer.instance.status
        lead = serializer.save()
        if old != lead.status:
            Activity.log(self.request.user, f"moved lead to {lead.get_status_display()}:", lead.name)

    @action(detail=True, methods=["post"])
    def convert(self, request, pk=None):
        """Turn a lead into a client (and mark it won)."""
        with transaction.atomic():
            # locked, so a double click can't create two clients
            lead = Lead.objects.select_for_update().get(pk=self.get_object().pk)
            if not lead.client:
                lead.client = Client.objects.create(
                    name=lead.name, company=lead.company, email=lead.email, phone=lead.phone
                )
            lead.status = Lead.Status.WON
            lead.save()
            Activity.log(request.user, "converted lead to client:", str(lead.client))
        return Response(LeadSerializer(lead).data)

    @action(detail=False, methods=["get"])
    def choices(self, request):
        return Response({
            "status": Lead.Status.choices,
            "service": Lead.SERVICE_CHOICES,
            "budget": Lead.BUDGET_CHOICES,
            "source": Lead.Source.choices,
        })


class JobApplicationViewSet(viewsets.ModelViewSet):
    serializer_class = JobApplicationSerializer
    permission_classes = [IsManager]
    search_fields = ["name", "email", "cover_letter"]
    filterset_fields = ["status", "job"]
    ordering_fields = ["created_at", "status"]
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return JobApplication.objects.select_related("job")

    @action(detail=True, methods=["get"])
    def resume(self, request, pk=None):
        app = self.get_object()
        if not app.resume:
            raise Http404
        return FileResponse(app.resume.open("rb"), as_attachment=True, filename=os.path.basename(app.resume.name))


class SubscriberViewSet(viewsets.ModelViewSet):
    serializer_class = SubscriberSerializer
    permission_classes = [IsManager]
    search_fields = ["email"]
    filterset_fields = ["is_active"]
    queryset = Subscriber.objects.all()


def renewals_due(days=30):
    """Subscriptions renewing within `days`, including any whose date has already passed."""
    return (
        Subscription.objects.filter(
            status__in=[Subscription.Status.ACTIVE, Subscription.Status.TRIAL],
            next_renewal__lte=timezone.localdate() + timedelta(days=days),
        )
        .exclude(cycle=Subscription.Cycle.ONCE)
        .select_related("client")
    )


class SubscriptionViewSet(viewsets.ModelViewSet):
    serializer_class = SubscriptionSerializer
    permission_classes = [IsManager]
    search_fields = ["name", "provider", "plan", "account_email", "client__name", "client__company"]
    filterset_fields = ["category", "status", "cycle", "client"]
    ordering_fields = ["name", "next_renewal", "cost", "created_at"]

    def get_queryset(self):
        # cancelled ones sink to the bottom; the rest by nearest renewal
        ended = Case(When(status=Subscription.Status.CANCELLED, then=Value(1)), default=Value(0))
        return Subscription.objects.select_related("client").order_by(ended, F("next_renewal").asc(nulls_last=True), "name")

    @transaction.atomic
    def perform_create(self, serializer):
        record_due(serializer.save())

    @transaction.atomic
    def perform_update(self, serializer):
        old = Subscription.objects.get(pk=serializer.instance.pk)
        record_due(old)  # what was due under the old terms, before they change
        sub = serializer.save(charged_until=old.charged_until)
        if any(getattr(old, f) != getattr(sub, f) for f in ["cost", "cycle", "started_on", "next_renewal"]):
            correct_last(sub)
        else:
            record_due(sub)

    @action(detail=True, methods=["post"])
    def renew(self, request, pk=None):
        """Record a renewal: moves the date on by one billing cycle."""
        sub = self.get_object()
        if sub.cycle == Subscription.Cycle.ONCE:
            return Response({"detail": "A one-time payment doesn't renew."}, status=status.HTTP_400_BAD_REQUEST)
        if sub.status == Subscription.Status.CANCELLED:
            return Response({"detail": "This subscription is cancelled. Set it to active first."}, status=status.HTTP_400_BAD_REQUEST)
        sub.next_renewal = sub.renewal_after(timezone.localdate())
        sub.save(update_fields=["next_renewal", "updated_at"])
        record_due(sub)
        return Response(self.get_serializer(sub).data)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Totals for the top of the page. Cycles and currencies are kept apart, never converted."""
        payments = (
            Subscription.objects.filter(status=Subscription.Status.ACTIVE, cost__gt=0).order_by()
            .values("cycle", "currency").annotate(amount=Sum("cost"), count=Count("id")).order_by("-amount")
        )
        due = renewals_due()
        return Response({
            "total": Subscription.objects.count(),
            "active": Subscription.objects.filter(status=Subscription.Status.ACTIVE).count(),
            "by_category": dict(
                Subscription.objects.order_by().values_list("category").annotate(c=Count("id")).values_list("category", "c")
            ),
            "payments": list(payments),
            "due_count": due.count(),
            "overdue": due.filter(next_renewal__lt=timezone.localdate()).count(),
            "due": self.get_serializer(due[:6], many=True).data,
            "subscribers": Subscriber.objects.filter(is_active=True).count(),
        })
