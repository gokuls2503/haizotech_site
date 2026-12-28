from datetime import date, timedelta
from decimal import Decimal

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.projects.models import Project

from .models import Client, Subscriber, Subscription, add_months

URL = "/api/admin/subscriptions/"


class SubscriptionTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.manager = User.objects.create_user("m", "m@test.local", "x", role="manager")
        cls.member = User.objects.create_user("u", "u@test.local", "x", role="member")

    def setUp(self):
        self.client.force_authenticate(self.manager)

    def make(self, **kw):
        return Subscription.objects.create(**{"name": "Tool", "cost": Decimal("1200"), **kw})

    def test_only_managers(self):
        for user, code in [(None, 401), (self.member, 403)]:
            self.client.force_authenticate(user)
            for path in [URL, f"{URL}summary/"]:
                self.assertEqual(self.client.get(path).status_code, code)
            self.assertEqual(self.client.post(URL, {"name": "x"}).status_code, code)

    def test_create_edit_filter_delete(self):
        c = Client.objects.create(name="A", company="Acme")
        r = self.client.post(URL, {"name": "example.com", "category": "domain", "cycle": "yearly", "cost": "900", "client": c.id}, format="json")
        self.assertEqual(r.status_code, 201, r.data)
        self.assertEqual((r.data["client_name"], r.data["category_label"]), ("Acme", "Domains"))
        self.make(category="ai")
        self.assertEqual(self.client.get(URL, {"category": "domain"}).data["count"], 1)
        self.assertEqual(self.client.get(URL, {"search": "acme"}).data["count"], 1)
        item = f"{URL}{r.data['id']}/"
        self.assertEqual(self.client.patch(item, {"client": None, "plan": "Pro"}, format="json").data["client_name"], None)
        self.assertEqual(self.client.patch(item, {"cost": "-1"}, format="json").status_code, 400)
        self.assertEqual(self.client.delete(item).status_code, 204)

    def test_add_months_keeps_to_real_dates(self):
        self.assertEqual(add_months(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(add_months(date(2026, 12, 24), 1), date(2027, 1, 24))
        self.assertEqual(add_months(date(2026, 3, 1), -5), date(2025, 10, 1))

    def test_renew(self):
        today = timezone.localdate()
        soon = self.make(next_renewal=today + timedelta(days=3), cycle="yearly")
        self.assertEqual(self.client.post(f"{URL}{soon.id}/renew/").data["next_renewal"], add_months(soon.next_renewal, 12).isoformat())
        # several missed months still end up with a date in the future
        late = self.make(next_renewal=add_months(today, -4), cycle="monthly")
        self.assertGreater(self.client.post(f"{URL}{late.id}/renew/").data["next_renewal"], today.isoformat())
        self.assertEqual(self.client.post(f"{URL}{self.make(cycle='once').id}/renew/").status_code, 400)
        self.assertEqual(self.client.post(f"{URL}{self.make(status='cancelled').id}/renew/").status_code, 400)

    def test_summary_and_dashboard(self):
        today = timezone.localdate()
        self.make(category="ai", next_renewal=today + timedelta(days=5))
        self.make(category="ai", currency="USD", cost=20)
        self.make(category="domain", cycle="yearly", next_renewal=today - timedelta(days=1))
        self.make(status="cancelled", next_renewal=today)
        self.make(cycle="once", next_renewal=today)
        Subscriber.objects.create(email="a@b.com")
        d = self.client.get(f"{URL}summary/").data
        self.assertEqual({(p["cycle"], p["currency"]): (p["amount"], p["count"]) for p in d["payments"]}, {
            ("monthly", "INR"): (1200, 1), ("monthly", "USD"): (20, 1), ("yearly", "INR"): (1200, 1), ("once", "INR"): (1200, 1),
        })
        self.assertEqual((d["total"], d["active"], d["due_count"], d["overdue"], d["subscribers"]), (5, 4, 2, 1, 1))
        self.assertEqual(d["by_category"], {"ai": 2, "domain": 1, "other": 2})
        dash = self.client.get("/api/admin/dashboard/").data
        self.assertEqual(dash["renewals"]["count"], 2)
        self.assertEqual(len(dash["leads"]["monthly"]), 6)
        self.client.force_authenticate(self.member)
        self.assertNotIn("renewals", self.client.get("/api/admin/dashboard/").data)

    def test_project_without_client_has_no_client_name(self):
        Project.objects.create(name="Internal thing")
        self.assertIsNone(self.client.get("/api/admin/projects/").data["results"][0]["client_name"])
