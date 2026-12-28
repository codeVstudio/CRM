# codeVstudio CRM — Common Core & Plug-in Module Architecture

The repository is split into two clean top-level apps: **`frontend/`** and **`backend/`**. Each side has a **stable common core** (`frontend/src/common/` and `backend/app/common/`) so new feature modules can be added **without editing shared core files**.

## Folder Layout

```text
CRM/
  package.json              # Workspace root (runs dev/build/lint/test for frontend & backend)
  scripts/dev.mjs           # Starts backend (:8000) + frontend (:5173) together via `npm run dev`
  vercel.json               # Deploys frontend/ (Vite SPA) + backend/ (FastAPI)

  frontend/
    index.html
    package.json
    public/
    vite.config.ts
    vitest.config.ts
    tsconfig*.json
    src/
      common/               # STABLE COMMON LAYER — import from "@/common"
        api/                # api, createModuleApi('/my-module'), ApiError
        notifications/      # notify.success/error/info/warning, refreshNotifications
        routing/            # defineModule() + auto-discovery glob for features/*/module.ts
        index.ts            # Single barrel export
      components/           # Shared UI, layout, data tables, charts, forms, feedback
      features/<module>/    # Isolated feature modules (pages, components, api, module.ts)
      app/                  # Module registry (auto-merges discovered feature modules)
      store/ styles/ lib/ types/

  backend/
    main.py                 # Vercel & ASGI entrypoint
    app/
      common/               # STABLE COMMON LAYER — import from "app.common"
        api.py              # ok_response, list_response, raise_not_found, raise_forbidden
        notifications.py    # send_notification, notify_users, notify_role
        routing.py          # discover_module_routers() for AUTO_REGISTER modules
        __init__.py         # Single barrel export (also re-exports RBAC, audit, CSV)
      core/ db/ shared/ api/
      modules/<module>/     # Isolated backend modules (router.py, service.py, etc.)
```

## How to Add a New Module (Zero Edits to Common Files)

### 1. Backend (`backend/app/modules/<name>/router.py`)
```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.common import ok_response, send_notification, require_permission

AUTO_REGISTER = True
MODULE_PREFIX = "/assets"
MODULE_TAGS = ["assets"]

router = APIRouter()

@router.get("")
def list_assets(db: Session = Depends(get_db), user=Depends(require_permission("assets.view"))):
    return ok_response([])
```
`backend/app/api/router.py` automatically discovers and mounts every module that sets `AUTO_REGISTER = True`.

### 2. Frontend (`frontend/src/features/<name>/`)
Create:
- `api.ts`: `export const assetsApi = createModuleApi('/assets');`
- `pages/AssetsPage.tsx`: uses `assetsApi` and `notify.success(...)` from `@/common`.
- `module.ts`:
```ts
import { Package } from 'lucide-react';
import { defineModule } from '@/common/routing';
import { AssetsPage } from './pages/AssetsPage';

export default defineModule({
  id: 'assets',
  label: 'Assets',
  path: '/assets',
  group: 'WORKSPACE',
  icon: Package,
  routes: [{ path: '/assets', element: AssetsPage }],
});
```
Both `App.tsx` (routing + `<ModuleGuard>`) and `moduleRegistry.ts` (sidebar + command palette) auto-discover `features/*/module.ts`.

## Commands (from repo root)
- `npm run dev` — start backend (`:8000`) and frontend (`:5173`) together
- `npm run build` — TypeScript check + production Vite build (`frontend/dist`)
- `npm run lint` — `oxlint` across `frontend/`
- `npm run test` — `vitest run` across `frontend/`
