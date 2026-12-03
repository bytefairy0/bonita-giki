# Bonita GIKI — GIKI for Women

Academic prototype (Software Engineering, Group 9) for **digital exit assistance** and
**healthcare access** for women students at GIKI. It runs on synthetic demo data only: it does
not issue real exit permissions, give medical advice, or send real emails or SMS.

| What | Where to read more |
|---|---|
| API contracts (every endpoint, roles, errors) | [`docs/api/README.md`](docs/api/README.md) |
| Database schema and ER diagram | [`docs/database.md`](docs/database.md) |
| Design system (colours, type, components) | [`docs/design-system.md`](docs/design-system.md) |
| Deployment to a server | [`docs/deployment.md`](docs/deployment.md) |
| Test report (what was run, results) | [`docs/test-report.md`](docs/test-report.md) |
| Known limitations | [`docs/known-limitations.md`](docs/known-limitations.md) |
| Engineering rules and phase plan | [`CLAUDE.md`](CLAUDE.md) |

## What it does

| Role | Can do |
|---|---|
| **Student** | Request to leave campus and follow the request; show a QR gate pass; browse MC doctors; request appointments (also after curfew); notifications |
| **Guardian** (no account) | Confirm or decline a trip from a single-use link (email is simulated) |
| **Warden** | Approve or reject exit requests for their hostel (with a recorded override when a guardian hasn't confirmed); see who is out; see after-curfew MC visits **without any medical detail** |
| **Gate security** | Scan or type a pass code, get a clear allow/deny, record exit and return; movement log |
| **MC doctor** | Set weekly hours and "available now"; accept, defer, or ask the student to come in person |
| **Admin** | Activity statistics (counts only), emergency notice editor, audit log, Django admin for demo data |

Privacy rules that are enforced by the API and tested: wardens, gate staff and admins can never
read appointment reasons; QR codes contain only a signed random token; every key action is in an
append-only audit log that never stores health data.

## Stack

| Layer | Stack |
|---|---|
| Frontend | React 19 · Vite 8 · TypeScript · Tailwind CSS v4 · shadcn/ui · React Router · TanStack Query · Motion · Lucide · Axios · qrcode.react · jsQR |
| Backend | Python 3.12+ · Django 5.2 LTS · Django REST Framework 3.18 · session + CSRF auth · gunicorn (production) |
| Database | PostgreSQL 17 (Docker Compose for local development) |
| Tests | pytest + pytest-django (on PostgreSQL) · Vitest + Testing Library + axe-core · Playwright (end-to-end) |

```
bonita-giki/
├── backend/            Django project (config/) and apps: core, accounts, exits, healthcare, notifications, audit
├── frontend/           React app (src/ by feature and role page) and Playwright tests (e2e/)
├── docs/               api/, database.md, design-system.md, deployment.md, test-report.md, known-limitations.md
├── docker-compose.yml  local PostgreSQL
└── CLAUDE.md           engineering rules and phase plan
```

## Local setup

Prerequisites: Node.js **20.19+** (22 LTS recommended), Python **3.12+** (tested with 3.14), and
Docker with Compose (or your own PostgreSQL 16+).

**1. Database**

```bash
cp backend/.env.example backend/.env
```

In `backend/.env` set `DJANGO_SECRET_KEY` (the file shows how to generate one), a local
`POSTGRES_PASSWORD`, and a `DEMO_USER_PASSWORD` for the demo accounts. Then:

```bash
docker compose up -d db
```

`docker compose ps` should show `healthy`. Using your own PostgreSQL? Create the user and database
from `POSTGRES_USER` / `POSTGRES_DB` and give the user `CREATEDB` (the tests create a test database).

**2. Backend** (terminal 1)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate              # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed_demo             # synthetic accounts and data
python manage.py runserver             # http://127.0.0.1:8000
```

**3. Frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev                            # http://localhost:5173
```

The Vite dev server proxies `/api` and `/admin` to Django, so the browser sees one origin and the
session and CSRF cookies just work.

## Demo accounts

`seed_demo` prints them; all use `DEMO_USER_PASSWORD`. `seed_demo --reset` starts over.

| Role | Accounts |
|---|---|
| Students | `student.ayesha`, `student.hira`, `student.mahnoor` (Rose Hall) · `student.sana`, `student.zoya`, `student.iqra` (Jasmine Hall) |
| Wardens | `warden.rose`, `warden.jasmine` |
| Gate security | `gate.main`, `gate.north` |
| Doctors | `dr.amna`, `dr.farah`, `dr.zainab` |
| Admin | `admin` |

All end in `@demo.bonita.test`. `seed_demo` also prints a guardian confirmation link for Hira's
request. New guardian links (and their simulated emails) are printed in the Django terminal.

Things to try: a student sends an overnight request → open the guardian link from the Django
terminal → the warden approves → the student opens **My gate pass** → the gate types the short
code and records the exit and return. Or: a student books Dr Zainab after 22:00 → the warden sees
an after-curfew alert with no reason → the doctor replies.

## Checks

Backend (in `backend/`, venv active, database running):

```bash
python manage.py check && python manage.py makemigrations --check --dry-run
pytest
ruff check . && ruff format --check .
python manage.py check_consistency     # cross-table rules on the current database
pip-audit -r requirements.txt          # known vulnerabilities in dependencies
```

Frontend (in `frontend/`):

```bash
npm test                               # Vitest unit/component tests
npm run lint                           # oxlint
npm run build                          # type-check + production build
npx playwright install chromium        # once
npm run test:e2e                       # Playwright (see below)
```

`npm run test:e2e` starts its own Django (port 8001) and a production build (port 5174), so your
dev servers can keep running. It **re-seeds the demo data** at the start (`seed_demo --reset`), and
reads the demo password from `DEMO_USER_PASSWORD` or `backend/.env`. The gate part of the exit
journey only runs between 07:00 and 19:59 campus time, because it needs a trip that starts now.

## Working together

- Never commit `.env` files, real passwords, secret keys or any real student or medical data.
- One branch per feature (`feature/healthcare`, …), merged through pull requests.
- Each app owns its migrations; run `makemigrations --check` before pushing.
- Write an endpoint's contract in `docs/api/README.md` before implementing it.

## Status

All eight phases of `CLAUDE.md` are complete: scaffolding, design foundation and landing page,
database and backend foundation, sign-in and dashboards, digital exit assistance, healthcare
access, supporting features, and final QA. See `docs/test-report.md` for the final results.
