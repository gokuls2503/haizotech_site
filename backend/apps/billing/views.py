from datetime import date, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, F, Min, Sum
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsManager
from apps.cms.models import SiteSettings
from apps.crm.models import add_months

from .models import BankAccount, BankTransaction, BillingSettings, Expense, Invoice, Payment, Quotation, Receivable, invoice_for, year_start
from .outstanding import outstanding
from .recurring import record_all_due
from .serializers import (
    BankAccountSerializer, BankTransactionSerializer, BillingSettingsSerializer, ExpenseSerializer, InvoiceDetailSerializer,
    InvoiceSerializer, PaymentSerializer, QuotationSerializer, ReceivableSerializer,
)


SALES_START = date(2026, 8, 1)  # the monthly chart begins here, or earlier once older income is entered


def refuse(message):
    return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)


class MoneyViewSet(viewsets.ModelViewSet):
    """Managers only. Each write is one transaction, so the serializers can lock what they check."""

    permission_classes = [IsManager]

    @transaction.atomic
    def create(self, *args, **kwargs):
        return super().create(*args, **kwargs)

    @transaction.atomic
    def update(self, *args, **kwargs):
        return super().update(*args, **kwargs)


class QuotationViewSet(MoneyViewSet):
    serializer_class = QuotationSerializer
    search_fields = ["number", "client__name", "client__company", "project__name"]
    filterset_fields = ["status", "kind", "client", "project"]
    ordering_fields = ["issued_on", "total", "number"]
    queryset = Quotation.objects.select_related("client", "project", "invoice")

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def invoice(self, request, pk=None):
        """Turn an agreed quotation into a draft invoice. Asking twice gives the same invoice."""
        quote = Quotation.objects.select_for_update().get(pk=self.get_object().pk)
        if quote.status != Quotation.Status.ACCEPTED:
            quote.status = Quotation.Status.ACCEPTED
            quote.save(update_fields=["status", "updated_at"])
        return Response(InvoiceSerializer(invoice_for(quote)).data)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        """A new customer who has nothing else here goes with their quotation; no page would show them any more."""
        quote = self.get_object()
        client = quote.client
        quote.delete()
        if client.is_prospect and not (client.quotations.exists() or client.invoices.exists() or client.payments.exists()):
            client.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class InvoiceViewSet(MoneyViewSet):
    search_fields = ["number", "client__name", "client__company", "project__name"]
    filterset_fields = ["status", "client", "project"]
    ordering_fields = ["issued_on", "due_on", "total", "number"]

    def get_serializer_class(self):
        return InvoiceDetailSerializer if self.action == "retrieve" else InvoiceSerializer

    def get_queryset(self):
        rows = Invoice.objects.select_related("client", "project", "quotation")
        if self.action == "retrieve":
            rows = rows.prefetch_related("payments__client", "payments__invoice")
        state = self.request.query_params.get("state")
        return rows.in_state(state) if state else rows

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        invoice = Invoice.objects.select_for_update().get(pk=self.get_object().pk)
        if invoice.paid:
            return refuse("This invoice has payments. Delete them first.")
        if invoice.status == Invoice.Status.SENT:
            return refuse("The client already has this invoice. Set it to cancelled instead, so its number stays accounted for.")
        invoice.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class PaymentViewSet(MoneyViewSet):
    serializer_class = PaymentSerializer
    search_fields = ["number", "reference", "notes", "source", "project__name", "invoice__number", "client__name", "client__company"]
    filterset_fields = ["method", "client", "invoice", "project", "account"]
    ordering_fields = ["paid_on", "amount"]
    queryset = Payment.objects.select_related("client", "invoice", "project", "account")

    @action(detail=False)
    def sources(self, request):
        """Sources typed in before, to choose again. One that no income uses any more is gone by itself."""
        return Response(list(Payment.objects.exclude(source="").order_by("source").values_list("source", flat=True).distinct()))

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        payment = self.get_object()
        if payment.invoice_id:
            Invoice.objects.select_for_update().get(pk=payment.invoice_id)
        payment.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class ExpenseViewSet(MoneyViewSet):
    serializer_class = ExpenseSerializer
    search_fields = ["title", "paid_to", "notes"]
    filterset_fields = ["category"]
    ordering_fields = ["spent_on", "amount"]
    queryset = Expense.objects.select_related("account")

    def list(self, request, *args, **kwargs):
        record_all_due()
        return super().list(request, *args, **kwargs)


class ReceivableViewSet(MoneyViewSet):
    """Amounts to collect entered by hand. Payments received for one stay in Income when it is deleted."""

    serializer_class = ReceivableSerializer
    queryset = Receivable.objects.select_related("client")


class OutstandingView(APIView):
    permission_classes = [IsManager]

    def get(self, request):
        return Response(outstanding())


class BankAccountViewSet(MoneyViewSet):
    """Deleting an account takes its transactions along; income and expenses stay where they are."""

    serializer_class = BankAccountSerializer
    queryset = BankAccount.objects.all()


class BankTransactionViewSet(MoneyViewSet):
    serializer_class = BankTransactionSerializer
    search_fields = [
        "title", "reference", "notes", "expense__title", "payment__source", "payment__project__name", "payment__client__name", "payment__client__company",
    ]
    filterset_fields = ["account", "direction"]
    ordering_fields = ["date", "amount"]
    queryset = BankTransaction.objects.select_related("payment__client", "payment__project", "expense")

    @transaction.atomic
    def perform_destroy(self, instance):
        """Income and expenses only leave the account; they are deleted on their own tabs."""
        record = instance.payment or instance.expense
        if not record:
            return instance.delete()
        record.account = None
        record.save()


class BillingSettingsView(APIView):
    permission_classes = [IsManager]

    def respond(self, details):
        site = SiteSettings.load()
        company = {f: getattr(site, f) for f in ["company_name", "email", "phone", "address", "registered_address"]}
        return Response({**BillingSettingsSerializer(details).data, "company": company})

    def get(self, request):
        return self.respond(BillingSettings.load())

    def patch(self, request):
        ser = BillingSettingsSerializer(BillingSettings.load(), data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        return self.respond(ser.save())


class AccountingView(APIView):
    """Everything on the accounting page. Money counts on the day it was received, not when it was invoiced."""

    permission_classes = [IsManager]

    def get(self, request):
        record_all_due()
        today = timezone.localdate()
        week, month, year = today - timedelta(days=today.weekday()), today.replace(day=1), year_start(today)
        days = [today - timedelta(days=n) for n in range(13, -1, -1)]
        weeks = [week - timedelta(weeks=n) for n in range(11, -1, -1)]
        last_month = add_months(month, -1)
        first = min(Payment.objects.aggregate(d=Min("paid_on"))["d"] or month, SALES_START).replace(day=1)
        months = [m for n in range(11, -1, -1) if (m := add_months(month, -n)) >= first or n == 0]

        by_day = dict(
            Payment.objects.filter(paid_on__gte=min(months[0], weeks[0], last_month, year)).order_by()
            .values_list("paid_on").annotate(s=Sum("amount"))
        )

        def received(start, end):
            """From start up to, but not including, end."""
            return sum((a for d, a in by_day.items() if start <= d < end), Decimal(0))

        def series(starts, following):
            return [{"start": s, "amount": received(s, following(s))} for s in starts]

        tomorrow, open_invoices = today + timedelta(days=1), Invoice.objects.open()
        spent = Expense.objects.filter(spent_on__gte=month, spent_on__lte=today)
        owed = open_invoices.aggregate(count=Count("id"), amount=Sum(F("total") - F("paid")))
        late = Invoice.objects.overdue().aggregate(count=Count("id"), amount=Sum(F("total") - F("paid")))
        drafts = Invoice.objects.in_state("draft").aggregate(count=Count("id"), amount=Sum("total"))
        quotes = Quotation.objects.filter(status=Quotation.Status.SENT).aggregate(count=Count("id"), amount=Sum("total"))
        return Response({
            "today": {"amount": received(today, tomorrow), "before": received(today - timedelta(days=1), today)},
            "week": {"amount": received(week, tomorrow), "before": received(week - timedelta(weeks=1), week)},
            "month": {"amount": received(month, tomorrow), "before": received(last_month, month)},
            "year": {"amount": received(year, tomorrow), "start": year},
            "daily": series(days, lambda d: d + timedelta(days=1)),
            "weekly": series(weeks, lambda d: d + timedelta(weeks=1)),
            "monthly": series(months, lambda d: add_months(d, 1)),
            "spent": {
                "amount": spent.aggregate(s=Sum("amount"))["s"] or 0,
                "by_category": [
                    {"category": Expense.Category(c).label, "amount": a}
                    for c, a in spent.order_by().values_list("category").annotate(s=Sum("amount")).order_by("-s")
                ],
            },
            "owed": {"count": owed["count"], "amount": owed["amount"] or 0},
            "overdue": {"count": late["count"], "amount": late["amount"] or 0},
            "drafts": {"count": drafts["count"], "amount": drafts["amount"] or 0},
            "quotes": {"count": quotes["count"], "amount": quotes["amount"] or 0},
            "recent": PaymentSerializer(PaymentViewSet.queryset.all()[:6], many=True).data,
        })
