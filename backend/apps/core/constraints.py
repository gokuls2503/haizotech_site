from django.db.models import CheckConstraint, F, Q
from django.db.models.functions import Lower


def one_of(model, field, choices):
    """The database itself refuses values outside the choices, whatever wrote them."""
    return CheckConstraint(condition=Q(**{f"{field}__in": choices.values}), name=f"{model}_{field}_valid")


def at_least(model, field, minimum=0):
    return CheckConstraint(condition=Q(**{f"{field}__gte": minimum}), name=f"{model}_{field}_min")  # empty passes


def lowercase(model, field):
    """With a unique column, this makes the value unique whatever its capitals."""
    return CheckConstraint(condition=Q(**{field: Lower(F(field))}), name=f"{model}_{field}_lowercase")
