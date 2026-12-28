"""Rules and queries that must hold on PostgreSQL as well as SQLite."""
from datetime import date
from unittest import mock

from django.db import IntegrityError, transaction
from django.test import RequestFactory
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.cms.models import BlogPost, CaseStudy, SiteSettings
from apps.crm.models import Client, Lead, Subscriber, Subscription
from apps.crm.views import client_ip
from apps.projects.models import Project, Task, TimeEntry


class DatabaseTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.boss = User.objects.create_user("boss", "Boss@Test.local", "x", role="admin")
        cls.member = User.objects.create_user("mem", "mem@test.local", "x", role="member")
        cls.other = User.objects.create_user("oth", "oth@test.local", "x", role="member")

    def setUp(self):
        self.client.force_authenticate(self.boss)

    def refused(self, write):
        with self.assertRaises(IntegrityError), transaction.atomic():
            write()

    def test_database_refuses_bad_values(self):
        lead = Lead.objects.create(name="a", email="a@a.co", message="m")
        project = Project.objects.create(name="p")
        task = Task.objects.create(project=project, title="t")
        for write in [
            lambda: Lead.objects.filter(pk=lead.pk).update(status="nope"),
            lambda: Lead.objects.filter(pk=lead.pk).update(value=-1),
            lambda: User.objects.filter(pk=self.member.pk).update(role="owner"),
            lambda: User.objects.filter(pk=self.member.pk).update(email="MEM@test.local"),
            lambda: Project.objects.create(name="x", start_date=date(2026, 2, 1), due_date=date(2026, 1, 1)),
            lambda: Task.objects.filter(pk=task.pk).update(priority=9),
            lambda: TimeEntry.objects.create(task=task, user=self.boss, hours=0),
            lambda: Subscription.objects.create(name="s", cost=-5),
            lambda: CaseStudy.objects.create(title="c", client_name="c", summary="s", rating=6),
            lambda: SiteSettings.objects.bulk_create([SiteSettings(pk=2)]),
        ]:
            self.refused(write)

    def test_bad_values_get_a_message_not_a_crash(self):
        project = Project.objects.create(name="p")
        for url, body in [
            ("leads", {"name": "a", "email": "a@a.co", "message": "m", "value": "-1"}),
            ("leads", {"name": "a", "email": "a@a.co", "message": "m", "status": "nope"}),
            ("projects", {"name": "p", "budget": "-1"}),
            ("projects", {"name": "p", "start_date": "2026-02-01", "due_date": "2026-01-01"}),
            ("tasks", {"title": "t", "project": project.pk, "estimate_hours": "-1"}),
            ("tasks/reorder", [{"id": 1, "status": "todo", "order": 9999999999}]),
            ("subscriptions", {"name": "s", "cost": "-1"}),
            ("case-studies", {"title": "c", "client_name": "c", "summary": "s", "rating": 6}),
        ]:
            r = self.client.post(f"/api/admin/{url}/", body, format="json")
            self.assertEqual(r.status_code, 400, (url, body))
        r = self.client.put("/api/admin/content/home/", {"data": {"hero": {"title": "a\x00b"}}}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_emails_are_the_same_whatever_their_capitals(self):
        self.boss.refresh_from_db()
        self.assertEqual(self.boss.email, "boss@test.local")
        r = self.client.post("/api/admin/users/", {"email": "MEM@Test.local", "username": "m2"}, format="json")
        self.assertEqual((r.status_code, list(r.data)), (400, ["email"]))
        self.assertEqual(self.client.patch(f"/api/admin/users/{self.member.pk}/", {"email": "Mem@test.local"}, format="json").status_code, 200)
        self.assertEqual(self.client.post("/api/admin/subscribers/", {"email": "New@Test.local"}, format="json").status_code, 201)
        self.assertEqual(self.client.post("/api/admin/subscribers/", {"email": "new@test.LOCAL"}, format="json").status_code, 400)
        self.assertEqual(Subscriber.objects.get().email, "new@test.local")
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post("/api/auth/login/", {"username": "BOSS@test.local", "password": "x"}).status_code, 200)

    def test_pages_never_repeat_or_skip_rows(self):
        Lead.objects.bulk_create([Lead(name=f"L{i}", email="a@a.co", message="m", value=None if i % 2 else 5) for i in range(60)])
        for ordering in ["status", "value", "-value"]:
            rows = [r for page in (1, 2, 3) for r in self.client.get(f"/api/admin/leads/?ordering={ordering}&page={page}").data["results"]]
            self.assertEqual(len({r["id"] for r in rows}), 60, ordering)
            self.assertIsNone(rows[-1]["value"] if ordering != "status" else None)
            if ordering != "status":
                self.assertIsNotNone(rows[0]["value"])

    def test_unpublished_posts_list_last(self):
        BlogPost.objects.create(title="draft", body="b")
        BlogPost.objects.create(title="live", body="b", status="published")
        self.assertEqual([p["title"] for p in self.client.get("/api/admin/posts/").data["results"]], ["live", "draft"])

    def test_member_counts_do_not_multiply(self):
        p = Project.objects.create(name="p", manager=self.member, status="active")
        p.members.set([self.boss, self.member, self.other])
        self.client.force_authenticate(self.member)
        d = self.client.get("/api/admin/dashboard/").data["projects"]
        self.assertEqual((d["total"], d["by_status"]), (1, {"active": 1}))
        self.assertEqual(self.client.get("/api/admin/projects/").data["count"], 1)

    def test_converting_twice_makes_one_client(self):
        lead = Lead.objects.create(name="a", email="a@a.co", message="m")
        for _ in range(2):
            self.assertEqual(self.client.post(f"/api/admin/leads/{lead.pk}/convert/").status_code, 200)
        self.assertEqual(Client.objects.count(), 1)

    def test_a_number_taken_at_the_last_moment_is_skipped(self):
        Project.objects.create(name="first", code="HZ-900")
        with mock.patch.object(Project, "free_code", side_effect=["HZ-900", "HZ-901"]):
            self.assertEqual(Project.objects.create(name="second").code, "HZ-901")
        with self.assertRaises(IntegrityError), transaction.atomic():  # other problems still surface
            Project.objects.create(name="x", budget=-1)

    def test_projects_and_products_are_numbered_apart(self):
        def add(**body):
            return self.client.post("/api/admin/projects/", {"name": "x", **body}, format="json").data

        buyer = Client.objects.create(name="A")
        self.assertEqual([add(client=buyer.pk)["code"], add(kind="product")["code"], add()["code"]], ["HTC-001", "HTP-001", "HTC-002"])
        self.assertIsNone(add(kind="product", client=buyer.pk)["client"])
        first = Project.objects.get(code="HTC-001")
        url = f"/api/admin/projects/{first.pk}/"
        self.assertEqual(self.client.patch(url, {"name": "y"}, format="json").data["code"], "HTC-001")
        moved = self.client.patch(url, {"kind": "product"}, format="json").data
        self.assertEqual((moved["code"], moved["client"]), ("HTP-003", None))
        self.assertEqual(self.client.patch(url, {"kind": "nope"}, format="json").status_code, 400)
        self.refused(lambda: Project.objects.update(kind="nope"))

    def test_unusable_ip_address_is_left_empty(self):
        get = RequestFactory().get
        self.assertIsNone(client_ip(get("/", REMOTE_ADDR="")))
        self.assertIsNone(client_ip(get("/", HTTP_X_REAL_IP="unknown")))
        self.assertEqual(client_ip(get("/", HTTP_X_REAL_IP="2001:db8::1")), "2001:db8::1")
