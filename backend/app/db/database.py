import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import NullPool
from app.core.config import settings

uri = settings.SQLALCHEMY_DATABASE_URI
connect_args = {"check_same_thread": False} if uri.startswith("sqlite") else {}

engine_kwargs: dict = {
    "connect_args": connect_args,
    "pool_pre_ping": True,
}
if os.getenv("VERCEL") and not uri.startswith("sqlite"):
    engine_kwargs["poolclass"] = NullPool

engine = create_engine(uri, **engine_kwargs)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
