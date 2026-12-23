# 07 — Authentication & Security Plan

## Implemented Controls (After Phase 1 Hardening)
- **Access Token Type Enforcement:** `deps.get_current_user` reads `settings.SECRET_KEY` dynamically and rejects any JWT whose `type != "access"` (prevents refresh tokens from being replayed as access tokens).
- **Password Reset Hardening:** `/auth/reset-password` now strictly validates `user.reset_token_expires` (rejecting expired tokens). `/auth/forgot-password` no longer leaks `dev_reset_token` when `settings.is_production` is true.
- **Logout Endpoint:** `POST /api/v1/auth/logout` revokes the supplied refresh token in the database.
- **Open Registration Protection:** In production, `POST /api/v1/auth/register` refuses elevated staff roles (forces `role="client"` and `is_admin=False`).
- **Role-Based Access Control (`backend/app/shared/rbac.py`):** 6 roles (`admin`, `sales`, `pm`, `developer`, `finance`, `client`) with field-level masking (`filter_fields_for_role`).
- **Client Data Isolation (S1 Fixes):**
  - `client_portal/router.py`: removed `Company.first()` fallback; non-admins without a `company_id` receive empty/403 instead of another tenant's data.
  - `client_thread/router.py`: clients may only read their own `company_id`.
  - `search/router.py`: clients restricted to their own company's projects/invoices/proposals; leads/deals hidden from clients; deal `value` hidden from developers.
  - `finance_v2/router.py`: write endpoints guarded by `require_roles(["finance"])`; read endpoints scoped to `company_id` for clients and denied for unauthorized roles (e.g., developers).
- **Security Headers (`backend/app/main.py`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Content-Security-Policy`, and `Strict-Transport-Security` (in production).
- **CORS Tightening:** Removed wildcard `*.vercel.app` regex with `allow_credentials=True`; uses explicit `CORS_ORIGINS` list.
- **CSV Formula Injection Protection (`csv_utils.py`):** Cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are prefixed with `'`.
- **Share Token Entropy:** New brief and proposal share tokens use `secrets.token_urlsafe(24)` (192 bits).
- **SEO Protection:** `index.html` includes `<meta name="robots" content="noindex, nofollow" />`.

## Remaining Security Roadmap (Requires Operational / Staging Rollout)
1. **URGENT:** Rotate the previously exposed Supabase database password in the Supabase Dashboard and update production env vars.
2. Migrate refresh tokens from `localStorage` to `HttpOnly; Secure; SameSite=Lax; Path=/api/v1/auth` cookies + in-memory access tokens.
3. Hash stored refresh tokens (SHA-256) and implement token-family revocation on reuse.
4. Add DB-backed `rate_limits` table enforcing per-IP/per-user thresholds (5/15m login, 3/h forgot-password, 5/h public lead capture, 30/15m share links, 300/m API, 10/h exports).
5. Enforce 12-char password minimum + common-password check + controlled Argon2id migration + TOTP 2FA for Admin/Finance.
6. Verify Supabase Data API / RLS configuration once live Supabase project is inspected.
