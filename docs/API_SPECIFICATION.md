# 06 — API Specification & Contracts

**Base Path:** `/api/v1` (plus root `/health`).  
**Authentication:** Bearer JWT access token (`type == "access"` strictly enforced in `deps.py`).  
**Standard Pagination:** `backend/app/shared/pagination.py` returns `{ items, total, page, page_size }` with `page_size` capped at `100`.

## Active Router Groups (`backend/app/api/router.py`)
| Prefix | Module | Notes |
|---|---|---|
| `/health`, `/api/v1/health` | `endpoints/health.py` | DB `SELECT 1` connectivity check (sanitized error detail in production) |
| `/api/v1/auth` | `endpoints/auth.py` | `/login`, `/register`, `/refresh`, `/logout`, `/forgot-password`, `/reset-password`, `/2fa/toggle`, `/me` |
| `/api/v1/users` | `endpoints/users.py` | Admin user management |
| `/api/v1/admin` | `modules/admin/router.py` | `/permissions`, `/users/{id}/role`, `/audit-logs`, `/api-keys`, `/export`, `/backup` |
| `/api/v1/settings-v2` | `modules/settings/router.py` | Dynamic pipeline stages, scoring rules, settings |
| `/api/v1/search` | `modules/search/router.py` | Role- and company-scoped global search |
| `/api/v1/leads-v2` | `modules/leads/router.py` | CRUD, `/public-capture` (w/ honeypot), `/duplicates`, `/merge`, `/{id}/convert` (idempotent) |
| `/api/v1/crm` | `modules/contacts_companies/router.py` | Companies, Contacts, CSV import/export (formula-injection escaped) |
| `/api/v1/deals` | `modules/deals/router.py` | CRUD, `/{id}/stage` (`lost` requires `win_loss_reason`), `/forecast` |
| `/api/v1/activities`, `/api/v1/tasks-v2` | `modules/activities_tasks/router.py` | Activities & tasks |
| `/api/v1/client-thread/{company_id}` | `modules/client_thread/router.py` | Chronological relationship timeline (company-isolated) |
| `/api/v1/briefs-v2`, `/api/v1/proposals-v2` | `modules/briefs_proposals/router.py` | Briefs, Proposals, versioned public links (192-bit tokens), idempotent acceptance |
| `/api/v1/projects-v2` | `modules/projects_v2/router.py` | Projects, milestones, time tracking |
| `/api/v1/finance-v2` | `modules/finance_v2/router.py` | Summary, invoices (`Decimal` totals, FY sequential number <=16 chars), payments, retainers, expenses (role/company scoped) |
| `/api/v1/retention` | `modules/retention/router.py` | Retention & NPS |
| `/api/v1/client-portal` | `modules/client_portal/router.py` | Client overview (strictly scoped to `current_user.company_id` for non-admins) |
| `/api/v1/acquisition` | `endpoints/phase12.py` | Legacy outbound acquisition (discovery, research, opportunities, outreach) |
| `/api/v1/calendar`, `/automations`, `/emails`, `/notifications`, `/team-v2`, `/analytics-v2` | `modules/collaboration/router.py` | Collaboration & automation |
| `/api/v1/ai` | `modules/ai_assist/router.py` | Rule-based + optional LLM assistant |

## Legacy V1 Routers (Preserved for Compatibility)
`/companies`, `/briefs`, `/projects`, `/dashboard`, and `phase8`–`phase11` endpoints remain mounted for backwards compatibility with existing detail pages (`ProjectDetails`, `Messages`, `Files`, `CompanyProfile`, `LeadDetails`).
