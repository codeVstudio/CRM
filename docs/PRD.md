# 01 — Product Requirements Document (PRD)

**Source Reference:** Master Engineering Prompt (`crm.pdf` not present in workspace — reconciled against prompt & codebase).

## Business Objective
Unified agency CRM and delivery platform for **codeVstudio** managing the full client lifecycle:
`Lead → Brief → Proposal → Project → Invoice → Retention`

Every client has a unified **Client Thread** (`/clients/:id/thread`) presenting chronological activities, briefs, proposals, milestones, invoices, payments, messages, and files.

## User Roles
| Role | Primary Scope |
|---|---|
| `admin` | Full workspace, RBAC, audit logs, API keys, settings |
| `sales` | Leads, companies, contacts, pipeline, briefs, proposals, emails |
| `pm` | Projects, briefs, client thread, tasks, team capacity, retention |
| `developer` | Projects, tasks, timesheets, files, messages (financial totals masked) |
| `finance` | Invoices, retainers, expenses, contracts, analytics |
| `client` | Dedicated Client Portal (`/portal`) scoped strictly to own `company_id` |

> **Current Seeded Accounts (clean workspace):** Only two admin accounts are seeded by `backend/app/seed/__main__.py` (`mohamedaffan.ms@codevstudio.in`, `mirzakareembaig.f@codevstudio.in`). Other roles exist in `ROLE_MATRIX` (`backend/app/shared/rbac.py`) and can be provisioned by an Admin.

## Success Targets
- >=95% of new leads contacted within 24 hours.
- 100% of open deals have a next task.
- Brief-to-proposal delivery under 3 days.
- 100% of invoices have tracked statuses.

## User Stories & Codebase Status
| ID | Requirement | Status | Implementation |
|---|---|---|---|
| **US-01** | Public enquiry creates lead w/ source & UTM; spam rejected | Partial → Hardened | `POST /api/v1/leads-v2/public-capture` + `/public/lead-form` (adding honeypot spam field) |
| **US-02** | Lead conversion creates company, contact & deal atomically | Partial → Hardened | `POST /api/v1/leads-v2/{id}/convert` (making idempotent) |
| **US-03** | Deal stage changes save; lost deals require reason | Partial → Hardened | `PATCH /api/v1/deals/{id}/stage` (enforcing `win_loss_reason` on `lost`) |
| **US-04** | Proposal acceptance locks version & creates exactly one project | Partial → Hardened | `POST /api/v1/proposals-v2/{id}/accept` (guarding against duplicate project creation) |
| **US-05** | Unique sequential invoice numbering; server-side totals & tax | Partial → Hardened | `POST /api/v1/finance-v2/invoices` (switching to `Decimal` & FY numbering `INV-YY-NNNN`) |
| **US-06** | Clients access only own company records | Broken → Hardened | `client_portal/router.py`, `client_thread/router.py`, `search/router.py`, `finance_v2/router.py` |
| **US-07** | Client Thread displays activities, proposals, milestones & invoices chronologically | Implemented | `GET /api/v1/client-thread/{company_id}` (scoped by role/company) |
