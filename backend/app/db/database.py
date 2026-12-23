import os
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import NullPool
from app.core.config import settings

uri = settings.SQLALCHEMY_DATABASE_URI
is_sqlite = uri.startswith("sqlite")
is_psycopg3 = uri.startswith("postgresql+psycopg://")
is_transaction_pooler = (":6543/" in uri) or ("pooler.supabase.com" in uri and ":6543" in uri)

connect_args: dict = {}
if is_sqlite:
    connect_args["check_same_thread"] = False
elif is_psycopg3 and (is_transaction_pooler or settings.is_production):
    connect_args["prepare_threshold"] = None

engine_kwargs: dict = {
    "connect_args": connect_args,
    "pool_pre_ping": True,
}
if not is_sqlite and (os.getenv("VERCEL") or settings.is_production or is_transaction_pooler):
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
