from django.core.cache import cache
from django.core.management import call_command
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.crm.models import Lead
from apps.projects.models import Project, Task, TimeEntry


class PlatformTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed", admin_email="admin@test.local", admin_password="Str0ng!Pass#1", demo=True, verbosity=0)
        cls.admin = User.objects.get(email="admin@test.local")
        cls.member = User.objects.get(email="dev@example.com")
        cls.outsider = User.objects.create_user("out", "out@test.local", "Str0ng!Pass#1", role="member")

    def setUp(self):
        cache.clear()  # reset throttles

    def login(self, email, password="Str0ng!Pass#1"):
        r = self.client.post("/api/auth/login/", {"username": email, "password": password})
        self.assertEqual(r.status_code, 200, r.content)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        return r.data

    # --- public -----------------------------------------------------------
    def test_public_content(self):
        for path in ["settings", "services", "products", "industries", "posts", "jobs"]:
            r = self.client.get(f"/api/public/{path}/")
            self.assertEqual(r.status_code, 200, path)
        self.assertEqual(self.client.get("/api/public/services/").data[0]["title"], "Custom Software Development")
        self.assertEqual(self.client.get("/api/public/products/flokwave/").status_code, 200)

    def test_case_studies_public_and_managed(self):
        from apps.cms.models import CaseStudy

        hidden = CaseStudy.objects.create(title="Secret", client_name="X", summary="s", is_published=False)
        titles = [c["title"] for c in self.client.get("/api/public/case-studies/").data]
        self.assertIn("Fleet dispatch platform (sample)", titles)
        self.assertNotIn(hidden.title, titles)
        # writes need a manager; ratings are validated
        self.assertEqual(self.client.post("/api/admin/case-studies/", {}).status_code, 401)
        self.login(self.member.email, "demo-dev-pass-123")
        self.assertEqual(self.client.post("/api/admin/case-studies/", {"title": "t"}).status_code, 403)
        self.login(self.admin.email)
        bad = {"title": "T", "client_name": "C", "summary": "S", "rating": 9}
        self.assertEqual(self.client.post("/api/admin/case-studies/", bad, format="json").status_code, 400)
        ok = {**bad, "rating": 5, "website_url": "https://client.example"}
        self.assertEqual(self.client.post("/api/admin/case-studies/", ok, format="json").status_code, 201)

    def test_enquiry_creates_lead_and_honeypot_is_ignored(self):
        before = Lead.objects.count()
        ok = {"name": "A", "email": "a@b.com", "service": "ai_systems", "budget": "2_5l",
              "message": "We need a RAG system for documents."}
        self.assertEqual(self.client.post("/api/public/enquiries/", ok).status_code, 201)
        self.assertEqual(self.client.post("/api/public/enquiries/", {**ok, "website": "spam"}).status_code, 201)
        self.assertEqual(Lead.objects.count(), before + 1)
        self.assertEqual(self.client.post("/api/public/enquiries/", {**ok, "message": "hi"}).status_code, 400)

    def test_admin_api_requires_auth(self):
        self.assertEqual(self.client.get("/api/admin/projects/").status_code, 401)

    # --- auth & roles -----------------------------------------------------
    def test_login_with_email_and_dashboard(self):
        self.login("admin@test.local")
        r = self.client.get("/api/admin/dashboard/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("leads", r.data)
        self.assertEqual(self.client.get("/api/auth/me/").data["is_admin"], True)

    def test_member_sees_only_their_projects_and_no_crm(self):
        self.login("out@test.local")
        self.assertEqual(self.client.get("/api/admin/projects/").data["count"], 0)
        self.assertEqual(self.client.get("/api/admin/leads/").status_code, 403)
        self.assertNotIn("leads", self.client.get("/api/admin/dashboard/").data)
        project = Project.objects.get(name="Fleet Dispatch Dashboard")
        r = self.client.post("/api/admin/tasks/", {"project": project.id, "title": "sneaky"})
        self.assertEqual(r.status_code, 403)

    def test_member_works_on_tasks_but_cannot_edit_project(self):
        self.client.credentials()
        r = self.client.post("/api/auth/login/", {"username": "dev@example.com", "password": "demo-dev-pass-123"})
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {r.data['access']}")
        project = Project.objects.get(name="Fleet Dispatch Dashboard")
        self.assertEqual(self.client.patch(f"/api/admin/projects/{project.id}/", {"name": "x"}).status_code, 403)
        task = project.tasks.filter(status="todo").first()
        r = self.client.post("/api/admin/tasks/reorder/", [{"id": task.id, "status": "done", "order": 0}], format="json")
        self.assertEqual(r.status_code, 204)
        task.refresh_from_db()
        self.assertEqual(task.status, "done")
        self.assertIsNotNone(task.completed_at)

    def test_logged_hours_not_inflated_by_comments(self):
        self.login("admin@test.local")
        task = Task.objects.first()
        for _ in range(3):
            self.client.post("/api/admin/comments/", {"task": task.id, "body": "note"})
        TimeEntry.objects.create(task=task, user=self.admin, hours=2)
        TimeEntry.objects.create(task=task, user=self.admin, hours=1.5)
        r = self.client.get(f"/api/admin/tasks/{task.id}/")
        self.assertEqual(float(r.data["logged_hours"]), 3.5)
        self.assertEqual(r.data["comment_count"], 3)

    def test_application_resume_is_private(self):
        import tempfile
        from django.core.files.uploadedfile import SimpleUploadedFile
        from unittest import mock

        from django.core.files.storage import FileSystemStorage

        from apps.crm.models import JobApplication

        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(
            JobApplication._meta.get_field("resume"), "storage", FileSystemStorage(location=tmp)
        ):
            pdf = SimpleUploadedFile("cv.pdf", b"%PDF-1.4 test", content_type="application/pdf")
            r = self.client.post("/api/public/applications/", {"name": "C", "email": "c@d.com", "resume": pdf}, format="multipart")
            self.assertEqual(r.status_code, 201, r.content)
            exe = SimpleUploadedFile("cv.exe", b"MZ", content_type="application/octet-stream")
            r = self.client.post("/api/public/applications/", {"name": "C", "email": "c@d.com", "resume": exe}, format="multipart")
            self.assertEqual(r.status_code, 400)

            app = JobApplication.objects.latest("id")
            self.assertEqual(self.client.get(f"/api/admin/applications/{app.id}/resume/").status_code, 401)
            self.login("admin@test.local")
            listing = self.client.get("/api/admin/applications/").data["results"][0]
            self.assertNotIn("resume", listing)
            self.assertTrue(listing["has_resume"])
            r = self.client.get(f"/api/admin/applications/{app.id}/resume/")
            self.assertEqual(r.status_code, 200)
            self.assertEqual(b"".join(r.streaming_content), b"%PDF-1.4 test")
            # not r.close(): that would also close the database connection this test is using

    def test_completed_project_is_at_100_percent(self):
        self.login(self.admin.email)
        url = f"/api/admin/projects/{self.client.post('/api/admin/projects/', {'name': 'No tasks'}).data['id']}/"
        self.assertEqual(self.client.get(url).data["progress"], 0)
        self.client.patch(url, {"status": "completed"})
        self.assertEqual(self.client.get(url).data["progress"], 100)
        self.client.patch(url, {"status": "active"})  # reopened: back to counting tasks
        self.assertEqual(self.client.get(url).data["progress"], 0)

    def test_project_code_and_lead_conversion(self):
        self.login("admin@test.local")
        r = self.client.post("/api/admin/projects/", {"name": "New thing"})
        self.assertEqual(r.status_code, 201)
        self.assertEqual((r.data["kind"], r.data["code"][:4]), ("client", "HTC-"))
        lead = Lead.objects.first()
        r = self.client.post(f"/api/admin/leads/{lead.id}/convert/")
        self.assertEqual(r.data["status"], "won")
        self.assertIsNotNone(r.data["client"])
