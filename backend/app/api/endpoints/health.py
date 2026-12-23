from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.db.database import get_db
from app.core.config import settings

router = APIRouter()


@router.get("/health")
def check_health(response: Response, db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        return {"status": "ok", "database": "connected"}
    except Exception as e:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        payload = {"status": "error", "database": "disconnected"}
        if not settings.is_production:
            payload["detail"] = str(e)
        return payload


@router.get("/db-health")
def check_db_health(response: Response, db: Session = Depends(get_db)):
    return check_health(response=response, db=db)
