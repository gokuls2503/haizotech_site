"""Load the website content (taken from the current haizotech.com) and,
optionally, an admin account and demo project data.

    python manage.py seed
    python manage.py seed --admin-email you@haizotech.com --admin-password '...'
    python manage.py seed --demo

Safe to re-run: content is upserted by title/slug, nothing is duplicated.
"""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.cms.models import CaseStudy, Industry, JobOpening, Product, Service, SiteSettings
from apps.crm.models import Client, Lead
from apps.projects.models import Milestone, Project, Task

User = get_user_model()

SETTINGS = dict(
    company_name="HaizoTech",
    tagline="Proprietary products & custom software, plainly delivered.",
    email="info@haizotech.com",
    phone="+91 8807341655",
    whatsapp="918807341655",
    address="23/2, Sarada Mill Road, Sundarapuram, Coimbatore, Tamil Nadu 641024, India",
    registered_address="3A, Udyam Nagar, Podanur, Coimbatore, Tamil Nadu 641023, India",
    linkedin="https://www.linkedin.com/company/haizotech",
    instagram="https://www.instagram.com/haizotech",
    response_time="within 24 hours",
    stats=[
        {"value": "0%", "label": "Outsourced development"},
        {"value": "24/7", "label": "Uptime monitoring"},
        {"value": "100%", "label": "Client code ownership"},
        {"value": "<24h", "label": "Human reply to every enquiry"},
    ],
)

SERVICES = [
    dict(
        title="Custom Software Development", icon="code-xml", is_core=True,
        summary="Full-stack web platforms and backend systems built around how your business actually runs.",
        bullets=["100% IP ownership", "No vendor lock-in", "Scalable microservices architecture"],
        tech=["TypeScript", "Node.js", "Python", "Django", "PostgreSQL", "OpenAPI", "Docker"],
        description=(
            "## Software that fits the business, not the other way round\n\n"
            "Off-the-shelf SaaS forces you into its workflow. Fragile custom code breaks the moment the "
            "original developer leaves. We build the third option: clean, documented systems on standard "
            "technology that your own team can run and extend.\n\n"
            "### How an engagement runs\n"
            "1. **Discovery** – a written scope with a fixed price per phase.\n"
            "2. **Weekly increments** – working software on a staging URL every week.\n"
            "3. **Quality gates** – typecheck, lint and tests on every merge.\n"
            "4. **Handover** – code, schema, infrastructure and runbooks are yours."
        ),
    ),
    dict(
        title="Web & Mobile Applications", icon="smartphone", is_core=True,
        slug="web-mobile-application-development",  # keep the existing site's URL
        summary="Fast, SEO-ready web apps and cross-platform mobile apps that feel native.",
        bullets=["Sub-second page loads", "Cross-platform consistency", "SEO-optimised architecture"],
        tech=["React", "Next.js", "React Native", "TypeScript", "Tailwind CSS", "GraphQL", "REST APIs"],
        description=(
            "## One product, every screen\n\n"
            "Customer portals, dashboards, booking flows and mobile apps that share one design system and one "
            "API — so iOS, Android and web never drift apart.\n\n"
            "- Performance budgets enforced in CI\n- Accessibility checked on every release\n"
            "- Analytics and crash reporting wired in from day one"
        ),
    ),
    dict(
        title="AI Systems & Integrations", icon="brain-circuit", is_core=True,
        summary="RAG pipelines, multi-agent workflows and LLM integrations — evaluated before rollout.",
        bullets=["Automated complex reasoning", "Secure on-premise AI deployments", "Data-driven predictive modelling"],
        tech=["RAG", "LangChain", "Multi-agent orchestration", "Claude", "GPT", "Gemini", "n8n"],
        description=(
            "## AI that earns its place\n\n"
            "We start with the workflow, not the model. Every AI feature ships with an evaluation harness, "
            "so you can see how accurate it is before customers do.\n\n"
            "- Document search and Q&A over your own data\n- Agents that act inside your existing tools\n"
            "- On-premise or private-cloud deployment for sensitive data"
        ),
    ),
    dict(
        title="Network Services & IT Solutions", icon="network", is_core=True,
        summary="Resilient infrastructure, zero-trust security and disaster recovery you can rely on.",
        bullets=["99.99% uptime targets", "Zero-trust security posture", "Disaster recovery & redundancy"],
        tech=["Kubernetes", "Terraform", "AWS", "Azure", "GCP", "Linux", "Nginx"],
        description=(
            "## Infrastructure that stays up\n\n"
            "From office networks to multi-cloud clusters: designed, documented and monitored 24/7.\n\n"
            "- Infrastructure-as-code for every environment\n- Backups tested by restoring them\n"
            "- Access reviews and least-privilege by default"
        ),
    ),
    dict(title="Cloud & DevOps", icon="cloud-cog",
         summary="Migrations, Kubernetes and CI/CD pipelines across AWS, Azure or GCP.",
         tech=["Docker", "Kubernetes", "GitHub Actions", "Terraform"]),
    dict(title="Data Analytics & BI", icon="chart-no-axes-combined",
         summary="Data pipelines, real-time dashboards and ML forecasting.",
         tech=["PostgreSQL", "dbt", "Metabase", "Python"]),
    dict(title="Cybersecurity", icon="shield-check",
         summary="Zero-trust, penetration testing and ISO 27001, SOC 2 & HIPAA readiness.",
         tech=["OWASP", "SIEM", "SSO / OAuth2"]),
    dict(title="Enterprise Integration", icon="workflow",
         summary="API ecosystems, ERP/CRM connectors and microservices that talk to each other.",
         tech=["REST", "GraphQL", "Webhooks", "Message queues"]),
]

PRODUCTS = [
    dict(
        name="FlokWave", accent="#02A1F2", status_label="Audio · in build", highlight="Devices in sync under 20 ms",
        tagline="One room, every phone, one sound — no cables, no internet.",
        summary="Turns the phones around you into a synchronised speaker array over local Wi-Fi.",
        bullets=["Sub-20 ms synced playback", "System-wide audio capture on iOS & Android",
                 "QR pairing with local discovery", "Per-client volume, roster control & auto-reconnect"],
        tech=["Flutter", "Dart", "Opus", "mDNS", "UDP"],
        image="https://haizotech.com/images/projects/flokwave.png",
    ),
    dict(
        name="EjectSite", accent="#6366F1", status_label="Developer tools · live", highlight="Framer → real code",
        tagline="Export. Extend. Evolve.",
        summary="Converts a published Framer site into a real codebase: plain HTML, React + Vite, or Next.js.",
        bullets=["Three export modes", "'Faithful' and 'Components' fidelity modes",
                 "Free preview before download", "Build-ready output"],
        tech=["Next.js", "React", "Vite", "TypeScript", "SQLite"],
        image="https://haizotech.com/images/projects/ejectsite.png",
    ),
]

UNSPLASH = "https://images.unsplash.com/{}?auto=format&fit=crop&w=1600&q=80"
INDUSTRIES = [
    ("Logistics", "Live tracking", "truck", "photo-1586528116311-ad8dd3c8310d",
     "Dispatch and tracking dashboards that stay accurate under load."),
    ("Cloud & Internal Tooling", "Multi-cloud", "server", "photo-1573164713988-8665fc963095",
     "Control planes with cost and access visibility across providers."),
    ("Healthcare", "HIPAA-ready", "heart-pulse", "photo-1631217868264-e5b90bb7e133",
     "Patient-facing systems with role-based access, audit trails and careful data handling."),
    ("FinTech", "Audit-ready", "landmark", "photo-1556740738-b6a63e27c4df",
     "UPI and Razorpay integrations, reconciliation flows and ledgers."),
    ("Education", "Multi-tenant", "graduation-cap", "photo-1509062522246-3755977927d7",
     "Attendance, fees, timetables and parent access in one place."),
    ("Hospitality", "Real-time", "hotel", "photo-1582719478250-c89cae4dc85b",
     "Room and venue booking with live availability and pricing rules."),
]


class Command(BaseCommand):
    help = "Seed website content, an optional admin user, and optional demo data."

    def add_arguments(self, parser):
        parser.add_argument("--admin-email")
        parser.add_argument("--admin-password")
        parser.add_argument("--demo", action="store_true", help="Add sample clients, leads, projects and tasks")

    @transaction.atomic
    def handle(self, *args, **opts):
        s = SiteSettings.load()
        for k, v in SETTINGS.items():
            if not getattr(s, k):
                setattr(s, k, v)
        s.save()

        for i, data in enumerate(SERVICES):
            Service.objects.update_or_create(title=data["title"], defaults={**data, "order": i})
        for i, data in enumerate(PRODUCTS):
            Product.objects.update_or_create(name=data["name"], defaults={**data, "order": i})
        for i, (name, tag, icon, photo, desc) in enumerate(INDUSTRIES):
            Industry.objects.update_or_create(
                name=name,
                defaults=dict(tag=tag, icon=icon, image=UNSPLASH.format(photo), description=desc, order=i),
            )
        self.stdout.write(self.style.SUCCESS("Website content seeded."))

        admin = None
        if opts["admin_email"] and opts["admin_password"]:
            admin, created = User.objects.get_or_create(
                email=opts["admin_email"],
                defaults={"username": opts["admin_email"].split("@")[0], "role": User.Role.ADMIN},
            )
            admin.role = User.Role.ADMIN
            admin.is_staff = admin.is_superuser = True
            admin.set_password(opts["admin_password"])
            admin.save()
            self.stdout.write(self.style.SUCCESS(f"Admin {'created' if created else 'updated'}: {admin.email}"))

        if opts["demo"]:
            self._demo(admin or User.objects.filter(is_superuser=True).first())

    def _demo(self, owner):
        today = timezone.localdate()
        dev, _ = User.objects.get_or_create(
            email="dev@example.com",
            defaults=dict(username="demo.dev", first_name="Demo", last_name="Developer",
                          role=User.Role.MEMBER, title="Engineer", avatar_color="#10B981"),
        )
        if not dev.password:
            dev.set_password("demo-dev-pass-123")
            dev.save()

        client, _ = Client.objects.get_or_create(
            name="Ravi Kumar", company="Sample Logistics Pvt Ltd",
            defaults=dict(email="ravi@example.com", industry="Logistics"),
        )
        project, created = Project.objects.get_or_create(
            name="Fleet Dispatch Dashboard",
            defaults=dict(client=client, status=Project.Status.ACTIVE, manager=owner, color="#1E82E8",
                          start_date=today - timedelta(days=21), due_date=today + timedelta(days=40),
                          description="Live vehicle tracking and dispatch board for the operations team."),
        )
        if created:
            project.members.add(*(u for u in (owner, dev) if u))
            m1 = Milestone.objects.create(project=project, title="Discovery & scope", is_done=True,
                                          due_date=today - timedelta(days=14), order=0)
            m2 = Milestone.objects.create(project=project, title="MVP on staging",
                                          due_date=today + timedelta(days=10), order=1)
            Milestone.objects.create(project=project, title="Production launch",
                                     due_date=today + timedelta(days=40), order=2)
            rows = [
                ("Write scope document", "done", m1, owner, -15),
                ("Database schema for vehicles & trips", "done", m2, dev, -5),
                ("Live map with WebSocket updates", "in_progress", m2, dev, 3),
                ("Dispatcher assignment flow", "todo", m2, dev, 8),
                ("Role-based access for drivers", "todo", m2, owner, 9),
                ("Code review: trip API", "review", m2, owner, 1),
            ]
            for i, (title, st, ms, who, due) in enumerate(rows):
                Task.objects.create(project=project, milestone=ms, title=title, status=st, assignee=who,
                                    reporter=owner, due_date=today + timedelta(days=due), order=i)
        Project.objects.get_or_create(
            name="Clinic Appointment Portal",
            defaults=dict(status=Project.Status.PLANNING, manager=owner, color="#10B981",
                          due_date=today + timedelta(days=75)),
        )
        for name, svc, budget, st in [
            ("Anitha S", "web_mobile", "5_15l", "new"),
            ("Mohan R", "ai_systems", "gt_15l", "qualified"),
            ("Priya V", "custom_software", "2_5l", "contacted"),
        ]:
            Lead.objects.get_or_create(
                email=f"{name.split()[0].lower()}@example.com",
                defaults=dict(name=name, service=svc, budget=budget, status=st,
                              message="We'd like to discuss a project with your team."),
            )
        JobOpening.objects.get_or_create(
            title="Full-stack Engineer (React + Django)",
            defaults=dict(summary="Build client systems end-to-end with a small senior team.",
                          requirements=["3+ years with React or Django", "Comfortable with PostgreSQL",
                                        "Writes clear, tested code"], is_open=True),
        )
        # Sample client-work entries so the Products page section is visible locally.
        # Real handed-over projects are added from Admin → Website → Client work.
        for i, (title, client_name, industry, img, summary, outcomes, tech, review, who, role, accent) in enumerate([
            ("Fleet dispatch platform (sample)", "Sample Logistics Pvt Ltd", "Logistics", "photo-1740914994657-f1cdffdc418e",
             "Live vehicle tracking, dispatcher assignment and driver app, replacing spreadsheets and phone calls.",
             ["Dispatch time cut from 20 to 4 minutes", "120 vehicles tracked live", "Handed over with full source & docs"],
             ["React", "Django", "PostgreSQL", "WebSockets"],
             "They shipped working software every week and the handover was the cleanest we've had. Our team owns it now.",
             "Ravi Kumar", "Operations Head", "#1E82E8"),
            ("Clinic booking portal (sample)", "Sample Health Clinic", "Healthcare", "photo-1504813184591-01572f98c85f",
             "Online appointments, doctor schedules and SMS reminders with role-based staff access.",
             ["No-shows down 35%", "Front desk calls halved"],
             ["Next.js", "Django", "Twilio"],
             "Clear communication, honest estimates, and the portal simply works.",
             "Dr. Meena R", "Founder", "#10B981"),
            ("School ERP (sample)", "Sample Public School", "Education", "photo-1509062522246-3755977927d7",
             "Attendance, fee collection and parent app across three campuses.",
             ["Fee collection fully online", "3 campuses on one system"],
             ["React Native", "Django", "Razorpay"],
             "Parents love the app and our admin work dropped dramatically.",
             "S. Kannan", "Principal", "#6366F1"),
        ]):
            CaseStudy.objects.get_or_create(
                title=title,
                defaults=dict(client_name=client_name, industry=industry, image=UNSPLASH.format(img), summary=summary,
                              outcomes=outcomes, tech=tech, review=review, reviewer_name=who, reviewer_role=role,
                              rating=5, website_url="https://example.com", delivered="2026", accent=accent, order=i),
            )
        self.stdout.write(self.style.SUCCESS("Demo data added."))
