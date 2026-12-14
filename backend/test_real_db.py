from app.db.database import SessionLocal
from app.db.models import User

def check_db():
    db = SessionLocal()
    try:
        users = db.query(User).all()
        print(f"Connected to Supabase successfully!")
        print(f"Found {len(users)} users in the database:")
        for u in users:
            print(f"- {u.email} (Admin: {u.is_admin}, Status: {u.status})")
    except Exception as e:
        print(f"Error querying Supabase: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    check_db()
