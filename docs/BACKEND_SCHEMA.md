# 05 — Backend Database Schema

## Conventions & Existing State
- **File:** `backend/app/db/models.py` (41 SQLAlchemy models).
- **Migrations:** `backend/alembic/versions/` (9 revisions: `adbf8a1179ec` → `f9a1c3d20001`).
- **Primary Keys:** Existing models use `Integer` auto-increment PKs (preserved per Rule 2 & Prompt Section 5: *"Preserve existing key types where already established"*).
- **Timestamps:** `created_at` / `updated_at` UTC columns.

## Table Inventory vs Prompt Requirements
| Category | Implemented Tables in `models.py` | Prompt Gaps |
|---|---|---|
| **Users & Access** | `users`, `refresh_tokens`, `api_keys`, `audit_logs` | No separate `roles` / `role_permissions` tables (roles stored in `users.role` + `ROLE_MATRIX` dict) |
| **Sales & Acquisition** | `companies`, `contacts`, `leads`, `pipeline_stages`, `deals`, `activities`, `tasks`, `research_reports`, `opportunities`, `outreach_drafts`, `lead_scoring_rules` | Outbound acquisition tables preserved and linked to `leads` |
| **Delivery** | `project_briefs`, `proposals`, `projects`, `milestones`, `deliverables`, `time_entries` | `proposal_items` stored as JSON column `line_items` on `proposals`; no `project_members` table |
| **Finance** | `invoices`, `payments`, `retainers`, `expenses`, `contracts` | `invoice_items` stored as JSON column `line_items` on `invoices` |
| **Collaboration & Admin** | `messages`, `file_items`, `retention_records`, `calendar_events`, `automation_workflows`, `automation_runs`, `email_templates`, `email_sequences`, `notifications`, `notification_preferences`, `saved_reports`, `custom_field_definitions`, `saved_views`, `company_settings`, `system_settings` | No `tags`/`taggables` or DB-backed `rate_limits` table yet |

## Float Column Audit
- `invoices.tax_rate` (`Float`) — percentage rate; calculations in `finance_v2` converted to `Decimal` (`ROUND_HALF_UP`).
- `time_entries.hours` (`Float`) — duration hours (non-monetary).
- Monetary amounts (`subtotal`, `tax_amount`, `total_amount`, `amount`, `value`, `budget`) are stored as `Integer` (whole INR units) in existing tables.

## Migration Safety
- Never overwrite existing Alembic revisions or stamp past migrations.
- `backend/alembic/env.py` updated to prefer `MIGRATION_DATABASE_URL` when provided (for Supabase session pooler port 5432 vs runtime transaction pooler port 6543).
- Local PostgreSQL `codevstudio` database is at revision `f9a1c3d20001`.
