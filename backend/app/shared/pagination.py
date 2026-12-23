from typing import Any, List
from pydantic import BaseModel


class PageParams(BaseModel):
    page: int = 1
    page_size: int = 25


def paginate_list(items: List[Any], page: int = 1, page_size: int = 25) -> dict[str, Any]:
    safe_page = max(1, page)
    safe_size = max(1, min(100, page_size))
    total = len(items)
    start = (safe_page - 1) * safe_size
    end = start + safe_size
    return {
        "items": items[start:end],
        "total": total,
        "page": safe_page,
        "page_size": safe_size,
    }
