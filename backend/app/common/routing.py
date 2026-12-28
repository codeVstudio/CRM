import importlib
import pkgutil
from typing import Iterable
from fastapi import APIRouter


def discover_module_routers(api_router: APIRouter, skip_modules: Iterable[str] = ()) -> list[str]:
    """
    Auto-register opt-in modules inside `app/modules/<name>/router.py`.

    A new module only needs to define:
        AUTO_REGISTER = True
        MODULE_PREFIX = "/my-module"
        MODULE_TAGS = ["my-module"]
        router = APIRouter()

    No changes to `app/api/router.py` are required.
    """
    import app.modules as modules_pkg

    skipped = set(skip_modules)
    registered: list[str] = []

    for mod_info in pkgutil.iter_modules(modules_pkg.__path__):
        name = mod_info.name
        if name.startswith("_") or name in skipped:
            continue
        module_path = f"app.modules.{name}.router"
        try:
            mod = importlib.import_module(module_path)
        except ModuleNotFoundError:
            continue

        if getattr(mod, "AUTO_REGISTER", False) is not True:
            continue
        router = getattr(mod, "router", None)
        if not isinstance(router, APIRouter):
            continue

        prefix = getattr(mod, "MODULE_PREFIX", f"/{name.replace('_', '-')}")
        tags = getattr(mod, "MODULE_TAGS", [name.replace("_", "-")])
        api_router.include_router(router, prefix=prefix, tags=list(tags))
        registered.append(name)

    return registered
