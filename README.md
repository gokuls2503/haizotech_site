# HaizoTech — website + admin platform

| Part | Stack | Folder |
|---|---|---|
| Public website | React 19, Vite, Tailwind CSS 4, Framer Motion | `frontend/src/public` |
| Admin portal (`/admin`) | React (same app, separate lazy-loaded bundle), TanStack Query | `frontend/src/admin` |
| API | Django 6, Django REST Framework, JWT (SimpleJWT) | `backend/` |
| Database | PostgreSQL in production, SQLite for local development | `backend/.env` |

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
- **Projects** — client projects (`HTC-001`) and your own products (`HTP-001`) in two sections, grid/list, client, manager, team, budget, dates, repo &
  staging links. Each project has a drag-and-drop **Kanban board** and a list view.
  Progress is the share of tasks done, and always 100% once the project is set to Completed.
- **Tasks** — priority, assignee, due date, estimate, labels, Markdown description,
  comments and time entries. "My tasks" groups everything by Overdue / Today / This week.
- **CRM** — website enquiries land as **Leads** in a drag-and-drop pipeline (New → Contacted →
  Qualified → Proposal → Won/Lost), one-click convert to **Client**; **Applications** from the
  careers page (private résumé download); **Subscriptions**: the AI tools, domains, hosting and
  software the company pays for, with monthly and yearly totals kept apart and renewal dates (the dashboard shows what renews in the next
  30 days). Blog email subscribers are a tab on the same page.
- **Accounting** (managers and admins)
  - **Accounting** — money received this month and this financial year (April to March), a
    daily/weekly/monthly chart (from August 2026), expenses, what is left over, and unpaid invoices. Money counts on the day it was received.
  - **Quotations** and **Invoices** — lines, discount, GST (CGST + SGST or IGST) and automatic numbers
    (`INV-2627-001`, restarting each April; `QTNN-262712-001` for a new customer and `QTNE-262712-001` for an existing
    client, with the month and restarting each month). Someone who isn't a client yet can be quoted and stays out of the
    Clients page until "Send to Clients". Setting a quotation to Won creates its invoice as a draft with the same amounts,
    which follows the quotation until it is sent. Both print or save as PDF. A new
    quotation starts from one of three kinds (Digital marketing; Website & SEO; Website, SEO & digital marketing) whose wording
    is in `admin/quoteKinds.js`; scope, prices, optional services, timeline, payment shares and terms can all be changed, and it
    is printed on the letterhead by `admin/Quote.jsx`, which lays out the A4 pages itself. An invoice is filled in on
    the company's own bill form (`admin/Bill.jsx`), which is also what is printed: HSN and unit per line, P.O., L.R., vehicle, D.C.
    and e-way bill numbers, CGST/SGST/IGST, round off to whole rupees and the amount in words. Paid, partly paid and overdue follow from the payments and the due date.
    Payments are recorded on the invoice. The bank details, GST number and usual terms printed on the documents are
    behind "Bank and GST details" on both pages and never part of the public API.
  - **Outstanding** (a tab of Accounting) — what clients have to pay, with the total, what is received, what is pending and
    the due date: budgets of client projects, invoices without such a project, and amounts typed in
    (`apps/billing/outstanding.py`). A project's invoices and payments count towards its budget, never on top of it.
  - **Income** (a tab of Accounting) — every invoice payment, plus money typed in for a project, a client or any other
    source. A project that isn't listed yet can be created in the same form. Deleting a project keeps its income.
  - **Bank account** (a tab of Accounting) — one or more accounts with a balance. Income and expenses that name an account
    show up in its transactions; other movements, such as transfers, are typed in and count as neither.
  - **Expenses** (a tab of Accounting) — typed in, plus every rupee payment of an active subscription on the day it is
    due (`apps/billing/recurring.py`, run when the page is opened or a subscription is saved).
- **Website content**
  - **Pages** — the text, pictures, buttons, menu and footer of every page. Sections can be hidden and most
    can be reordered; Services, Our work, About, Careers and Blog can be switched off as whole pages.
  - Services, Products, Client work, Industries, Blog (Markdown with preview), Careers, Testimonials — add,
    edit, delete, or hide with the Live/Hidden switch.
  - **Site settings** — company details, addresses, social links, headline numbers, announcement bar.
- **Team & roles**
  | Role | Can do |
  |---|---|
  | Admin | Everything, incl. team accounts and site settings |
  | Manager | All projects, CRM, accounting, website content |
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

Tests: `python manage.py test apps` (backend). They run on whichever database `.env` selects; run them on both
after changing a model (`DB_ENGINE=postgres python manage.py test apps`, the database user needs `CREATEDB`).

---

## Put it on a server

For a VPS with **Ubuntu 24.04+ or Debian 13+** and about 2 GB of memory (building the website needs most of it).
The files are in `deploy/`:

| File | What it is |
|---|---|
| `setup.sh` | installs everything below; safe to run again |
| `update.sh` | puts the latest version from GitHub live |
| `nginx.conf`, `nginx-tls.conf`, `nginx-cloudflare.conf` | web server: https, the React app, uploads, sign-in limit |
| `haizotech.service` | keeps the API (gunicorn) running, also after a restart |

**1. Point the domain at the server** (an A record for `example.com`, and one for `www` if you want it), and open
ports 22, 80 and 443 in the firewall.

**2. Install.** Use your own domain and email address (Let's Encrypt asks for one):

```bash
sudo apt update && sudo apt install -y git
sudo git clone https://github.com/gokuls2503/haizotech_site.git /srv/haizotech
sudo bash /srv/haizotech/deploy/setup.sh example.com you@example.com
```

This creates the PostgreSQL database, writes `backend/.env` with new secrets, builds the site, gets the https
certificate (which then renews itself) and starts everything.

**3. Bring your data along**, before anyone uses the new site. On the development machine, in `backend/`:

```bash
DB_ENGINE=sqlite .venv/bin/python manage.py migrate
DB_ENGINE=sqlite .venv/bin/python manage.py dumpdata -e contenttypes -e auth.permission -e admin -e sessions -e token_blacklist -o data.json
ssh you@server 'mkdir -m 700 move'
scp -r data.json private you@server:move/        # and media, if that folder exists
```

On the server:

```bash
cd /srv/haizotech/backend
sudo cat ~/move/data.json | sudo -u haizotech .venv/bin/python manage.py loaddata --format=json -
sudo cp -r ~/move/private/. /var/lib/haizotech/private/        # the same for media
sudo chown -R haizotech:haizotech /var/lib/haizotech
```

`data.json` holds personal details and password hashes: delete it on both machines afterwards. To start empty instead:
`sudo -u haizotech .venv/bin/python manage.py seed --admin-email you@example.com --admin-password "a-strong-one"`.

**4. Settings.** Edit `/srv/haizotech/backend/.env` for email notifications and Google sign-in, then
`sudo systemctl restart haizotech`.

**If the domain is on Cloudflare**, set SSL/TLS to **Full (strict)**. "Flexible" makes the site redirect in circles.

### Afterwards

```bash
sudo bash /srv/haizotech/deploy/update.sh        # new version from GitHub
sudo journalctl -u haizotech -n 100              # what the API logged
sudo certbot renew --dry-run                     # check that the certificate can renew
```

Client websites on the Our work page are shown live when they allow it, which is checked on every save. To check them all
again: `cd /srv/haizotech/backend && sudo -u haizotech .venv/bin/python manage.py check_previews`. A client site that you
host can allow it with the header `Content-Security-Policy: frame-ancestors 'self' https://example.com` (your own domain).

Projects whose website refuses need a screenshot. To take the missing ones, run this in `frontend/` on your own computer
(zsh, needs Chrome). It asks for the password without showing it, and saves the pictures to `frontend/.client-work/`:

```bash
(read -r "ADMIN_USER?Admin email: "; read -rs "ADMIN_PASS?Password: "; echo; export ADMIN_USER ADMIN_PASS
 SITE=https://example.com npm run capture:clients)
```

Look at the pictures, then run it again with `UPLOAD=1` before `npm` to take them afresh and put them on the site.
`FORCE=1` also replaces existing images. Websites that show an error are skipped, with the reason.

Uploads (`media`) and résumés (`private`) are in `/var/lib/haizotech`, outside the code. Back them up with the database,
off the server. Daily, from root's crontab (`%` must be written `\%` there):

```bash
runuser -u postgres -- pg_dump --format=custom haizotech > /root/haizotech-$(date +%F).dump     # restore: pg_restore --clean --if-exists -d haizotech FILE
cd /srv/haizotech/backend && runuser -u haizotech -- .venv/bin/python manage.py flushexpiredtokens
cd /srv/haizotech/backend && runuser -u haizotech -- .venv/bin/python manage.py clearsessions
```

**What the database enforces itself**: valid statuses, roles and types; no negative amounts; hours, ratings and project
dates in range; lower-case, unique emails; a single settings row. The rules are in each model's `Meta` (helpers in
`apps/core/constraints.py`). Adding an option to a list needs `makemigrations`.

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
| `/api/admin/{quotations,invoices,payments,receivables,expenses,bank-accounts,bank-transactions}/`, `/api/admin/{accounting,outstanding,billing-settings}/` | Manager | accounting |
| `POST /api/admin/quotations/<id>/invoice/` | Manager | turn a quotation into an invoice |
| `POST /api/admin/clients/<id>/promote/` | Manager | make a new customer a client |
| `/api/admin/{services,products,industries,posts,jobs,testimonials}/` | Manager | content |
| `GET/PUT/DELETE /api/admin/content/<page>/` | Manager | page content (DELETE restores the original) |
| `POST /api/admin/uploads/` | Manager | picture upload |
| `/api/admin/users/`, `/api/admin/settings/` | Admin (write) | team, site settings |
