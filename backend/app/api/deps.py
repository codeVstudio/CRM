from typing import Generator, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import jwt, JWTError
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User
from app.core import security
from app.core.config import settings

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

def get_current_user(
    db: Session = Depends(get_db), token: str = Depends(oauth2_scheme)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[security.ALGORITHM])
        token_type = payload.get("type")
        if token_type is not None and token_type != "access":
            raise credentials_exception
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise credentials_exception
    return user

def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.status in ["suspended", "deactivated"]:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

def get_active_client(
    current_user: User = Depends(get_current_active_user),
) -> User:
    if current_user.status != "active" and not current_user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client access requires an active account."
        )
    return current_user

def get_active_client_with_projects(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Projects" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Projects module."
        )
    return current_user

def get_active_client_with_messages(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Messages" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Messages module."
        )
    return current_user

def get_active_client_with_files(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Files" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Files module."
        )
    return current_user

def get_active_client_with_finance(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Finance" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Finance module."
        )
    return current_user

def get_active_client_with_team(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Team" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Team module."
        )
    return current_user

def get_active_client_with_analytics(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Analytics" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Analytics module."
        )
    return current_user

def get_active_client_with_audit(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Audit Logs" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Audit Logs module."
        )
    return current_user

def get_active_client_with_settings(
    current_user: User = Depends(get_active_client),
) -> User:
    if not current_user.is_admin and "Settings" not in current_user.modules:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, 
            detail="Client does not have access to the Settings module."
        )
    return current_user

def get_current_admin(
    current_user: User = Depends(get_current_active_user),
) -> User:
    if not current_user.is_admin and getattr(current_user, "role", None) not in ("super_admin", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="The user doesn't have enough privileges"
        )
    return current_user
