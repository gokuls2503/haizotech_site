from decimal import Decimal

from django.utils import timezone
from rest_framework import serializers

from apps.crm.serializers import ClientNameField

from .models import BillingSettings, Expense, Invoice, Payment, Quotation, totals

LIMIT = Decimal("9999999999.99")  # the largest amount the database columns hold


class ItemSerializer(serializers.Serializer):
    description = serializers.CharField(max_length=500)
    quantity = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=Decimal("0.01"))
    rate = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal(0))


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

    END = ""  # the closing date: valid_until or due_on
    END_LABEL = ""

    def get_client_detail(self, obj):
        return {f: getattr(obj.client, f) for f in ["name", "company", "email", "phone", "address", "gst_number"]}

    def validate_items(self, value):
        if not isinstance(value, list) or not value:
            raise serializers.ValidationError("Add at least one line.")
        if len(value) > 100:
            raise serializers.ValidationError("Use 100 lines or fewer.")
        clean = []
        for n, row in enumerate(value, 1):
            line = ItemSerializer(data=row)
            if not line.is_valid():
                field, errors = next(iter(line.errors.items()))
                raise serializers.ValidationError(f"Line {n}, {field.replace('non_field_errors', 'details')}: {errors[0]}")
            clean.append({k: str(v) for k, v in line.validated_data.items()})
        return clean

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


class QuotationSerializer(DocumentSerializer):
    invoice_id = serializers.SerializerMethodField()
    invoice_number = serializers.CharField(source="invoice.number", read_only=True, default=None)

    END, END_LABEL = "valid_until", "The valid until date"

    class Meta:
        model = Quotation
        fields = "__all__"

    def get_invoice_id(self, obj):
        return obj.invoice.pk if hasattr(obj, "invoice") else None


class PaymentSerializer(serializers.ModelSerializer):
    client_name = ClientNameField()
    invoice_number = serializers.CharField(source="invoice.number", read_only=True, default=None)
    method_label = serializers.CharField(source="get_method_display", read_only=True)

    class Meta:
        model = Payment
        fields = "__all__"
        extra_kwargs = {"client": {"required": False}}

    def validate_paid_on(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("This date is in the future.")
        return value

    def validate(self, attrs):
        if self.instance:
            # which bill it paid is fixed; a payment against the wrong one is deleted and entered again
            for name in ["invoice", "client"]:
                if name in attrs and attrs.pop(name) != getattr(self.instance, name):
                    raise serializers.ValidationError({name: "This can't be changed. Delete the payment and enter it again."})
        invoice = self.instance.invoice if self.instance else attrs.get("invoice")
        if not invoice:
            if not self.instance and not attrs.get("client"):
                raise serializers.ValidationError({"client": "Choose an invoice or a client."})
            return attrs
        invoice = Invoice.objects.select_for_update().get(pk=invoice.pk)  # two payments at once can't both fit
        if invoice.status == Invoice.Status.CANCELLED:
            raise serializers.ValidationError({"invoice": "This invoice is cancelled."})
        left = invoice.balance + (self.instance.amount if self.instance else 0)
        if attrs.get("amount", 0) > left:
            raise serializers.ValidationError({"amount": f"Only ₹{left} is left to pay on {invoice.number}."})
        return attrs if self.instance else {**attrs, "invoice": invoice, "client": invoice.client}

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

    class Meta:
        model = Expense
        fields = "__all__"

    def validate_spent_on(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("This date is in the future.")
        return value
