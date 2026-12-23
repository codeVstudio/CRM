# codeVstudio CRM — Repository Audit Report

**Audit Date:** 2026-12-22  
**Auditor:** Principal Software Architect / Full-Stack & Security Engineering Review  
**Reference Input:** Master Engineering Prompt (Note: **`crm.pdf` was NOT attached or found anywhere in the workspace**; reconciliation is performed against all requirements stated in the Master Engineering Prompt and verified against live repository source code.)

---

## 1. Original Repository Structure

- **Frontend (Root):** React 19.2.8, TypeScript ~6.0.2, Vite 8.3.0, Tailwind CSS v4.3.3 (`@tailwindcss/vite`), React Router 7.18.4, Zustand 5.0.15, `lucide-react` 1.54.0, `@tanstack/react-virtual`, Vitest 5.1.2, `oxlint` 1.81.0.
  - `src/app/moduleRegistry.ts` — central navigation & shortcut registry.
  - `src/features/<module>/` — 24 modular feature directories (activities, admin, ai-assist, analytics, auth, automations, briefs, calendar, client-portal, client-thread, companies, contacts, contracts, deals, emails, finance, home, leads, notifications, projects, proposals, retention, settings, tasks, team).
  - `src/pages/` — 20 legacy/detail pages (`Messages.tsx`, `Files.tsx`, `ProjectDetails.tsx`, `CompanyProfile.tsx`, `LeadDetails.tsx`, plus duplicate V1 pages like `Dashboard.tsx`, `Leads.tsx`, `Clients.tsx`, `Finance.tsx`, `Projects.tsx`, `Settings.tsx`, `Team.tsx`, `UserManagement.tsx`, `AuditLogs.tsx`, `Analytics.tsx`, `AcquisitionDashboard.tsx`, `ProjectBriefs.tsx`, `Login.tsx`, `Register.tsx`, `ClientThread.tsx` still on disk).
  - `src/components/` — shared `ui/`, `layout/`, `data/`, `charts/`, `forms/`, `feedback/`, `ai/`, `brand/` libraries.
  - `src/store/` — `auth.ts`, `notifications.ts`, `theme.ts`, `ui.ts`.
  - `src/lib/` — `api.ts`, `formatters.ts`, `permissions.ts`, `utils.ts`.
  - `src/styles/tokens.css` — CSS custom properties for light/dark frosted-glass theme.
- **Backend (`backend/`):** FastAPI >=0.110, SQLAlchemy >=2.0 (sync), Alembic >=1.13, `psycopg2-binary`, Pydantic >=2.7, `pydantic-settings`, `passlib[bcrypt]`, `bcrypt==3.2.2`, `python-jose[cryptography]`, `slowapi`, `httpx`, `respx`, `beautifulsoup4`, `pytest`.
  - `backend/app/core/` — `config.py`, `security.py`, `providers.py`.
  - `backend/app/db/` — `database.py`, `models.py` (41 SQLAlchemy models).
  - `backend/app/shared/` — `audit.py`, `csv_utils.py`, `pagination.py`, `rbac.py`.
  - `backend/app/api/endpoints/` — legacy V1 routers (`auth`, `users`, `companies`, `briefs`, `projects`, `phase8`, `phase9`, `phase10`, `phase11`, `phase12`, `dashboard`, `health`).
  - `backend/app/modules/` — 16 modular V2 routers (`home`, `admin`, `settings`, `search`, `ai_assist`, `leads`, `contacts_companies`, `deals`, `activities_tasks`, `client_thread`, `briefs_proposals`, `projects_v2`, `finance_v2`, `retention`, `client_portal`, `collaboration`).
  - `backend/alembic/versions/` — 9 migration files (`adbf8a1179ec` through `f9a1c3d20001`).
  - `backend/app/seed/__main__.py` — currently seeds only pipeline stages and 2 admin accounts (`mohamedaffan.ms@codevstudio.in`, `mirzakareembaig.f@codevstudio.in`).
  - `backend/tests/` — 12 pytest modules (24 tests passing on in-memory SQLite).
- **Infrastructure & Config:** `vercel.json` (Vercel Services config for `app` + `backend`), `render.yaml`, `backend/Procfile`, `.env.example`, `backend/.env.example`, `PROGRESS.md`, `README.md`.
- **Missing Expected Files:** `crm.pdf`, `docs/*` (12 areas), `CLAUDE.md`, `AGENTS.md`, `.cursorrules`, Playwright E2E suite, GitHub Actions CI/CD workflows.

---

## 2. Module & Area Audit Matrix

| Area | Existing Status | PDF / Prompt Requirement | Identified Gap | Required Action |
|---|---|---|---|---|
| **Health & DB** | Verified | `GET /health` checking DB connectivity | `backend/app/api/endpoints/health.py` returns raw exception string `str(e)` on 503 | Sanitize error detail in production; document pooler config |
| **Authentication** | Partial (S1 defects) | No open staff registration, 15m access / 7d refresh, logout, accept-invite, reset expiry, rate limits, HttpOnly refresh cookie, Argon2id plan | `/auth/register` allows setting `role`; `/auth/forgot-password` exposes `dev_reset_token` unconditionally; `/auth/reset-password` ignores `reset_token_expires`; no `/auth/logout` or `/auth/accept-invite`; `deps.py` accepts refresh tokens as access tokens; `security.SECRET_KEY` snapshot; plaintext refresh tokens in DB; no rate limits; password length not enforced; no TOTP | Fix critical auth defects now (expiry check, hide `dev_reset_token` in prod, reject non-access tokens in `deps.py`, add `/auth/logout`, dynamic `settings.SECRET_KEY`, rate limit hooks, prevent privilege escalation on `/auth/register`); document full cookie/Argon2id/TOTP roadmap |
| **RBAC & Security** | Partial (S1 defects) | 6-role matrix enforced at route + record level; client isolation from token; hide cost/margin from dev/client | `client_portal/router.py` falls back to `Company.first()`; `client_thread/router.py`, `finance_v2/router.py`, `search/router.py`, `leads/router.py`, `deals/router.py`, `briefs_proposals/router.py` lack role/company guards; missing HSTS/CSP/Referrer-Policy headers; `allow_origin_regex` allows any `*.vercel.app` with credentials; CSV injection not escaped | Patch all S1 tenant-isolation and missing RBAC guards; add security headers; escape CSV cells; remove overly broad CORS regex; keep existing response shapes |
| **Leads** | Partial | Scoring, dedupe, merge, round-robin, public capture w/ spam rejection, atomic conversion (US-01, US-02) | Missing `require_module_write("leads")` on mutations; `convert` is not idempotent (can duplicate deals); `public-capture` has no honeypot/rate limit | Add write guard, idempotent conversion check, honeypot spam guard |
| **Companies & Contacts** | Verified / Partial | CRUD, CSV import/export, tags/segments | `csv_utils.py` vulnerable to formula injection; `pagination.py` max page size is 200 instead of 100 | Patch CSV escaping and cap `page_size` to 100 |
| **Deals / Pipeline** | Partial | Stage changes save, `lost` requires reason (US-03), weighted forecast, Kanban | `move_deal_stage` does not require `win_loss_reason` on `lost`; missing write guard; forecast exposed to clients | Require `win_loss_reason` for `lost`; add write guard & client denial |
| **Activities & Tasks** | Partial | CRUD, next-task tracking, client thread integration | Missing fine-grained role checks on legacy V1 endpoints (`phase8.py`) | Document reconciliation and keep V1/V2 backward compatible |
| **Project Briefs** | Partial | Shareable token links, public intake, 128-bit+ tokens | `share_token` uses `token_urlsafe(12)` (96-bit) | Upgrade new tokens to `token_urlsafe(24)` (192-bit) |
| **Proposals** | Partial | Versioning, acceptance locks version & creates exactly one project (US-04) | `accept_proposal_and_create_project` does not guard against repeat acceptance (creates duplicate projects!) | Make acceptance idempotent / reject re-acceptance with 409; require write permission |
| **Projects & Time** | Verified / Partial | Projects, milestones, deliverables, time tracking | Legacy `/projects` and `/projects-v2` coexist; `hours` is `Float` (acceptable for hours, not money) | Document coexistence & route map |
| **Finance** | Partial (S1/S2 defects) | Unique sequential GST invoice numbering (<=16 chars), server-side `Decimal` totals (US-05), role/client isolation | Uses `float` arithmetic; `count()+101` numbering collides after deletes; no role/company checks on read/write; no PDF endpoint on backend (frontend printable) | Switch totals to `Decimal`; use collision-safe FY invoice numbering (`INV-YY-NNNN` <=16 chars); enforce finance RBAC & client company scoping |
| **Client Thread** | Partial (S1 leak) | Chronological relationship timeline (US-07) | No authorization/company check on `/{company_id}` | Enforce client isolation (clients may only read their own `company_id`) |
| **Client Portal** | Broken (S1 leak) | Clients access only own company records (US-06) | Falls back to `db.query(Company).first()` when `company_id` missing! | Remove `Company.first()` fallback; enforce strict `company_id` scoping for non-admins |
| **Files & Storage** | Partial | Private Supabase Storage bucket, signed URLs (5m), 25MB limit, allowlist | Uses metadata records (`file_items`) rather than Supabase Storage signed URLs | Document gap; preserve existing metadata API |
| **Search** | Broken (S1 leak) | Scoped global search | Exposes all companies, leads, deals (with values), invoices to any authenticated role including clients | Restrict results by role & client `company_id`; mask deal values for developers |
| **Admin & Audit Logs** | Verified / Partial | RBAC matrix, API keys (hashed), audit log, export/backup | `/admin/backup` is a snapshot stub (no real pg_dump/Supabase backup trigger) | Document honestly as stub/partial |
| **Deployment & Env** | Partial | Separate local/preview/prod; `MIGRATION_DATABASE_URL`; `CORS_ORIGINS` includes `https://crm.codevstudio.in` | `render.yaml` only lists `crm-peach-phi.vercel.app`; `config.py` lacks `MIGRATION_DATABASE_URL`, Supabase/Email/AI vars; `alembic/env.py` ignores `MIGRATION_DATABASE_URL`; `psycopg2` instead of `psycopg 3` | Update `config.py`, `alembic/env.py`, `render.yaml`, `.env.example`, `backend/.env.example` |
| **SEO, Analytics & Legal** | Missing | `noindex, nofollow` on app/portal/shared pages; privacy-friendly consent analytics; Privacy/Terms legal pages | `index.html` lacks `<meta name="robots" content="noindex, nofollow" />`; no `/privacy`, `/terms`, `/enquire` routes; no analytics wrapper | Add `noindex, nofollow` meta tag to `index.html` (zero UI change); document SEO/analytics/legal plan & placeholders |
| **Testing & QA** | Partial | `pytest` (real Postgres), Vitest, Playwright, CI/CD | `pytest` passes (24 tests on SQLite), `vitest` passes (6 tests), `oxlint` 0 errors / 64 warnings, `tsc -b && vite build` passes; NO Playwright, NO CI/CD workflow, NO Postgres integration test run | Add `test_security_audit.py` covering S1/S2 fixes; report exact verified test output honestly |

---

## 3. Baseline Test Evidence (Before Fixes)

- `npm run lint` (`oxlint`): **0 errors, 64 warnings** (167 files, 236 ms).
- `npm test` (`vitest run`): **2 test files passed, 6 tests passed**.
- `npm run build` (`tsc -b && vite build`): **Succeeded cleanly**.
- `pytest -q` (in-memory SQLite): **24 passed, 6 warnings**.
- **PostgreSQL live DB:** Local `codevstudio` DB migrated to `f9a1c3d20001` with 2 admin accounts (`mohamedaffan.ms@codevstudio.in`, `mirzakareembaig.f@codevstudio.in`).
- **Production (`crm.codevstudio.in`):** Previously reported `Failed to fetch` on `/login` — NOT VERIFIED live from this environment (check `VITE_API_BASE_URL` and `CORS_ORIGINS`).

---

## 4. Critical Security Notice

- Per the Master Prompt, a previously exposed Supabase database password was flagged as a security concern in the original `crm.pdf`. **Rotate the Supabase database password immediately** in the Supabase dashboard and update deployment secrets (`DATABASE_URL`, `MIGRATION_DATABASE_URL`). No credentials are reproduced in this document.
