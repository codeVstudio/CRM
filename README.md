# codeVstudio CRM

Unified agency CRM and delivery platform for **codeVstudio** (`Lead → Project Brief → Proposal → Project → Invoice → Retention`), built with React + TypeScript + Vite + Tailwind CSS v4 + Zustand + FastAPI + SQLAlchemy + Alembic.

## Features
- **Brand & Glass UI**: codeVstudio blue-and-white palette (`#002868`, `#0066FF`, `#00AAFF`), light & dark mode, frosted-glass surfaces, wallpaper dim overlay slider (`0–100%`), Newsreader + Inter typography, Claude-style collapsible sidebar with Recent records, and centered Command Composer (`Ctrl/Cmd+K`).
- **Core CRM**: Leads (inbound/outbound, configurable scoring breakdown, duplicate detection & merge, round-robin assignment, embeddable public capture form `/public/lead-form`, Lead → Client + Deal conversion), Companies, Multi-contact directory (tags, segments, bulk actions, CSV import/export), Kanban Pipeline (drag & drop, stage-age warnings, Deal Health Ring, weighted forecast), Activities (`@mentions`), Tasks, and unified **Client Thread** vertical timeline.
- **Agency Lifecycle**: Project Briefs (+ public intake link), Proposals (line items, milestones, versioning, e-sign auto-creating Projects), Projects (milestones, time tracking, budget vs. actual), Finance (INR default, GST invoicing, printable PDF invoice, retainers, expenses), Contracts, Client Portal, and Retention/NPS.
- **Automation & Intelligence**: Visual Workflow Builder (`Trigger → Condition → Action`), Email Templates & Sequences, Notifications Center, Calendar (+ Google Calendar adapter stub), Analytics & Revenue Forecast (CSV/PDF export), Team Capacity, Rule-based + optional LLM AI Studio, and 6-Role RBAC + Audit Logs + API Keys.

---

## Setup (Windows PowerShell)

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit `backend/.env` if using PostgreSQL, or leave `DATABASE_URL=sqlite:///./codevstudio.db` for local quickstart.

Run migrations and seed demo data:
```powershell
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
From the repository root:
```powershell
npm install
npm run dev
```
Open `http://localhost:5173`.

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

## Environment Variables (`backend/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `DATABASE_URL` | SQLAlchemy URI (`sqlite:///./codevstudio.db` or PostgreSQL) | `sqlite:///./codevstudio.db` |
| `SECRET_KEY` | JWT signing key (set strong secret in production) | env-provided |
| `BACKEND_CORS_ORIGINS` | Allowed frontend origins | `http://localhost:5173` |
| `LLM_PROVIDER` | `rule_based` or external provider | `rule_based` |
| `LLM_API_KEY` | Optional API key for external LLM | empty |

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
