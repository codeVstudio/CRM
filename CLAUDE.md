# CLAUDE.md — codeVstudio CRM Engineering Rules

1. **Read before modifying:** Always inspect the target module, its imports, callers, schemas, and tests before editing.
2. **Preserve existing UI/UX & behavior:** Never redesign existing working UI/UX, overwrite critical services, or break API response shapes without explicit user approval.
3. **Plan >3 files:** If a change touches more than three files, write a short plan before modifying them.
4. **One task at a time:** Make minimal, targeted, incremental changes.
5. **Coding standards:**
   - Frontend: React 19, TypeScript strict (`no any`), Tailwind CSS v4, Zustand, `PascalCase` components, `use*` hooks, `camelCase` vars.
   - Backend: FastAPI, SQLAlchemy sync, Alembic, Pydantic, `snake_case` files/functions, `Decimal` for all money calculations (never `float`).
   - Database: Every schema change requires a new Alembic migration; never overwrite migration history or use `alembic stamp` to skip migrations.
6. **Security:** Never commit secrets, never expose backend keys via `VITE_*`, always enforce RBAC + client `company_id` isolation server-side, escape CSV formula cells.
7. **Verification:** Run relevant tests/lint/build and report exact results; mark anything unverified as `NOT VERIFIED`.
