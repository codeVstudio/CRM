# codeVstudio CRM — Gap Analysis

**Note:** `crm.pdf` was not present in the workspace. Gaps below are derived from the Master Engineering Prompt versus the audited codebase as of `b012e37`.

## Critical (S1 — Release Blockers)

1. **Client Portal Cross-Tenant Leak (`backend/app/modules/client_portal/router.py`)**
   - Falls back to `db.query(Company).first()` if `company_id` is unset. **Fix:** Remove fallback; enforce `current_user.company_id` for all non-admins.
2. **Client Thread Cross-Tenant Leak (`backend/app/modules/client_thread/router.py`)**
   - Any authenticated user can query any `company_id`. **Fix:** Enforce company scoping for clients and role check for staff.
3. **Global Search Cross-Tenant & Field Leak (`backend/app/modules/search/router.py`)**
   - Clients and developers see all leads, deals (with values), companies, and invoices. **Fix:** Scope results by role and `company_id`.
4. **Finance Authorization & Client Isolation (`backend/app/modules/finance_v2/router.py`)**
   - Mutations lacked `require_module_write("finance")`; reads exposed all companies' financial records to any authenticated user. **Fix:** Enforce finance/admin write access and client/role read scoping.
5. **Auth Token & Password Reset Defects (`backend/app/api/endpoints/auth.py`, `backend/app/api/deps.py`)**
   - `forgot-password` returned `dev_reset_token` unconditionally (including in production).
   - `reset-password` did not verify `reset_token_expires`.
   - `deps.py` accepted `refresh` tokens as Bearer access tokens and used a static `security.SECRET_KEY` copy.
   - No `/auth/logout` endpoint.
   - Open `/auth/register` accepted arbitrary `role` values.
   - **Fix:** Patch all items above while preserving existing test contracts where safe.
6. **Exposed Supabase Credential Remediation (Operational)**
   - Manual rotation required in Supabase Dashboard + Render/Vercel env vars (cannot be automated here).

## High (S2 — Core Workflow & Security Hardening)

1. **Proposal Acceptance Duplicate Project (`backend/app/modules/briefs_proposals/router.py`)** — Repeated calls to `/proposals-v2/{id}/accept` created duplicate projects. **Fix:** Reject/return existing project if already accepted (409 `INVALID_STATE`).
2. **Lead Conversion Idempotency (`backend/app/modules/leads/router.py`)** — Repeated conversion created duplicate deals. **Fix:** Return existing converted IDs / prevent duplicate creation.
3. **Deal Lost Reason Enforcement (`backend/app/modules/deals/router.py`)** — Moving deal to `lost` did not require `win_loss_reason`. **Fix:** Return 400 if missing.
4. **Invoice Numbering & Float Math (`backend/app/modules/finance_v2/router.py`)** — Used `float` arithmetic and `count()+101`. **Fix:** Use `Decimal` (`ROUND_HALF_UP`) and collision-safe FY numbering (`INV-YY-NNNN`).
5. **Missing Security Headers & Broad CORS Regex (`backend/app/main.py`)** — Missing HSTS, CSP, `Referrer-Policy`; `allow_origin_regex` allowed any `*.vercel.app` origin with credentials. **Fix:** Add headers and remove overly permissive wildcard regex.
6. **CSV Formula Injection (`backend/app/shared/csv_utils.py`)** — Unescaped `=`, `+`, `-`, `@` values. **Fix:** Prefix dangerous cells with `'`.
7. **Share Token Entropy (`backend/app/modules/briefs_proposals/router.py`)** — Used 12 bytes (96-bit). **Fix:** Upgrade to 24 bytes (192-bit).
8. **Pagination Cap (`backend/app/shared/pagination.py`)** — Allowed up to 200. **Fix:** Cap at 100.
9. **Production Deployment Config (`render.yaml`, `backend/app/core/config.py`, `backend/alembic/env.py`)** — Missing `https://crm.codevstudio.in` in `CORS_ORIGINS` and `MIGRATION_DATABASE_URL` support.

## Medium / Deferred (Documented, Non-Destructive)

- **Driver migration (`psycopg2` → `psycopg 3` w/ `prepare_threshold=None`)**: Deferred to avoid breaking deployed Render/local environments without staging verification.
- **UUID migration on existing integer PK tables**: Existing integer PKs preserved per Rule 2 & Section 5 ("Preserve existing key types where already established").
- **HttpOnly Refresh Cookie + in-memory access token**: Deferred as frontend-wide auth contract change; requires synchronized staging verification and cookie-domain config across Vercel/Render.
- **Argon2id migration & TOTP 2FA**: Bcrypt remains active; `two_factor_enabled` column exists as placeholder; TOTP enrollment deferred to R2 security follow-up.
- **Supabase Storage Private Bucket Signed URLs**: Currently uses `file_items` metadata table; requires live Supabase project credentials.
- **Playwright E2E Suite & GitHub Actions CI/CD**: Not yet installed/configured.
- **Public Legal Pages (`/privacy`, `/terms`, `/enquire`)**: Deferred pending approved legal copy placeholders and to obey `DONT CHNAGE THE CURRENT UI AND UX`.
- **Duplicate V1/V2 Frontend Pages on Disk**: Legacy files in `src/pages/` kept intact per Rule 2 (only referenced routes remain active in `src/App.tsx`).
