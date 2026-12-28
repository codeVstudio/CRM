from typing import Any, Optional
from fastapi import HTTPException, status


def ok_response(data: Any = None, message: str = "ok") -> dict[str, Any]:
    return {"status": "ok", "message": message, "data": data}


def list_response(items: list[Any], total: Optional[int] = None) -> dict[str, Any]:
    return {"items": items, "total": len(items) if total is None else total}


def raise_not_found(entity: str, entity_id: Any = None) -> None:
    suffix = f" #{entity_id}" if entity_id is not None else ""
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"{entity}{suffix} not found.",
    )


def raise_forbidden(detail: str = "You do not have permission to perform this action.") -> None:
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=detail)
