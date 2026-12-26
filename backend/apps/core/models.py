from django.db import IntegrityError, models, transaction


class TimeStamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


def save_with_unique(obj, field, pick, save):
    """Fill a unique field and save. If someone else takes the value in between, pick again."""
    for attempt in range(20):
        setattr(obj, field, pick())
        try:
            with transaction.atomic():
                return save()
        except IntegrityError:
            taken = type(obj).objects.filter(**{field: getattr(obj, field)}).exclude(pk=obj.pk).exists()
            if not taken or attempt == 19:
                raise
