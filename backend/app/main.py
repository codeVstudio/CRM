import logging
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from app.core.config import settings
from app.api.router import api_router
from app.api.endpoints.health import router as health_router

logger = logging.getLogger("codevstudio")

settings.validate_startup()

limiter = Limiter(key_func=get_remote_address)

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

REQUIRED_PRODUCTION_ORIGINS = (
    "https://crm.codevstudio.in",
    "https://crm-peach-phi.vercel.app",
)

origins = list(settings.cors_origins_list)
if settings.is_production:
    for required_origin in REQUIRED_PRODUCTION_ORIGINS:
        if required_origin not in origins:
            origins.append(required_origin)
    origins = [o for o in origins if o != "*"]
elif not origins:
    origins = ["*"]


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
    )
    if settings.is_production:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# Register CORSMiddleware LAST so it wraps outermost (handles OPTIONS preflight & error responses)
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials="*" not in origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With", "X-CSRF-Token"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled server error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={
            "code": "INTERNAL_ERROR",
            "detail": "Internal server error" if settings.is_production else f"Internal server error: {type(exc).__name__}",
        },
    )


# Root-level /health and /api/v1/health DB connectivity checks
app.include_router(health_router, tags=["health"])
app.include_router(health_router, prefix=settings.API_V1_STR, tags=["health"])
app.include_router(api_router, prefix=settings.API_V1_STR)
