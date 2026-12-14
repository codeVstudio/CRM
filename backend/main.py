"""
Entrypoint for Vercel deployment and ASGI servers.
Exports the FastAPI app instance from app.main.
"""
from app.main import app

__all__ = ["app"]
