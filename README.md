# HaizoTech — website + admin platform

| Part | Stack | Folder |
|---|---|---|
| Public website | React 19, Vite, Tailwind CSS 4, Framer Motion | `frontend/src/public` |
| Admin portal (`/admin`) | React (same app, separate lazy-loaded bundle), TanStack Query | `frontend/src/admin` |
| API | Django 6, Django REST Framework, JWT (SimpleJWT) | `backend/` |
| Database | SQLite (PostgreSQL optional) | `backend/db.sqlite3` |

```
Browser ──► Vite dev server (localhost:5173)
              ├─ /            → React app (SPA)
              ├─ /api/*       → Django (localhost:8000) ──► SQLite
              └─ /media/*     → Django, public uploads (résumés are private, never here)

Django's built-in admin (emergency use): http://localhost:8000/django-admin/
```

## What's in it

**Public site** — every page of the current haizotech.com, rebuilt: interactive particle-network hero
with a live "deploy" terminal, rotating headline, stat counters, spotlight/tilt cards, an
auto-playing industries explorer, approach tabs, scroll-drawn process timeline, a two-click
"brief builder" that pre-fills the contact form, and a careers page with résumé upload.
The content is edited from the admin (see **Website content** below).

**Admin portal** — sign in at `/admin`:

- **Dashboard** — your open tasks, overdue count, active projects with progress, activity feed,
  enquiries per month and lead pipeline (managers).
- **Projects** — grid/list, auto codes (`HZ-001`), client, manager, team, budget, dates, repo &
  staging links. Each project has a drag-and-drop **Kanban board**, list view, **milestones**,
  **time tracking** (logged vs estimated, per person) and an **activity log**.
- **Tasks** — priority, assignee, due date, milestone, estimate, labels, Markdown description,
  comments and time entries. "My tasks" groups everything by Overdue / Today / This week.
- **CRM** — website enquiries land as **Leads** in a drag-and-drop pipeline (New → Contacted →
  Qualified → Proposal → Won/Lost), one-click convert to **Client**; **Applications** from the
  careers page (private résumé download); **Subscriptions**: the AI tools, domains, hosting and
  software the company pays for, with monthly cost and renewal dates (the dashboard shows what renews in the next
  30 days). Blog email subscribers are a tab on the same page.
- **Website content**
  - **Pages** — the text, pictures, buttons, menu and footer of every page. Sections can be hidden and most
    can be reordered; Services, Products, About, Careers and Blog can be switched off as whole pages.
  - Services, Products, Client work, Industries, Blog (Markdown with preview), Careers, Testimonials — add,
    edit, delete, or hide with the Live/Hidden switch.
  - **Site settings** — company details, addresses, social links, headline numbers, announcement bar.
- **Team & roles**
  | Role | Can do |
  |---|---|
  | Admin | Everything, incl. team accounts and site settings |
  | Manager | All projects, CRM, website content |
  | Member | Only projects they're on: tasks, comments, time |

Email notifications go to `NOTIFY_EMAILS` for every new enquiry and application. Public forms
are rate-limited and have a honeypot field against bots.

---

## Run locally

Requirements: Python 3.12+ and Node 20+. No database server is needed.

```bash
# backend
cd backend
python3.12 -m venv .venv
source .venv/bin/activate         # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp -n .env.example .env           # Windows: copy .env.example .env
python manage.py migrate
python manage.py runserver        # http://localhost:8000

# frontend (second terminal)
cd frontend
npm install
npm run dev                       # http://localhost:5173  (proxies /api to :8000)
```

On an empty database, load the starter content and create the admin account:

```bash
python manage.py seed --admin-email you@haizotech.com --admin-password "choose-a-strong-one" --demo
```

If port 8000 or 5173 is taken, choose others:

```bash
python manage.py runserver 8001
VITE_DEV_API=http://127.0.0.1:8001 npm run dev -- --port 5174
```

To use PostgreSQL instead, set `DB_ENGINE=postgres` and the `POSTGRES_*` values in `backend/.env`.

`seed` loads the content from the current site. `--demo` adds a sample client, project, tasks,
leads and a job opening, plus a member account `dev@example.com` / `demo-dev-pass-123` so
you can see the member view. Skip `--demo` in production.

Tests: `python manage.py test apps` (backend).

---

## Team sign-in with Google (OAuth 2.0)

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials) set up the OAuth consent
   screen, then create an **OAuth client ID** of type **Web application**.
2. Add the authorized redirect URI: `http://localhost:5173/api/auth/google/callback/` locally (use the port
   the website runs on), `https://your-domain/api/auth/google/callback/` in production.
3. Put the client ID, secret and that same URI in `backend/.env` as `GOOGLE_CLIENT_ID`,
   `GOOGLE_CLIENT_SECRET` and `GOOGLE_REDIRECT_URI`, then restart the backend.

Only active people on the **Team** page can sign in, matched by email; their role is unchanged. Once every
admin has signed in with Google, `PASSWORD_LOGIN=False` turns passwords off for `/admin`
(`/django-admin/` keeps using them).

---

## Page content and uploads

`frontend/src/content/schema.js` lists every page's sections and fields, with their original text. The admin
form is built from it, and only saved pages are stored in the database (`PageContent`). To make something new
editable, add a field there and read it in the page with `useSection`.

Pictures uploaded in the admin go to `backend/media/site/`. In production, serve `/media/` from the web server
and back up `backend/media/` together with the database.

---

## API overview

| Path | Auth | Purpose |
|---|---|---|
| `POST /api/auth/login/` | — | `{username or email, password}` → access + refresh JWT |
| `GET /api/auth/options/` | — | which sign-in methods are on |
| `/api/auth/google/{start,callback,finish}/` | — | Google sign-in → access + refresh JWT |
| `POST /api/auth/refresh/`, `/logout/` | — | rotate / blacklist refresh token |
| `GET/PATCH /api/auth/me/`, `POST /api/auth/change-password/` | JWT | own profile |
| `GET /api/public/{settings,services,products,industries,posts,jobs,testimonials}/` | — | website content |
| `GET /api/public/content/` | — | saved page content |
| `POST /api/public/{enquiries,applications,subscribe}/` | — | forms (rate-limited) |
| `/api/admin/dashboard/` | JWT | dashboard data |
| `/api/admin/{projects,milestones,tasks,comments,time-entries,activity}/` | JWT | project management |
| `POST /api/admin/tasks/reorder/` | JWT | Kanban moves |
| `/api/admin/{leads,clients,applications,subscribers,subscriptions}/` | Manager | CRM |
| `/api/admin/{services,products,industries,posts,jobs,testimonials}/` | Manager | content |
| `GET/PUT/DELETE /api/admin/content/<page>/` | Manager | page content (DELETE restores the original) |
| `POST /api/admin/uploads/` | Manager | picture upload |
| `/api/admin/users/`, `/api/admin/settings/` | Admin (write) | team, site settings |
