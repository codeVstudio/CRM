import os
import sys
import getpass
import re
from sqlalchemy.orm import Session
from app.db.database import SessionLocal
from app.db.models import User
from app.core import security

def is_valid_email(email: str) -> bool:
    regex = r'^[\w\.\+\-]+@[a-zA-Z0-9\-]+\.[a-zA-Z0-9\-\.]+$'
    return re.match(regex, email) is not None

def create_admin():
    print("--- Create Administrator Account ---")
    
    while True:
        email = input("Admin Email: ").strip()
        if not email:
            continue # If they accidentally hit enter or copy-pasted a newline, just ask again silently or prompt
        if not is_valid_email(email):
            print("Error: Invalid email format. Please try again.")
            continue
        break

    while True:
        name = input("Admin Full Name: ").strip()
        if not name:
            print("Error: Name cannot be empty. Please try again.")
            continue
        break

    while True:
        password = getpass.getpass("Admin Password: ").strip()
        if len(password) < 6:
            print("Error: Password must be at least 6 characters long. Please try again.")
            continue
            
        confirm_password = getpass.getpass("Confirm Password: ").strip()
        if password != confirm_password:
            print("Error: Passwords do not match. Please try again.")
            continue
        break

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email.lower()).first()
        if user:
            print(f"Operation stopped: The user with email '{email}' already exists in the system.")
            print("Cannot overwrite an existing account.")
            return

        admin_user = User(
            email=email.lower(),
            name=name,
            hashed_password=security.get_password_hash(password),
            status="active",
            is_admin=True,
            modules=[
                "Overview", 
                "User Management", 
                "Acquisition", 
                "Clients", 
                "Projects", 
                "Messages", 
                "Files", 
                "Finance", 
                "Team", 
                "Analytics", 
                "Settings", 
                "Audit Logs"
            ]
        )
        db.add(admin_user)
        db.commit()
        print("\nSuccess! Administrator account has been provisioned.")
        print(f"Email: {admin_user.email}")
        print("Privileges: Full Admin Access")
    except Exception as e:
        print(f"\nFailed to create admin user due to a database error: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    create_admin()
