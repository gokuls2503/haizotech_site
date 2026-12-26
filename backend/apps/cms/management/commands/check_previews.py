from django.core.management.base import BaseCommand

from apps.cms.models import CaseStudy
from apps.cms.previews import check


class Command(BaseCommand):
    help = "Checks again which client websites can be shown live on the Our work page."

    def handle(self, *args, **options):
        for c in CaseStudy.objects.filter(preview=CaseStudy.Preview.LIVE).exclude(website_url=""):
            status = check(c.website_url)
            CaseStudy.objects.filter(pk=c.pk).update(preview_status=status)
            self.stdout.write(f"{c.website_url}: {status}")
