# 08 — Coding Standards & AI Rules

Consistent rules are mirrored in root `CLAUDE.md`, `AGENTS.md`, and `.cursorrules`.

## Architecture
- **Frontend:** `src/app/`, `src/components/`, `src/features/<module>/`, `src/hooks/`, `src/lib/`, `src/store/`, `src/types/`, `src/styles/`.
- **Backend:** `backend/app/core/`, `backend/app/db/`, `backend/app/shared/`, `backend/app/modules/<module>/`, `backend/alembic/`.
- **Docs:** `docs/`.

## Naming Conventions
- React components: `PascalCase`
- Hooks: `use` prefix
- TypeScript variables/functions: `camelCase`
- Python modules/functions: `snake_case`
- Python classes: `PascalCase`
- DB tables: plural `snake_case`
- Git branches: `feat/` and `fix/`
- Commits: Conventional Commits

## Mandatory Engineering Rules
1. Always inspect existing module code before editing.
2. Preserve working functionality and UI/UX; prefer minimal, targeted changes.
3. Provide a concise plan before modifying more than 3 files.
4. No `any` in TypeScript.
5. No mock data in production components.
6. Money calculations must use `Decimal`, never `float`.
7. Every schema change requires a new Alembic migration; never stamp past migrations.
8. Never commit secrets or `.env` files.
9. Verify claims with actual test/build output; mark unverified items as `NOT VERIFIED`.
