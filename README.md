# codeVstudio CRM

Unified agency CRM and delivery platform for **codeVstudio** (`Lead → Project Brief → Proposal → Project → Invoice → Retention`), built with React + TypeScript + Vite + Tailwind CSS v4 + Zustand + FastAPI + SQLAlchemy + Alembic.

## Features
- **Brand & Glass UI**: codeVstudio blue-and-white palette (`#002868`, `#0066FF`, `#00AAFF`), light & dark mode, frosted-glass surfaces, wallpaper dim overlay slider (`0–100%`), Newsreader + Inter typography, Claude-style collapsible sidebar with Recent records, and centered Command Composer (`Ctrl/Cmd+K`).
- **Core CRM**: Leads (inbound/outbound, configurable scoring breakdown, duplicate detection & merge, round-robin assignment, embeddable public capture form `/public/lead-form`, Lead → Client + Deal conversion), Companies, Multi-contact directory (tags, segments, bulk actions, CSV import/export), Kanban Pipeline (drag & drop, stage-age warnings, Deal Health Ring, weighted forecast), Activities (`@mentions`), Tasks, and unified **Client Thread** vertical timeline.
- **Agency Lifecycle**: Project Briefs (+ public intake link), Proposals (line items, milestones, versioning, e-sign auto-creating Projects), Projects (milestones, time tracking, budget vs. actual), Finance (INR default, GST invoicing, printable PDF invoice, retainers, expenses), Contracts, Client Portal, and Retention/NPS.
- **Automation & Intelligence**: Visual Workflow Builder (`Trigger → Condition → Action`), Email Templates & Sequences, Notifications Center, Calendar (+ Google Calendar adapter stub), Analytics & Revenue Forecast (CSV/PDF export), Team Capacity, Rule-based + optional LLM AI Studio, and 6-Role RBAC + Audit Logs + API Keys.

---

## Setup (Windows PowerShell)

### 1. One-Time Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit `backend/.env` if using PostgreSQL, or leave `DATABASE_URL=sqlite:///./codevstudio.db` for local quickstart.

Run migrations and seed initial data:
```powershell
alembic upgrade head
python -m app.seed
cd ..
```

### 2. Install Frontend Dependencies (One-Time)
From the repository root:
```powershell
npm install
```

### 3. Start Frontend + Backend Together
From the repository root (`C:\Users\Mohamed Affan\OneDrive\Desktop\CRM`):
```powershell
npm run dev
```
This starts both servers in one terminal (press `Ctrl + C` to stop both):
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:8000` (health check: `http://localhost:8000/health`)

Optional single-service commands (from the repository root):
- `npm run dev:frontend` — Vite frontend only
- `npm run dev:backend` — FastAPI backend only

---

## Demo Logins (Password: `codevstudio123`)

| Role | Email | Access Scope |
| :--- | :--- | :--- |
| **Admin** | `admin@codevstudio.in` | Full workspace, RBAC, settings, audit logs |
| **Sales** | `sales@codevstudio.in` | Leads, companies, contacts, pipeline, proposals, emails |
| **PM** | `pm@codevstudio.in` | Projects, briefs, client thread, tasks, team capacity |
| **Developer** | `dev@codevstudio.in` | Projects, tasks, timesheets, files, messages |
| **Finance** | `finance@codevstudio.in` | Invoices, retainers, expenses, contracts, analytics |
| **Client** | `client@acmecorp.in` | Dedicated Client Portal (milestones, approvals, invoices) |

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Production Requirement |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection URI (e.g. Neon/Supabase/Render `postgresql://...`). Local dev may use `sqlite:///./codevstudio.db`. | **Required** (Postgres only, SSL enforced; SQLite blocked) |
| `SECRET_KEY` | JWT signing secret (minimum 16 chars, random 32+ bytes). | **Required** (default placeholders rejected) |
| `ENVIRONMENT` | `local` or `production`. | Set `production` in deployed backend |
| `CORS_ORIGINS` | Comma-separated allowed origins (`https://crm-peach-phi.vercel.app`). | **Required** (wildcard `*` rejected) |
| `LLM_PROVIDER` | `rule_based` or external provider | Optional (`rule_based`) |
| `LLM_API_KEY` | Optional API key for external LLM | Optional |

### Frontend (`.env` / Vercel Env)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Deployed FastAPI backend URL (e.g. `https://codevstudio-crm-api.onrender.com/api/v1`). Leave `/api/v1` when using unified Vercel `services` routing. | `/api/v1` |

---

## Production Deployment (Vercel + PostgreSQL, or Render/Railway)

> **Hosting Recommendation:** **Render or Railway** is recommended for the FastAPI backend because it runs a persistent ASGI worker (no serverless cold starts), supports long-lived SSE streams (`/api/v1/notifications/stream`), and runs `alembic upgrade head` automatically via `render.yaml` `preDeployCommand`. Deploy the Vite frontend on Vercel with `VITE_API_BASE_URL` pointing to your Render/Railway URL, or deploy both together using `vercel.json` (`services` + `backend/main.py`).

### Migrate & Seed Production Postgres
From `backend/` with your production `DATABASE_URL` exported:
```powershell
$env:DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require"
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\python.exe -m app.seed
```

### Verify Health & All 6 Role Logins
```powershell
curl https://your-backend-domain/health
# Expected: {"status":"ok","database":"connected"}
```

---

## Folder Structure

```text
src/
  app/            moduleRegistry.ts (single source of truth for nav & routes)
  components/     reusable ui/, layout/, data/, charts/, forms/, feedback/, ai/, brand/
  features/       self-contained feature modules (api, components, pages, index.ts)
  lib/            api.ts (refresh interceptor), formatters.ts (INR), permissions.ts (RBAC)
  store/          Zustand stores (auth, theme, ui, notifications)
  styles/         tokens.css (light/dark brand variables)
  types/          crm.ts (strict shared TypeScript types)
backend/
  app/
    core/         config.py, security.py
    db/           database.py, models.py
    modules/      modular feature routers & services
    shared/       audit.py, rbac.py, pagination.py, csv_utils.py
    seed/         python -m app.seed
```

---

## How to Add a New Module in 5 Steps
1. **Backend Model & Migration**: Add SQLAlchemy model in `backend/app/db/models.py` and generate an Alembic migration (`alembic revision --autogenerate -m "..."`).
2. **Backend Router**: Create `backend/app/modules/<name>/router.py` using `deps.get_current_active_user` and `record_audit_log(...)`, then mount it in `backend/app/api/router.py`.
3. **Frontend Feature Folder**: Create `src/features/<name>/pages/<Name>Page.tsx` and export it from `src/features/<name>/index.ts`.
4. **Register Module**: Add an entry to `MODULE_REGISTRY` in `src/app/moduleRegistry.ts` and update `ROLE_PERMISSIONS` in `src/lib/permissions.ts` + `backend/app/shared/rbac.py`.
5. **Route & Test**: Add a lazy `<Route>` in `src/App.tsx` and add backend/frontend tests under `backend/tests/` and `src/features/<name>/`.

---

## Testing & Verification
```powershell
# Backend tests
cd backend; .\.venv\Scripts\pytest.exe

# Frontend tests, lint & build
npm run test
npm run lint
npm run build
```
