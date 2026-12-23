# 09 — Implementation Plan

Phased execution sequence reconciled against actual repository state (`b012e37`):

## Phase 0 — Production Readiness
- Rotate exposed Supabase password (**manual action required**).
- Configure Render/Vercel environment variables (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS` including `https://crm.codevstudio.in`, `VITE_API_BASE_URL`).
- Verify `/health` against staging & production PostgreSQL.

## Phase 1 — Security (Active in this pass)
- Fix S1 client isolation leaks (`client_portal`, `client_thread`, `search`, `finance_v2`).
- Fix S1 auth defects (reset token expiry, hide `dev_reset_token` in prod, enforce `type == "access"` in `deps.py`, add `/auth/logout`, dynamic `settings.SECRET_KEY`, block elevated role on prod `/auth/register`).
- Add security headers (`HSTS`, `CSP`, `Referrer-Policy`), tighten CORS, escape CSV formulas, cap pagination at 100, add `noindex, nofollow`.
- Follow-up: HttpOnly refresh cookie, hashed refresh tokens + family revocation, DB-backed rate limits, Argon2id migration, TOTP 2FA.

## Phase 2 — Stabilisation
- Maintain backward compatibility for legacy V1 pages/routes; gradually retire unreferenced files in `src/pages/` only after confirming zero imports.
- Clear remaining 64 `oxlint` warnings in dedicated cleanup PRs.

## Phase 3 — R1 MVP
- Verified core modules: Auth, Users, Leads (idempotent convert + honeypot), Companies, Contacts, Deals (`lost` reason enforced), Activities, Tasks, Home/Pulse, Scoped Search, Audit Logs, Settings.

## Phase 4 — R2 Delivery & Money
- Hardened: Briefs & Proposals (192-bit share tokens, idempotent accept), Finance (`Decimal` GST math, FY sequential invoice numbers <=16 chars).
- Remaining: Supabase Storage signed URLs (25 MB allowlist), server-side invoice PDF endpoint, TOTP for Admin & Finance.

## Phase 5 — R3 Client & Growth
- Client Portal isolated strictly to `current_user.company_id`.
- Remaining: Live email provider (Resend/SES/SMTP) and Google Calendar OAuth integration.

## Phase 6 — R4 Intelligence
- Rule-based AI Assist, Automations, and Analytics live; add optional live LLM keys via env.
