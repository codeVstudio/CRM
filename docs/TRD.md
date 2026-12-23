# 02 — Technical Requirements Document (TRD)

## Actual Stack vs Target Stack
| Layer | Current Codebase | Target (Prompt) | Deviation Reason |
|---|---|---|---|
| **Frontend** | React 19.2, TypeScript ~6.0 (strict), Vite 8.3, Tailwind CSS v4.3, React Router 7.18, Zustand 5.0, `lucide-react` | Same | Aligned |
| **Backend** | FastAPI >=0.110, Pydantic >=2.7, SQLAlchemy >=2.0 (sync), Alembic >=1.13 | Same | Aligned |
| **DB Driver** | `psycopg2-binary>=2.9.9` | `psycopg 3` (`prepare_threshold=None`) | Kept `psycopg2-binary` to avoid breaking existing Render/local deployments without staging verification |
| **Database** | PostgreSQL (local PG 18 verified; SQLite for local tests/quickstart) | Supabase PostgreSQL | Compatible; SSL enforced automatically for non-local Postgres URIs |
| **Pooling** | `NullPool` when `VERCEL` env is set; `pool_pre_ping=True` | `NullPool` w/ transaction pooler (6543) + session pooler (5432) for migrations | `MIGRATION_DATABASE_URL` added to `config.py` and `alembic/env.py` |
| **Storage** | Metadata table `file_items` | Supabase Storage private buckets + signed URLs | Pending live Supabase project credentials |
| **Hosting** | `vercel.json` (Vercel Services) + `render.yaml` (Render API) | Vercel / Render | Both configured; `crm.codevstudio.in` added to `render.yaml` |
| **Testing** | `pytest` (24 tests on SQLite), Vitest 5 (6 tests), `oxlint` | `pytest` (Postgres) + Vitest + Playwright | Playwright E2E and Postgres CI integration tests pending |

## Non-Functional Targets
- Warm API p95 < 500 ms (**NOT VERIFIED** in production).
- LCP < 2.5 s (**NOT VERIFIED** in production).
- Capacity: 25 internal users, 100 clients, 50,000 records.
- Availability target: 99.5% monthly; daily encrypted backups (RPO <=24h, RTO <=4h).
- Default currency: `INR`; display timezone: `Asia/Kolkata`; stored timestamps: UTC (`timezone=True` / UTC ISO strings).
- Accessibility: WCAG 2.2 AA (**NOT VERIFIED** via automated axe audit).
