from sqlalchemy import text
from app.db.database import engine

def test_connection():
    try:
        with engine.connect() as conn:
            result = conn.execute(text("SELECT version()"))
            version = result.scalar()
            print(f"Successfully connected to the database!")
            print(f"PostgreSQL version: {version}")
    except Exception as e:
        print(f"Failed to connect to the database: {e}")

if __name__ == "__main__":
    test_connection()
