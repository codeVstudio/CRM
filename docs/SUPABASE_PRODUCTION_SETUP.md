# codeVstudio CRM — Supabase PostgreSQL Production Setup

**Date:** 2026-12-22  
**Status:** Local code & config **completed**; Supabase live connectivity test **pending password rotation & secure env var**; production migrations & deployment **NOT executed** (waiting for explicit approval).

> [!CAUTION]
> **Rotate the Supabase database password first** in Supabase Dashboard → Project Settings → Database, because a password was previously pasted in chat. Never hardcode, print, log, or commit any credential.

---

## 1. Existing Database Architecture
- **ORM:** SQLAlchemy `2.1.10` (synchronous), 41 models in `backend/app/db/models.py`.
- **Migrations:** Alembic `1.20.1`, 9 linear revisions (`adbf8a1179ec` → `f9a1c3d20001`). All `drop_table` / `drop_column` calls are in `downgrade()` only.
- **Drivers:** `psycopg2-binary>=2.9.9` (preserved for local PostgreSQL) + `psycopg[binary]>=3.2.0` (added for production Supabase Transaction Pooler).
- **Startup behavior:** `Base.metadata.create_all` is **not** executed at FastAPI startup; migrations are run explicitly via Alembic.

## 2. Files Inspected
- `backend/requirements.txt`
- `backend/app/core/config.py`
- `backend/app/db/database.py`
- `backend/alembic/env.py`
- `backend/alembic.ini`
- `backend/app/api/endpoints/health.py`
- `backend/main.py`
- `vercel.json`
- `backend/.env` (keys inspected safely without printing secrets — **not modified**)
- `backend/.env.example`

## 3. Files Modified / Created
| File | Purpose |
|---|---|
| `backend/requirements.txt` | Added `psycopg[binary]>=3.2.0` alongside `psycopg2-binary>=2.9.9` |
| `backend/app/core/config.py` | Added `_normalize_pg_uri`, `MIGRATION_DATABASE_URI`, `SUPABASE_SECRET_KEY` (alias companion to `SUPABASE_SERVICE_ROLE_KEY`), preserving `psycopg2` for local Postgres and defaulting non-local/production URIs to `postgresql+psycopg://` with `sslmode=require` |
| `backend/app/db/database.py` | Configured `poolclass=NullPool` and `connect_args={"prepare_threshold": None}` for `psycopg` v3 on Transaction Pooler / production while preserving local PostgreSQL & SQLite behavior |
| `backend/alembic/env.py` | Uses `settings.MIGRATION_DATABASE_URI` with `pool.NullPool` (and `prepare_threshold=None` only if run against port `6543`) |
| `backend/.env.example` | Separated `LOCAL DEVELOPMENT` and `PRODUCTION — SUPABASE POSTGRESQL` templates with zero real secrets |
| `docs/SUPABASE_PRODUCTION_SETUP.md` | This setup & readiness guide |

## 4. Local PostgreSQL Configuration (Preserved)
Your existing `backend/.env` was **not modified** and continues using local PostgreSQL (`ENVIRONMENT=local`, `DATABASE_URL=postgresql+psycopg2://...localhost:5432/codevstudio`).

Local verification commands:
```powershell
cd backend
.\.venv\Scripts\python.exe -c "from sqlalchemy import text; from app.db.database import engine; c = engine.connect(); print(c.execute(text('SELECT 1')).scalar()); c.close()"
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic history
.\.venv\Scripts\python.exe -m pytest -q
```

## 5. Production Supabase Configuration
- **Host (Transaction Pooler):** `aws-0-eu-central-1.pooler.supabase.com`
- **Runtime Port:** `6543`
- **Database:** `postgres`
- **Username:** `postgres.jtfrhxenwbywwqxogblf`
- **SSL:** Required (`sslmode=require`)
- **Runtime `DATABASE_URL` format (set in Vercel / Render env vars only):**
  ```
  postgresql+psycopg://postgres.jtfrhxenwbywwqxogblf:<ROTATED_PASSWORD>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=require
  ```

## 6. Transaction Pooler Configuration
In `backend/app/db/database.py`:
- Detects production / Vercel / Transaction Pooler (`:6543`).
- Sets `poolclass=NullPool` (avoids exhausting pooled connections in serverless functions).
- Sets `connect_args={"prepare_threshold": None}` when using `postgresql+psycopg://` (disables server-side prepared statements required by PgBouncer transaction pooling).
- Keeps `pool_pre_ping=True` and closes every session cleanly inside `get_db()`'s `finally` block.

## 7. Migration Connection Configuration
- Alembic reads `MIGRATION_DATABASE_URL` via `settings.MIGRATION_DATABASE_URI` (independent of runtime `DATABASE_URL`).
- For Supabase, set `MIGRATION_DATABASE_URL` to the **Session Pooler** URI (port **`5432`**) or direct connection URI from Supabase Dashboard → **Connect**:
  ```
  postgresql+psycopg://postgres.jtfrhxenwbywwqxogblf:<ROTATED_PASSWORD>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require
  ```
- Migrations are **never** run automatically at app startup.

## 8. Environment Variable Requirements
**Backend (Vercel / Render — NEVER prefix with `VITE_`):**
- `ENVIRONMENT=production`
- `DATABASE_URL` (Transaction Pooler, port `6543`, `postgresql+psycopg://`, `?sslmode=require`)
- `MIGRATION_DATABASE_URL` (Session Pooler, port `5432`, `postgresql+psycopg://`, `?sslmode=require`)
- `SECRET_KEY` (strong random 32+ character string)
- `CORS_ORIGINS=https://crm.codevstudio.in,https://crm-peach-phi.vercel.app`
- `SUPABASE_URL=https://jtfrhxenwbywwqxogblf.supabase.co`
- `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`, backend-only if Storage is enabled)

**Frontend (Vercel):**
- `VITE_API_BASE_URL=https://<your-backend-url>/api/v1` (or `/api/v1` for unified Vercel Services)

## 9. Security Considerations
- Rotate the exposed database password before running production tests or migrations.
- Never commit `backend/.env` or print connection strings.
- SSL (`sslmode=require`) is enforced automatically on all non-local Postgres URIs.
- `/health` runs `SELECT 1` and hides raw exception strings when `ENVIRONMENT=production`.
- Since this CRM accesses Postgres directly from FastAPI, ensure RLS is enabled on public tables (or disable Supabase Data API) so the publishable key cannot read CRM data.

## 10. Read-Only Supabase Connectivity Test (After Rotating Password)
Run in PowerShell using a temporary in-memory env var (never written to disk):
```powershell
cd backend
$env:TEST_SUPABASE_URL = "postgresql+psycopg://postgres.jtfrhxenwbywwqxogblf:<ROTATED_PASSWORD>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?sslmode=require"
.\.venv\Scripts\python.exe -c "import os; from sqlalchemy import create_engine, text; from sqlalchemy.pool import NullPool; e = create_engine(os.environ['TEST_SUPABASE_URL'], poolclass=NullPool, connect_args={'prepare_threshold': None}); c = e.connect(); print('Supabase SELECT 1:', c.execute(text('SELECT 1')).scalar()); c.close(); e.dispose()"
Remove-Item Env:TEST_SUPABASE_URL
```

## 11. Exact Production Migration Commands (Run ONLY After Approval & Backup)
```powershell
cd backend
$env:MIGRATION_DATABASE_URL = "postgresql+psycopg://postgres.jtfrhxenwbywwqxogblf:<ROTATED_PASSWORD>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require"
.\.venv\Scripts\python.exe -m alembic current
.\.venv\Scripts\python.exe -m alembic upgrade head
Remove-Item Env:MIGRATION_DATABASE_URL
```

## 12. Vercel Deployment Readiness & Status Breakdown
- **Completed:** Dual `psycopg2`/`psycopg3` driver config, `NullPool` + `prepare_threshold=None` for Transaction Pooler, separate `MIGRATION_DATABASE_URI` for Alembic, `backend/.env.example` separated, local Postgres preserved, `backend/main.py` + `vercel.json` verified.
- **Partially completed:** `vercel.json` already routes `/health` and `/api/(.*)` to `backend` (`main:app`), awaiting production env vars.
- **Requires credentials / manual action:** Rotate Supabase password; verify `SELECT 1` against Supabase; set env vars in Vercel (and Render if used).
- **Requires manual approval:** Applying `alembic upgrade head` against Supabase; deploying to production.
- **Not completed:** Live production deployment and live `/health` smoke test (`NOT VERIFIED`).
