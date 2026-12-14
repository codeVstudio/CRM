from fastapi import APIRouter
from app.api.endpoints import health, auth, users, companies, briefs, projects, phase8, phase9, phase10, phase11, phase12, dashboard

api_router = APIRouter()
api_router.include_router(health.router, prefix="/sys", tags=["system"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(companies.router, prefix="/companies", tags=["companies"])
api_router.include_router(briefs.router, prefix="/briefs", tags=["briefs"])
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(phase8.router, tags=["phase8"])
api_router.include_router(phase9.router, tags=["phase9"])
api_router.include_router(phase10.router, tags=["phase10"])
api_router.include_router(phase11.router, tags=["phase11"])
api_router.include_router(phase12.router, prefix="/acquisition", tags=["phase12"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
