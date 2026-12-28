from fastapi import APIRouter
from app.api.endpoints import health, auth, users, companies, briefs, projects, phase8, phase9, phase10, phase11, phase12, dashboard
from app.modules.admin.router import router as admin_router
from app.modules.admin.rbac_router import router as rbac_router
from app.modules.settings.router import router as settings_router
from app.modules.search.router import router as search_router
from app.modules.ai_assist.router import router as ai_router
from app.modules.home.router import router as home_router
from app.modules.leads.router import router as leads_router
from app.modules.contacts_companies.router import router as crm_router
from app.modules.deals.router import router as deals_router
from app.modules.activities_tasks.router import router as activities_tasks_router
from app.modules.client_thread.router import router as client_thread_router
from app.modules.briefs_proposals.router import router as briefs_proposals_router
from app.modules.projects_v2.router import router as projects_v2_router
from app.modules.finance_v2.router import router as finance_v2_router
from app.modules.retention.router import router as retention_router
from app.modules.client_portal.router import router as client_portal_router
from app.modules.collaboration.router import router as collaboration_router
from app.modules.hr.router import router as hr_router
from app.modules.timesheets.router import router as timesheets_router
from app.modules.daily_logs.router import router as daily_logs_router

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

# Modular CRM v2 routers
api_router.include_router(home_router, prefix="/home", tags=["home"])
api_router.include_router(admin_router, prefix="/admin", tags=["admin"])
api_router.include_router(rbac_router, prefix="/admin/rbac", tags=["rbac"])
api_router.include_router(settings_router, prefix="/settings-v2", tags=["settings"])
api_router.include_router(search_router, prefix="/search", tags=["search"])
api_router.include_router(ai_router, prefix="/ai", tags=["ai-assist"])
api_router.include_router(leads_router, prefix="/leads-v2", tags=["leads"])
api_router.include_router(crm_router, prefix="/crm", tags=["crm"])
api_router.include_router(deals_router, prefix="/deals", tags=["deals"])
api_router.include_router(activities_tasks_router, tags=["activities-tasks"])
api_router.include_router(client_thread_router, prefix="/client-thread", tags=["client-thread"])
api_router.include_router(briefs_proposals_router, tags=["briefs-proposals"])
api_router.include_router(projects_v2_router, prefix="/projects-v2", tags=["projects-v2"])
api_router.include_router(finance_v2_router, prefix="/finance-v2", tags=["finance-v2"])
api_router.include_router(retention_router, prefix="/retention", tags=["retention"])
api_router.include_router(client_portal_router, prefix="/client-portal", tags=["client-portal"])
api_router.include_router(collaboration_router, tags=["collaboration"])
api_router.include_router(hr_router, prefix="/hr", tags=["hr"])
api_router.include_router(timesheets_router, prefix="/timesheets", tags=["timesheets"])
api_router.include_router(daily_logs_router, prefix="/daily-logs", tags=["daily-logs"])

# Auto-discover future modules that declare AUTO_REGISTER = True
from app.common.routing import discover_module_routers

discover_module_routers(api_router)
