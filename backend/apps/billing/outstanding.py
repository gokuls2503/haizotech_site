"""What clients agreed to pay, what came in and what is still pending.

Every amount is counted once:
- a client project with a budget is one line; its invoices and payments belong to that line,
- an invoice that was sent without such a project is a line of its own,
- anything else is entered by hand (Receivable).
"""
from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.projects.models import Project

from .models import Invoice, Payment, Receivable

ZERO = Decimal(0)


def line(kind, obj, name, client, total, received, due_on, **extra):
    pending = max(total - received, ZERO)
    late = bool(pending and due_on and due_on < timezone.localdate())
    return {
        "key": f"{kind}-{obj.pk}", "kind": kind, "id": obj.pk, "name": name, "client_name": str(client or ""),
        "total": total, "received": received, "pending": pending, "due_on": due_on, "overdue": late, **extra,
    }


def outstanding():
    projects = Project.objects.filter(kind=Project.Kind.CLIENT, budget__gt=0).exclude(status=Project.Status.CANCELLED).select_related("client")
    got = dict(
        Payment.objects.annotate(work=Coalesce("project", "invoice__project")).exclude(work=None)
        .order_by().values_list("work").annotate(s=Sum("amount"))
    )
    invoices = {}
    for i in Invoice.objects.filter(status=Invoice.Status.SENT).select_related("client").order_by("due_on", "id"):
        invoices.setdefault(i.project_id, []).append(i)

    rows = []
    for p in projects:
        bills = invoices.pop(p.pk, [])
        unpaid = [i for i in bills if i.balance > 0]
        due = p.payment_due_on or min((i.due_on for i in unpaid if i.due_on), default=None) or p.due_date
        # with GST or extra work the invoices can add up to more than the budget
        total = max(p.budget, sum((i.total for i in bills), ZERO))
        rows.append(line(
            "project", p, p.name, p.client, total, got.get(p.pk, ZERO), due, code=p.code, budget=p.budget,
            invoices=[{"id": i.pk, "number": i.number, "client_name": str(i.client), "balance": i.balance} for i in unpaid],
        ))
    for i in (i for bills in invoices.values() for i in bills):
        rows.append(line(
            "invoice", i, i.number, i.client, i.total, i.paid, i.due_on,
            invoices=[{"id": i.pk, "number": i.number, "client_name": str(i.client), "balance": i.balance}] if i.balance > 0 else [],
        ))
    for r in Receivable.objects.select_related("client").annotate(got=Sum("payments__amount")):
        rows.append(line(
            "entry", r, r.title, r.client or r.source, r.amount, r.got or ZERO, r.due_on,
            origin={"client": r.client_id} if r.client_id else {"source": r.source}, notes=r.notes, invoices=[],
        ))
    rows.sort(key=lambda r: (not r["pending"], r["due_on"] is None, r["due_on"] or timezone.localdate(), r["key"]))
    late = [r["pending"] for r in rows if r["overdue"]]
    return {
        **{k: sum((r[k] for r in rows), ZERO) for k in ["total", "received", "pending"]},
        "overdue": {"count": len(late), "amount": sum(late, ZERO)}, "rows": rows,
    }
