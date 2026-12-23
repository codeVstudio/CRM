from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from jose import JWTError
from app.db.database import get_db
from app.db.models import User, RefreshToken
from app.schemas.user import UserCreate, UserResponse, Token
from app.core import security
from app.core.config import settings
from app.api import deps
from app.shared.audit import record_audit_log

router = APIRouter()


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/register", response_model=UserResponse)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_in.email.lower()).first()
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system.",
        )
    assigned_role = "client" if settings.is_production else (user_in.role or "client")
    if assigned_role == "admin":
        assigned_role = "client"
    user = User(
        email=user_in.email.lower(),
        name=user_in.name,
        hashed_password=security.get_password_hash(user_in.password),
        status="registered",
        is_admin=False,
        role=assigned_role,
        modules=[],
    )
    db.add(user)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="register", entity_type="user", entity_id=user.id)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
def login(db: Session = Depends(get_db), form_data: OAuth2PasswordRequestForm = Depends()):
    user = db.query(User).filter(User.email == form_data.username.lower()).first()
    if not user or not security.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    if user.status == "suspended":
        raise HTTPException(status_code=400, detail="Inactive user")

    access_token = security.create_access_token(subject=user.id)
    refresh_jwt = security.create_refresh_token(subject=user.id)
    rt = RefreshToken(
        user_id=user.id,
        token=refresh_jwt,
        expires_at=datetime.now(timezone.utc) + timedelta(days=security.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(rt)
    db.commit()
    return {"access_token": access_token, "refresh_token": refresh_jwt, "token_type": "bearer"}


@router.post("/refresh", response_model=Token)
def refresh_token(payload: RefreshRequest, db: Session = Depends(get_db)):
    stored = (
        db.query(RefreshToken)
        .filter(RefreshToken.token == payload.refresh_token, RefreshToken.revoked == False)
        .first()
    )
    if not stored:
        raise HTTPException(status_code=401, detail="Invalid refresh token")
    try:
        decoded = security.decode_token(payload.refresh_token)
        if decoded.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user_id = int(decoded["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Expired or invalid refresh token")

    stored.revoked = True
    new_access = security.create_access_token(subject=user_id)
    new_refresh = security.create_refresh_token(subject=user_id)
    db.add(
        RefreshToken(
            user_id=user_id,
            token=new_refresh,
            expires_at=datetime.now(timezone.utc) + timedelta(days=security.REFRESH_TOKEN_EXPIRE_DAYS),
        )
    )
    db.commit()
    return {"access_token": new_access, "refresh_token": new_refresh, "token_type": "bearer"}


@router.post("/logout")
def logout(payload: RefreshRequest, db: Session = Depends(get_db)):
    stored = (
        db.query(RefreshToken)
        .filter(RefreshToken.token == payload.refresh_token, RefreshToken.revoked == False)
        .first()
    )
    if stored:
        stored.revoked = True
        db.commit()
    return {"logged_out": True}


@router.post("/forgot-password")
def forgot_password(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower()).first()
    if not user:
        return {"message": "If an account exists, a reset link has been generated."}
    token = security.generate_reset_token()
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.commit()
    resp = {"message": "If an account exists, a reset link has been generated."}
    if not settings.is_production:
        resp["dev_reset_token"] = token
    return resp


@router.post("/reset-password")
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == req.token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    exp = user.reset_token_expires
    if exp is not None:
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            user.reset_token = None
            user.reset_token_expires = None
            db.commit()
            raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    user.hashed_password = security.get_password_hash(req.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/2fa/toggle")
def toggle_2fa(
    current_user: User = Depends(deps.get_current_active_user),
    db: Session = Depends(get_db),
):
    current_user.two_factor_enabled = not bool(current_user.two_factor_enabled)
    db.commit()
    return {"two_factor_enabled": current_user.two_factor_enabled}


@router.get("/me", response_model=UserResponse)
def read_users_me(current_user: User = Depends(deps.get_current_user)):
    return current_user
