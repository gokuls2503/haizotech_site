"""Puts what the company pays for its subscriptions into Expenses.

Each payment is entered on the day it falls due, for the full price: a yearly plan is one payment a year.
There is no scheduler: everything due by today is entered whenever the money pages are opened or a
subscription is saved. Only rupee prices are entered, because an expense has no currency.
"""
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from apps.crm.models import Subscription, add_months

from .models import Expense

CATEGORIES = {"ai": "software", "domain": "software", "hosting": "software", "software": "software", "other": "other"}


def due_dates(sub, after=None):
    """Payment days up to today, newest first: all those later than `after`, or only the latest one without it."""
    today, start = timezone.localdate(), sub.started_on
    if start and start > today:
        return []
    step = Subscription.CYCLE_MONTHS.get(sub.cycle)
    anchor = (sub.next_renewal if step else None) or start or timezone.localdate(sub.created_at)
    if not step:
        return [anchor] if anchor <= today and (not after or anchor > after) else []
    # one that doesn't renew by itself is only paid once somebody marks it renewed
    unpaid = None if sub.auto_renew or (sub.charged_until and sub.next_renewal and sub.charged_until >= sub.next_renewal) else sub.next_renewal
    n = ((today.year - anchor.year) * 12 + today.month - anchor.month) // step + 1
    dates = []
    while True:
        day = add_months(anchor, n * step)
        n -= 1
        if day > today or (unpaid and day >= unpaid):
            continue
        first = bool(start) and day <= start
        day = start if first else day
        if after and day <= after:
            return dates
        dates.append(day)
        if first or not after:
            return dates


def chargeable(sub):
    return sub.status == Subscription.Status.ACTIVE and sub.currency == Subscription.Currency.INR and bool(sub.cost)


@transaction.atomic
def record_due(sub):
    """Enter the payments that fell due since the last time."""
    if sub.status != Subscription.Status.ACTIVE:
        # nothing is paid in the meantime, so nothing is caught up when it becomes active again
        days, until = [], max(sub.charged_until or timezone.localdate() - timedelta(days=1), timezone.localdate() - timedelta(days=1))
    else:
        days = due_dates(sub, sub.charged_until) if chargeable(sub) else []
        until = days[0] if days else sub.charged_until
    if until == sub.charged_until:
        return
    # whoever moves the date enters the payments, so two open pages can't enter them twice
    if not Subscription.objects.filter(pk=sub.pk, charged_until=sub.charged_until).update(charged_until=until):
        return
    sub.charged_until = until
    last = sub.expenses.first()  # a type corrected by hand is kept for the next ones
    for day in reversed(days):
        Expense.objects.create(
            subscription=sub, title=sub.name, amount=sub.cost, spent_on=day, paid_to=sub.provider,
            category=last.category if last else CATEGORIES[sub.category],
        )


@transaction.atomic
def correct_last(sub):
    """After the price or dates were edited: the latest payment follows, earlier ones stay as they were."""
    last, days = sub.expenses.first(), due_dates(sub) if chargeable(sub) else []
    half_cycle = timedelta(days=14 * Subscription.CYCLE_MONTHS.get(sub.cycle, 9999))
    if not last or not days or days[0] - last.spent_on >= half_cycle:  # nothing to correct, or a new payment
        return record_due(sub)
    last.title, last.amount, last.spent_on, last.paid_to = sub.name, sub.cost, days[0], sub.provider
    last.save()
    sub.charged_until = days[0]
    sub.save(update_fields=["charged_until"])


def record_all_due():
    for sub in Subscription.objects.filter(status=Subscription.Status.ACTIVE, currency=Subscription.Currency.INR, cost__gt=0):
        record_due(sub)
