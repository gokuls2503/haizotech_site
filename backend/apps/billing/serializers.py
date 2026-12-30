from decimal import Decimal

from django.db.models import Sum
from django.utils import timezone
from rest_framework import serializers

from apps.crm.models import Client
from apps.crm.serializers import ClientNameField, ClientSerializer
from apps.projects.models import Activity, Project
from apps.projects.serializers import ProjectSerializer

from .models import AGREED, BankAccount, BankTransaction, BillingSettings, Expense, Invoice, Payment, Quotation, Receivable, billed, invoice_for, rounding, taken_over, totals

LIMIT = Decimal("9999999999.99")  # the largest amount the database columns hold


class ItemSerializer(serializers.Serializer):
    description = serializers.CharField(max_length=500)
    quantity = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=Decimal("0.01"))
    rate = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal(0))
    hsn = serializers.CharField(max_length=12, required=False, allow_blank=True)
    unit = serializers.CharField(max_length=16, required=False, allow_blank=True)


class QuoteItemSerializer(ItemSerializer):
    details = serializers.CharField(max_length=1000, required=False, allow_blank=True)
    points = serializers.ListField(child=serializers.CharField(max_length=300), max_length=30, required=False)


class OptionalServiceSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=300)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal(0), required=False, allow_null=True)


class MilestoneSerializer(serializers.Serializer):
    period = serializers.CharField(max_length=60)
    milestone = serializers.CharField(max_length=300)


class PaymentShareSerializer(serializers.Serializer):
    milestone = serializers.CharField(max_length=200)
    share = serializers.DecimalField(max_digits=5, decimal_places=2, min_value=Decimal("0.01"), max_value=Decimal(100))


def clean_rows(value, serializer, limit=100):
    """A list kept as JSON: every row checked, empty values left out, and errors that say which line they are on."""
    if not isinstance(value, list):
        raise serializers.ValidationError("This has to be a list.")
    if len(value) > limit:
        raise serializers.ValidationError(f"Use {limit} lines or fewer.")
    clean = []
    for n, row in enumerate(value, 1):
        line = serializer(data=row)
        if not line.is_valid():
            field, errors = next(iter(line.errors.items()))
            message = next(iter(errors.values()))[0] if isinstance(errors, dict) else errors[0]
            raise serializers.ValidationError(f"Line {n}, {field.replace('non_field_errors', 'details')}: {message}")
        clean.append({k: v if isinstance(v, list) else str(v) for k, v in line.validated_data.items() if v not in ("", None, [])})
    return clean


class BillingSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = BillingSettings
        exclude = ["id", "created_at"]

    def validate_gst_number(self, value):
        return value.upper()


class DocumentSerializer(serializers.ModelSerializer):
    client_name = ClientNameField()
    client_detail = serializers.SerializerMethodField()
    project_name = serializers.CharField(source="project.name", read_only=True, default=None)
    state = serializers.CharField(read_only=True)
    gst_lines = serializers.ReadOnlyField()

    line = ItemSerializer
    END = ""  # the closing date: valid_until or due_on
    END_LABEL = ""

    def get_client_detail(self, obj):
        return {f: getattr(obj.client, f) for f in ["name", "company", "email", "phone", "address", "gst_number", "is_prospect"]}

    def validate_items(self, value):
        if not isinstance(value, list) or not value:
            raise serializers.ValidationError("Add at least one line.")
        return clean_rows(value, self.line)

    def value(self, attrs, name):
        """The value after this save, whether or not it was part of the request."""
        return attrs.get(name, getattr(self.instance, name) if self.instance else self.Meta.model._meta.get_field(name).get_default())

    def validate(self, attrs):
        if self.instance:  # hold the row, so a payment can't slip in while the total changes
            self.instance = type(self.instance).objects.select_for_update().get(pk=self.instance.pk)
        items, discount = self.value(attrs, "items"), self.value(attrs, "discount")
        sums = totals(items, discount, self.value(attrs, "gst_rate"))
        if discount > sums["subtotal"]:
            raise serializers.ValidationError({"discount": "The discount is more than the lines add up to."})
        if sums["total"] > LIMIT:
            raise serializers.ValidationError({"items": "This total is too large."})
        issued, end = self.value(attrs, "issued_on"), self.value(attrs, self.END)
        if end and end < issued:
            raise serializers.ValidationError({self.END: f"{self.END_LABEL} can't be before the date it was issued."})
        return {**attrs, **sums}


class NewCustomerSerializer(ClientSerializer):
    class Meta:
        model = Client
        fields = ["name", "company", "phone", "email", "address", "gst_number"]


class QuotationSerializer(DocumentSerializer):
    # someone who isn't a client yet: added with the quotation, or corrected when `client` is such a person already
    customer = NewCustomerSerializer(write_only=True, required=False, allow_null=True)
    invoice_id = serializers.SerializerMethodField()
    invoice_number = serializers.CharField(source="invoice.number", read_only=True, default=None)
    kind_label = serializers.CharField(source="get_kind_display", read_only=True)

    line = QuoteItemSerializer
    END, END_LABEL = "valid_until", "The valid until date"

    class Meta:
        model = Quotation
        fields = "__all__"
        extra_kwargs = {"client": {"required": False, "allow_null": True}}

    def validate_optional_services(self, value):
        return clean_rows(value, OptionalServiceSerializer)

    def validate_timeline(self, value):
        return clean_rows(value, MilestoneSerializer)

    def validate_payment_plan(self, value):
        rows = clean_rows(value, PaymentShareSerializer)
        added = sum(Decimal(r["share"]) for r in rows)
        if rows and added != 100:
            raise serializers.ValidationError(f"The shares add up to {added.normalize():f}%. They have to make 100%.")
        return rows

    def validate(self, attrs):
        attrs = super().validate(attrs)
        client, quote = self.value(attrs, "client"), self.instance
        if attrs.get("customer"):
            if client and not client.is_prospect:
                raise serializers.ValidationError({"client": "This is already a client. Change their details on the Clients page."})
        elif not client:
            raise serializers.ValidationError({"client": "Choose a client or add a new customer."})
        self.changed = bool(quote) and (
            billed(self.value(attrs, "items")) != billed(quote.items)
            or any(self.value(attrs, f) != getattr(quote, f) for f in AGREED if f != "items")
        )
        invoice = quote and Invoice.objects.filter(quotation=quote).exclude(status=Invoice.Status.CANCELLED).first()
        if invoice and self.value(attrs, "status") != Quotation.Status.ACCEPTED:
            raise serializers.ValidationError({"status": f"Invoice {invoice.number} was made from this quotation. Delete or cancel it first."})
        if invoice and self.changed and invoice.status != Invoice.Status.DRAFT:
            raise serializers.ValidationError({"items": f"Invoice {invoice.number} is already sent with these amounts. Change the invoice instead."})
        return attrs

    def save(self, **kwargs):
        data, old = self.validated_data, self.instance
        customer = data.pop("customer", None)
        client = self.value(data, "client")
        if customer:
            client = client or Client(is_prospect=True)
            for name, value in customer.items():
                setattr(client, name, value)
            client.save()
            data["client"] = client
        was = old.status if old else None
        if was == Quotation.Status.DRAFT and client.is_prospect != old.client.is_prospect and data.get("number", old.number) == old.number:
            data["number"] = ""  # nobody has seen it yet, so it gets the right kind of number
        quote = super().save(**kwargs)
        if quote.status == Quotation.Status.ACCEPTED:
            if was != quote.status:
                invoice_for(quote)
            elif self.changed:
                invoice = Invoice.objects.filter(quotation=quote, status=Invoice.Status.DRAFT).first()
                if invoice:
                    for name, value in taken_over(quote).items():
                        setattr(invoice, name, value)
                    invoice.save()
        return quote

    def get_invoice_id(self, obj):
        return obj.invoice.pk if hasattr(obj, "invoice") else None


def not_in_future(value):
    if value > timezone.localdate():
        raise serializers.ValidationError("This date is in the future.")


class NewProjectSerializer(ProjectSerializer):
    class Meta:
        model = Project
        fields = ["name", "kind", "client"]


class PaymentSerializer(serializers.ModelSerializer):
    client_name = ClientNameField()
    invoice_number = serializers.CharField(source="invoice.number", read_only=True, default=None)
    method_label = serializers.CharField(source="get_method_display", read_only=True)
    received_from = serializers.CharField(read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True, default=None)
    origin = serializers.SerializerMethodField()
    # a project that isn't on the Projects page yet: added there together with its income
    new_project = NewProjectSerializer(write_only=True, required=False, allow_null=True)

    class Meta:
        model = Payment
        fields = "__all__"
        extra_kwargs = {"paid_on": {"validators": [not_in_future]}}

    def get_origin(self, obj):
        """Which one of the three it came from, in the shape the form uses."""
        if obj.project_id:
            return {"project": obj.project_id}
        return {"source": obj.source} if obj.source else {"client": obj.client_id}

    def validate(self, attrs):
        invoice, owed = [getattr(self.instance, n) if self.instance else attrs.get(n) for n in ["invoice", "receivable"]]
        if self.instance:
            # which bill it paid is fixed; a payment against the wrong one is deleted and entered again
            for name in ["invoice", "receivable", "client"] if invoice or owed else ["invoice", "receivable"]:
                if name in attrs and attrs.pop(name) != getattr(self.instance, name):
                    raise serializers.ValidationError({name: "This can't be changed. Delete the payment and enter it again."})
        if not invoice and not owed:
            return self.validate_origin(attrs)
        for name in ["project", "source", "new_project"]:  # the bill says it all
            attrs.pop(name, None)
        if not invoice:
            owed = Receivable.objects.select_for_update().get(pk=owed.pk)
            paid = owed.payments.exclude(pk=self.instance and self.instance.pk).aggregate(s=Sum("amount"))["s"] or 0
            if attrs.get("amount", 0) > owed.amount - paid:
                raise serializers.ValidationError({"amount": f"Only ₹{owed.amount - paid} is left to pay."})
            return attrs if self.instance else {**attrs, "client": owed.client, "source": owed.source}
        attrs.pop("receivable", None)
        invoice = Invoice.objects.select_for_update().get(pk=invoice.pk)  # two payments at once can't both fit
        if invoice.status == Invoice.Status.CANCELLED:
            raise serializers.ValidationError({"invoice": "This invoice is cancelled."})
        left = invoice.balance + (self.instance.amount if self.instance else 0)
        if attrs.get("amount", 0) > left:
            raise serializers.ValidationError({"amount": f"Only ₹{left} is left to pay on {invoice.number}."})
        return attrs if self.instance else {**attrs, "invoice": invoice, "client": invoice.client}

    def validate_origin(self, attrs):
        """Income without an invoice comes from exactly one place."""
        names = ["new_project", "project", "source", "client"]
        if self.instance and not any(n in attrs for n in names):
            return attrs
        chosen = next((n for n in names if attrs.get(n)), None)
        if not chosen:
            raise serializers.ValidationError({"origin": "Choose where this income came from."})
        value = attrs.pop(chosen)
        attrs.pop("new_project", None)
        return {**attrs, "project": None, "source": "", "client": None, chosen: value}

    def save(self, **kwargs):
        new = self.validated_data.pop("new_project", None)
        if new:
            user = self.context["request"].user
            self.validated_data["project"] = project = Project.objects.create(manager=user, status=Project.Status.ACTIVE, **new)
            Activity.log(user, "created project", project.name, project)
        return super().save(**kwargs)

    def create(self, validated_data):
        payment = super().create(validated_data)
        if payment.invoice:  # a client who paid has clearly received it
            Invoice.objects.filter(pk=payment.invoice_id, status=Invoice.Status.DRAFT).update(status=Invoice.Status.SENT)
        return payment


class InvoiceSerializer(DocumentSerializer):
    balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    quotation_number = serializers.CharField(source="quotation.number", read_only=True, default=None)

    END, END_LABEL = "due_on", "The due date"

    class Meta:
        model = Invoice
        fields = "__all__"

    def validate(self, attrs):
        attrs = super().validate(attrs)
        old = self.instance
        if old and all(self.value(attrs, f) == getattr(old, f) for f in ["items", "discount", "gst_rate"]):
            attrs["round_off"] = old.round_off  # one made before totals were rounded keeps the amount its client knows
        else:
            attrs["round_off"] = rounding(attrs["total"])
        attrs["total"] += attrs["round_off"]
        if self.instance and self.instance.paid:
            if attrs["total"] < self.instance.paid:
                raise serializers.ValidationError({"items": f"₹{self.instance.paid} is already paid, so the total can't be lower."})
            if attrs.get("status", Invoice.Status.SENT) != Invoice.Status.SENT:
                raise serializers.ValidationError({"status": "This invoice has payments. Delete them first."})
            if attrs.get("client", self.instance.client) != self.instance.client:
                raise serializers.ValidationError({"client": "This invoice has payments, so its client can't change."})
        return attrs


class InvoiceDetailSerializer(InvoiceSerializer):
    payments = PaymentSerializer(many=True, read_only=True)


class ExpenseSerializer(serializers.ModelSerializer):
    category_label = serializers.CharField(source="get_category_display", read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True, default=None)

    class Meta:
        model = Expense
        fields = "__all__"
        read_only_fields = ["subscription"]
        extra_kwargs = {"spent_on": {"validators": [not_in_future]}}


class ReceivableSerializer(serializers.ModelSerializer):
    class Meta:
        model = Receivable
        fields = "__all__"

    def validate(self, attrs):
        client, source = [attrs.get(n, getattr(self.instance, n, None)) for n in ["client", "source"]]
        if not client and not source:
            raise serializers.ValidationError({"origin": "Choose who has to pay this."})
        if attrs.get("client"):
            attrs["source"] = ""
        paid = self.instance and self.instance.payments.aggregate(s=Sum("amount"))["s"] or 0
        if attrs.get("amount", paid) < paid:
            raise serializers.ValidationError({"amount": f"₹{paid} is already received, so the total can't be lower."})
        return attrs


class BankAccountSerializer(serializers.ModelSerializer):
    balance = serializers.SerializerMethodField()
    month = serializers.SerializerMethodField()

    class Meta:
        model = BankAccount
        fields = "__all__"

    def moved(self, rows):
        sums = dict(rows.order_by().values_list("direction").annotate(s=Sum("amount")))
        return {d: sums.get(d, Decimal(0)) for d in BankTransaction.Direction.values}

    def get_balance(self, obj):
        moved = self.moved(obj.transactions)
        return obj.opening_balance + moved["in"] - moved["out"]

    def get_month(self, obj):
        return self.moved(obj.transactions.filter(date__gte=timezone.localdate().replace(day=1)))


class BankTransactionSerializer(serializers.ModelSerializer):
    name = serializers.CharField(read_only=True)

    class Meta:
        model = BankTransaction
        fields = "__all__"
        read_only_fields = ["payment", "expense"]
        extra_kwargs = {"title": {"required": True, "allow_blank": False}, "date": {"validators": [not_in_future]}}

    def validate(self, attrs):
        if self.instance and (self.instance.payment_id or self.instance.expense_id):
            raise serializers.ValidationError(f"Change this on the {'Income' if self.instance.payment_id else 'Expenses'} tab.")
        return attrs
