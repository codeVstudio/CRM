# 10 — Testing & QA Checklist

## Automated Suites
- **Backend (`pytest`):** `backend/tests/` — 12 existing test files (24 tests passing on in-memory SQLite) + new `test_security_audit.py` covering S1/S2 security and business-rule fixes.
  - Real PostgreSQL integration test run: **NOT VERIFIED** in CI yet (local PG 18 DB migrated and seeded).
- **Frontend (`vitest run`):** 2 test files (`permissions.test.ts`, `ui.test.tsx`), 6 tests passing.
- **Lint (`npm run lint` / `oxlint`):** 0 errors, 64 warnings.
- **Typecheck & Build (`npm run build` / `tsc -b && vite build`):** Passes cleanly.
- **End-to-End (Playwright):** **NOT INSTALLED / NOT VERIFIED**.

## Mandatory Security Test Checklist
- [x] Client A cannot read Client B records via `/client-portal/overview`, `/client-thread/{id}`, `/finance-v2/*`, or `/search`.
- [x] Disallowed roles receive `403 Forbidden` on finance/lead/deal/proposal write actions.
- [x] Refresh token cannot be used as a Bearer access token (`401`).
- [x] Expired password reset token is rejected (`400`).
- [x] CSV export prefixes formula-injection characters (`=`, `+`, `-`, `@`).
- [x] Repeated proposal acceptance does not create duplicate projects (`409`).
- [x] Moving a deal to `lost` without `win_loss_reason` is rejected (`400`).
- [ ] Reused refresh token family revocation (scheduled with hashed refresh token migration).
- [ ] Rate limit `429` tests with DB-backed counters (scheduled with `rate_limits` table).
- [ ] Supabase publishable key RLS verification (requires live Supabase project).

## Bug Severity Policy
- **S1:** Security leak, data loss, or nobody can log in (blocks release).
- **S2:** Core workflow broken (blocks release).
- **S3:** Workaround exists.
- **S4:** Cosmetic issue.
