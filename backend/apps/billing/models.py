from datetime import timedelta
from decimal import ROUND_DOWN, ROUND_HALF_UP, Decimal

from django.core.validators import MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.db.models import F, Q, Sum
from django.db.models.signals import post_delete, post_save, pre_delete
from django.dispatch import receiver
from django.utils import timezone

from apps.core.constraints import at_least, one_of
from apps.core.models import TimeStamped, save_with_unique
from apps.crm.models import gst_validator

PAISA = Decimal("0.01")


def money_field(**kwargs):
    return models.DecimalField(max_digits=12, decimal_places=2, **{"default": 0, "validators": [MinValueValidator(0)], **kwargs})


def percent_field():
    return models.DecimalField(max_digits=5, decimal_places=2, default=0, validators=[MinValueValidator(0), MaxValueValidator(100)])


def year_start(day):
    """1 April of the Indian financial year this day falls in."""
    return day.replace(year=day.year if day.month >= 4 else day.year - 1, month=4, day=1)


def next_number(model, prefix, day, monthly=False):
    """INV-2627-001: the count starts again every financial year. Monthly adds the month and restarts with it: QTNE-262712-001."""
    first = year_start(day).year
    stem = f"{prefix}-{first % 100:02d}{(first + 1) % 100:02d}{f'{day.month:02d}' if monthly else ''}-"
    used = model.objects.filter(number__startswith=stem).values_list("number", flat=True)
    return f"{stem}{max((int(n) for u in used if (n := u[len(stem):]).isdecimal()), default=0) + 1:03d}"


def totals(items, discount, gst_rate):
    """The sums of a quotation or invoice, always worked out here and never taken from the browser."""
    subtotal = sum(
        ((Decimal(i["quantity"]) * Decimal(i["rate"])).quantize(PAISA, ROUND_HALF_UP) for i in items), Decimal(0)
    )
    gst = ((subtotal - discount) * gst_rate / 100).quantize(PAISA, ROUND_HALF_UP)
    return {"subtotal": subtotal, "gst_amount": gst, "total": subtotal - discount + gst}


def rounding(total):
    """What takes an amount to the nearest whole rupee: the Round Off line of an invoice."""
    return total.quantize(Decimal(1), ROUND_HALF_UP) - total


class BillingSettings(TimeStamped):
    """Singleton: what is printed on quotations and invoices. Kept apart from SiteSettings, which is public."""

    gst_number = models.CharField(max_length=15, blank=True, validators=[gst_validator])
    sac_code = models.CharField(max_length=8, blank=True)
    gst_rate = percent_field()
    payment_days = models.PositiveSmallIntegerField(default=15, validators=[MaxValueValidator(365)])
    bank_details = models.TextField(blank=True)
    invoice_terms = models.TextField(blank=True)
    quotation_terms = models.TextField(blank=True)
    # the letterhead and the names on quotations
    strapline = models.CharField(max_length=80, blank=True, default="Product Studio | Service Agency")
    second_phone = models.CharField(max_length=40, blank=True)
    website = models.CharField(max_length=80, blank=True, default="www.haizotech.com")
    prepared_by = models.CharField(max_length=120, blank=True)
    signatory = models.CharField(max_length=120, blank=True)

    class Meta:
        verbose_name = verbose_name_plural = "Billing settings"
        constraints = [models.CheckConstraint(condition=Q(id=1), name="billingsettings_single_row")]

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls):
        return cls.objects.get_or_create(pk=1)[0]

    def __str__(self):
        return "Billing settings"


class GstType(models.TextChoices):
    LOCAL = "local", "CGST + SGST (same state)"
    INTERSTATE = "interstate", "IGST (another state)"


class Document(TimeStamped):
    """What a quotation and an invoice have in common."""

    PREFIX = ""

    number = models.CharField(max_length=24, unique=True, blank=True)
    client = models.ForeignKey("crm.Client", on_delete=models.PROTECT, related_name="%(class)ss")
    project = models.ForeignKey("projects.Project", null=True, blank=True, on_delete=models.SET_NULL, related_name="%(class)ss")
    issued_on = models.DateField(default=timezone.localdate)
    items = models.JSONField(help_text='[{"description": "...", "quantity": "1", "rate": "5000.00", "hsn": "998314", "unit": "Nos"}]')
    discount = money_field()
    gst_rate = percent_field()
    gst_type = models.CharField(max_length=12, choices=GstType.choices, default=GstType.LOCAL)
    subtotal = money_field(editable=False)
    gst_amount = money_field(editable=False)
    total = money_field(editable=False)
    notes = models.TextField(blank=True)

    class Meta:
        abstract = True
        ordering = ["-issued_on", "-id"]

    def __str__(self):
        return f"{self.number} · {self.client}"

    def save(self, *args, **kwargs):
        save = lambda: super(Document, self).save(*args, **kwargs)  # noqa: E731
        return save() if self.number else save_with_unique(self, "number", self.new_number, save)

    def new_number(self):
        return next_number(type(self), self.PREFIX, self.issued_on)

    @property
    def gst_lines(self):
        """GST as it has to be shown: halves for the same state, one amount for another state."""
        if not self.gst_amount:
            return []
        if self.gst_type == GstType.INTERSTATE:
            return [{"label": "IGST", "rate": self.gst_rate, "amount": self.gst_amount}]
        half = (self.gst_amount / 2).quantize(PAISA, ROUND_DOWN)
        return [
            {"label": "CGST", "rate": self.gst_rate / 2, "amount": self.gst_amount - half},
            {"label": "SGST", "rate": self.gst_rate / 2, "amount": half},
        ]


class QuotationStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SENT = "sent", "Sent"
    ACCEPTED = "accepted", "Won"
    DECLINED = "declined", "Lost"


class QuotationKind(models.TextChoices):
    MARKETING = "marketing", "Digital marketing"
    WEBSITE = "website", "Website & SEO"
    COMPLETE = "complete", "Website, SEO & digital marketing"


class QuotationBilling(models.TextChoices):
    ONCE = "once", "One-time"
    MONTHLY = "monthly", "Every month"


class Quotation(Document):
    """QTNN-… for a new customer, QTNE-… for an existing client.

    Its lines are the scope of work as well: besides the amount, each can hold `details` and a list of `points`.
    `notes` are the terms and conditions, one per line.
    """

    Status = QuotationStatus

    kind = models.CharField(max_length=12, choices=QuotationKind.choices, blank=True)
    billing = models.CharField(max_length=8, choices=QuotationBilling.choices, default=QuotationBilling.ONCE)
    subject = models.CharField(max_length=160, blank=True)
    prepared_by = models.CharField(max_length=120, blank=True)
    signatory = models.CharField(max_length=120, blank=True)
    greeting = models.CharField(max_length=80, blank=True)
    intro = models.TextField(blank=True)
    optional_services = models.JSONField(default=list, blank=True, help_text='[{"name": "Monthly SEO", "amount": "5000.00"}]')
    exclusions = models.TextField(blank=True)
    timeline = models.JSONField(default=list, blank=True, help_text='[{"period": "Week 1", "milestone": "..."}]')
    duration = models.CharField(max_length=200, blank=True)
    payment_plan = models.JSONField(default=list, blank=True, help_text='[{"milestone": "Advance", "share": "20.00"}]')
    payment_notes = models.TextField(blank=True)

    status = models.CharField(max_length=12, choices=QuotationStatus.choices, default=QuotationStatus.DRAFT)
    valid_until = models.DateField(null=True, blank=True)

    class Meta(Document.Meta):
        constraints = [
            one_of("quotation", "status", QuotationStatus), one_of("quotation", "gst_type", GstType),
            one_of("quotation", "billing", QuotationBilling),
            at_least("quotation", "discount"), at_least("quotation", "total"),
            models.CheckConstraint(condition=Q(valid_until__gte=F("issued_on")), name="quotation_dates_in_order"),
        ]

    def new_number(self):
        return next_number(Quotation, "QTNN" if self.client.is_prospect else "QTNE", self.issued_on, monthly=True)

    @property
    def state(self):
        late = self.status == QuotationStatus.SENT and self.valid_until and self.valid_until < timezone.localdate()
        return "expired" if late else self.status


class InvoiceStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SENT = "sent", "Sent"
    CANCELLED = "cancelled", "Cancelled"


class InvoiceQuerySet(models.QuerySet):
    def open(self):
        """Sent to the client and not fully paid yet."""
        return self.filter(status=InvoiceStatus.SENT, paid__lt=F("total"))

    def overdue(self):
        return self.open().filter(due_on__lt=timezone.localdate())

    def in_state(self, state):
        return {
            "draft": lambda: self.filter(status=InvoiceStatus.DRAFT),
            "cancelled": lambda: self.filter(status=InvoiceStatus.CANCELLED),
            "open": self.open,
            "overdue": self.overdue,
            "partly_paid": lambda: self.open().filter(paid__gt=0),
            "paid": lambda: self.filter(status=InvoiceStatus.SENT, paid__gte=F("total")),
        }.get(state, self.none)()


class Invoice(Document):
    PREFIX = "INV"
    Status = InvoiceStatus

    status = models.CharField(max_length=12, choices=InvoiceStatus.choices, default=InvoiceStatus.DRAFT)
    due_on = models.DateField(null=True, blank=True)
    quotation = models.OneToOneField(Quotation, null=True, blank=True, editable=False, on_delete=models.SET_NULL, related_name="invoice")
    round_off = models.DecimalField(max_digits=3, decimal_places=2, default=0, editable=False, help_text="Included in the total")
    # the boxes of the printed bill, each filled in only when it applies
    po_no = models.CharField(max_length=80, blank=True)
    despatched_through = models.CharField(max_length=80, blank=True)
    lr_no = models.CharField(max_length=80, blank=True)
    vehicle_no = models.CharField(max_length=80, blank=True)
    dc_no = models.CharField(max_length=80, blank=True)
    eway_bill_no = models.CharField(max_length=80, blank=True)
    paid = money_field(editable=False, help_text="Sum of its payments, kept up to date by update_paid")

    objects = InvoiceQuerySet.as_manager()

    class Meta(Document.Meta):
        constraints = [
            one_of("invoice", "status", InvoiceStatus), one_of("invoice", "gst_type", GstType),
            at_least("invoice", "discount"), at_least("invoice", "paid"),
            models.CheckConstraint(condition=Q(due_on__gte=F("issued_on")), name="invoice_dates_in_order"),
            models.CheckConstraint(condition=Q(paid__lte=F("total")), name="invoice_not_overpaid"),
        ]
        indexes = [models.Index(fields=["status", "due_on"], name="invoice_status_due")]

    @property
    def balance(self):
        return self.total - self.paid

    @property
    def state(self):
        """Paid, partly paid and overdue follow from the payments and the date, so nobody has to set them."""
        if self.status != InvoiceStatus.SENT:
            return self.status
        if self.balance <= 0:
            return "paid"
        if self.due_on and self.due_on < timezone.localdate():
            return "overdue"
        return "partly_paid" if self.paid else "sent"


# what an invoice takes over from the quotation it was made from
AGREED = ["client", "project", "items", "discount", "gst_rate", "gst_type", "subtotal", "gst_amount", "total"]


def billed(items):
    """Quotation lines as an invoice has them, without the scope of work."""
    return [{k: v for k, v in line.items() if k not in ("details", "points")} for line in items]


def taken_over(quote):
    """The agreed amounts for the invoice, whose total is in whole rupees."""
    off = rounding(quote.total)
    return {**{f: getattr(quote, f) for f in AGREED}, "items": billed(quote.items), "round_off": off, "total": quote.total + off}


def invoice_for(quote):
    """The invoice of a won quotation, made as a draft the first time."""
    invoice = Invoice.objects.filter(quotation=quote).first()
    if invoice:
        return invoice
    today, details = timezone.localdate(), BillingSettings.load()
    return Invoice.objects.create(
        quotation=quote, issued_on=today, due_on=today + timedelta(days=details.payment_days),
        notes=details.invoice_terms, **taken_over(quote),
    )


class Receivable(TimeStamped):
    """Money a client owes that has neither a project budget nor an invoice, entered by hand."""

    client = models.ForeignKey("crm.Client", null=True, blank=True, on_delete=models.PROTECT, related_name="receivables")
    source = models.CharField(max_length=160, blank=True, help_text="Who owes it, when that is not a client")
    title = models.CharField(max_length=160)
    amount = money_field(default=None, validators=[MinValueValidator(PAISA)])
    due_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["due_on", "id"]
        constraints = [at_least("receivable", "amount", PAISA)]

    def __str__(self):
        return self.title


class BankAccount(TimeStamped):
    """One of the company's accounts. Its balance follows from the transactions entered for it."""

    name = models.CharField(max_length=80)
    last_digits = models.CharField(max_length=4, blank=True, validators=[RegexValidator(r"^\d{1,4}\Z", "Enter up to 4 digits.")])
    opening_balance = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.name


def account_field(name):
    """The account the money went into or came out of, when somebody chose to keep track of it."""
    return models.ForeignKey(BankAccount, null=True, blank=True, on_delete=models.SET_NULL, related_name=name)


class PaymentMethod(models.TextChoices):
    BANK = "bank", "Bank transfer"
    UPI = "upi", "UPI"
    CASH = "cash", "Cash"
    CARD = "card", "Card"
    CHEQUE = "cheque", "Cheque"
    OTHER = "other", "Other"


class Payment(TimeStamped):
    """Income: paid on an invoice, or entered by hand for a project, a client or any other source."""

    Method = PaymentMethod

    number = models.CharField(max_length=24, unique=True, blank=True, editable=False)
    invoice = models.ForeignKey(Invoice, null=True, blank=True, on_delete=models.PROTECT, related_name="payments")
    client = models.ForeignKey("crm.Client", null=True, blank=True, on_delete=models.PROTECT, related_name="payments")
    project = models.ForeignKey("projects.Project", null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    receivable = models.ForeignKey(Receivable, null=True, blank=True, on_delete=models.SET_NULL, related_name="payments")
    source = models.CharField(max_length=160, blank=True, help_text="Where it came from, when that is not a client or project")
    account = account_field("payments")
    amount = money_field(default=None, validators=[MinValueValidator(PAISA)])
    paid_on = models.DateField(default=timezone.localdate, db_index=True)
    method = models.CharField(max_length=12, choices=PaymentMethod.choices, default=PaymentMethod.BANK)
    reference = models.CharField(max_length=120, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-paid_on", "-id"]
        constraints = [one_of("payment", "method", PaymentMethod), at_least("payment", "amount", PAISA)]

    def __str__(self):
        return f"{self.number} · {self.received_from}"

    @property
    def received_from(self):
        return self.project.name if self.project else self.source or str(self.client or "")

    def save(self, *args, **kwargs):
        save = lambda: super(Payment, self).save(*args, **kwargs)  # noqa: E731
        return save() if self.number else save_with_unique(self, "number", lambda: next_number(Payment, "RCP", self.paid_on), save)


@receiver([post_save, post_delete], sender=Payment)
def update_paid(instance, **kwargs):
    if instance.invoice_id:
        paid = Payment.objects.filter(invoice=instance.invoice_id).aggregate(s=Sum("amount"))["s"] or 0
        Invoice.objects.filter(pk=instance.invoice_id).update(paid=paid, updated_at=timezone.now())


@receiver(pre_delete, sender="projects.Project")
def keep_project_name(instance, **kwargs):
    """Income stays when its project is deleted, and still says where it came from."""
    Payment.objects.filter(project=instance).update(source=instance.name)


class ExpenseCategory(models.TextChoices):
    SALARY = "salary", "Salaries"
    RENT = "rent", "Rent & bills"
    SOFTWARE = "software", "Software & hosting"
    EQUIPMENT = "equipment", "Equipment"
    TRAVEL = "travel", "Travel"
    MARKETING = "marketing", "Marketing"
    TAX = "tax", "Taxes & fees"
    OTHER = "other", "Other"


class Expense(TimeStamped):
    """Money the company spent."""

    Category = ExpenseCategory

    title = models.CharField(max_length=160)
    category = models.CharField(max_length=12, choices=ExpenseCategory.choices, default=ExpenseCategory.OTHER)
    amount = money_field(default=None, validators=[MinValueValidator(PAISA)])
    spent_on = models.DateField(default=timezone.localdate, db_index=True)
    paid_to = models.CharField(max_length=160, blank=True)
    subscription = models.ForeignKey(
        "crm.Subscription", null=True, blank=True, editable=False, on_delete=models.SET_NULL, related_name="expenses"
    )
    account = account_field("expenses")
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-spent_on", "-id"]
        constraints = [one_of("expense", "category", ExpenseCategory), at_least("expense", "amount", PAISA)]

    def __str__(self):
        return self.title


class Direction(models.TextChoices):
    IN = "in", "Money in"
    OUT = "out", "Money out"


class BankTransaction(TimeStamped):
    """A line of an account. Income and expenses with an account have theirs written by `mirror`;
    the rest, such as transfers and cash taken out, is entered by hand and is neither income nor an expense."""

    Direction = Direction

    account = models.ForeignKey(BankAccount, on_delete=models.CASCADE, related_name="transactions")
    direction = models.CharField(max_length=3, choices=Direction.choices, default=Direction.IN)
    amount = money_field(default=None, validators=[MinValueValidator(PAISA)])
    date = models.DateField(default=timezone.localdate)
    title = models.CharField(max_length=160, blank=True, help_text="Empty when it belongs to income or an expense")
    reference = models.CharField(max_length=120, blank=True)
    notes = models.TextField(blank=True)
    payment = models.OneToOneField(Payment, null=True, blank=True, editable=False, on_delete=models.CASCADE, related_name="transaction")
    expense = models.OneToOneField(Expense, null=True, blank=True, editable=False, on_delete=models.CASCADE, related_name="transaction")

    class Meta:
        ordering = ["-date", "-id"]
        constraints = [one_of("banktransaction", "direction", Direction), at_least("banktransaction", "amount", PAISA)]
        indexes = [models.Index(fields=["account", "-date"], name="banktransaction_account_date")]

    @property
    def name(self):
        return self.payment.received_from if self.payment else self.expense.title if self.expense else self.title

    def __str__(self):
        return self.name


@receiver(post_save, sender=Payment)
@receiver(post_save, sender=Expense)
def mirror(sender, instance, raw=False, **kwargs):
    """Keep the account's line of this income or expense the same as the record itself."""
    if raw:  # loading a backup, which has the lines already
        return
    if sender is Payment:
        link, line = {"payment": instance}, {"direction": Direction.IN, "date": instance.paid_on, "reference": instance.reference}
    else:
        link, line = {"expense": instance}, {"direction": Direction.OUT, "date": instance.spent_on}
    if instance.account_id:
        BankTransaction.objects.update_or_create(**link, defaults={**line, "account_id": instance.account_id, "amount": instance.amount})
    else:
        BankTransaction.objects.filter(**link).delete()
