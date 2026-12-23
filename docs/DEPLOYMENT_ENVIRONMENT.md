# 11 — Deployment & Environment Configuration

## Environments
| Environment | Frontend | Backend | Database |
|---|---|---|---|
| **Local** | Vite (`http://localhost:5173`) | Uvicorn (`http://127.0.0.1:8000`) | Local PostgreSQL 18 (`codevstudio`) or SQLite |
| **Preview** | Vercel Preview | Staging API | Separate staging Postgres/Supabase (**never** production) |
| **Production** | Vercel (`https://crm.codevstudio.in`) | Render (`render.yaml`) or Vercel Services (`vercel.json`) | Production PostgreSQL / Supabase (SSL required) |

## Resolving Production `Failed to fetch` on `https://crm.codevstudio.in`
1. Ensure backend is live and `/health` returns `200 {"status": "ok", "database": "connected"}`.
2. In **Render** (or backend host), set `CORS_ORIGINS=https://crm.codevstudio.in,https://crm-peach-phi.vercel.app`.
3. In **Vercel** (frontend project), set `VITE_API_BASE_URL=https://<your-backend-domain>/api/v1` and redeploy.
4. Run `alembic upgrade head` using `MIGRATION_DATABASE_URL` (session pooler port 5432 if on Supabase) and `python -m app.seed` once.

## Required Environment Variables (See `.env.example` & `backend/.env.example`)
**Backend:** `ENVIRONMENT`, `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS`, `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORAGE_BUCKET`, `EMAIL_API_KEY`, `EMAIL_FROM`, `AI_API_KEY`.  
**Frontend:** `VITE_API_BASE_URL`, `VITE_SHOW_DEMO_LOGINS`.

> Never expose backend secrets via `VITE_*` variables.

## CI/CD & Rollback
- GitHub Actions workflow: **NOT CONFIGURED** yet.
- Recommended production sequence: **Backup → backward-compatible `alembic upgrade head` → Deploy → Smoke tests (`/health`, login, core flow)**.
- Keep migrations backward-compatible for at least one release so app rollback does not break the DB schema.
