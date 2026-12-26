from django.db.models import F
from rest_framework.filters import OrderingFilter


class StableOrderingFilter(OrderingFilter):
    """Orders lists the same way every time.

    PostgreSQL returns equal rows in any order, so without a final tie-break a row can show up on
    two pages, or on none. Empty values go last in either direction.
    """

    def get_ordering(self, request, queryset, view):
        terms = super().get_ordering(request, queryset, view)
        if not terms or not request.query_params.get(self.ordering_param):
            return terms
        nullable = {f.name for f in queryset.model._meta.fields if f.null}
        return [
            (F(n).desc(nulls_last=True) if t.startswith("-") else F(n).asc(nulls_last=True)) if (n := t.lstrip("-")) in nullable else t
            for t in terms
        ]

    def filter_queryset(self, request, queryset, view):
        queryset = super().filter_queryset(request, queryset, view)
        terms = list(queryset.query.order_by or queryset.model._meta.ordering)
        if {"id", "-id", "pk", "-pk"}.isdisjoint(t for t in terms if isinstance(t, str)):
            queryset = queryset.order_by(*terms, "-pk")
        return queryset
