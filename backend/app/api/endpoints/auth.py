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
from app.core.limiter import limiter
from app.api import deps
from app.shared.audit import record_audit_log

router = APIRouter()

MIN_PASSWORD_LENGTH = 8


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str


@router.post("/register", response_model=UserResponse)
@limiter.limit("10/hour")
def register(request: Request, user_in: UserCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_in.email.lower()).first()
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system.",
        )
    user = User(
        email=user_in.email.lower(),
        name=user_in.name,
        hashed_password=security.get_password_hash(user_in.password),
        status="registered",
        is_admin=False,
        role=user_in.role or "client",
        modules=[],
    )
    db.add(user)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="register", entity_type="user", entity_id=user.id)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
@limiter.limit("10/minute")
def login(request: Request, db: Session = Depends(get_db), form_data: OAuth2PasswordRequestForm = Depends()):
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
@limiter.limit("30/minute")
def refresh_token(request: Request, payload: RefreshRequest, db: Session = Depends(get_db)):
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


@router.post("/forgot-password")
@limiter.limit("5/minute")
def forgot_password(request: Request, req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == req.email.lower()).first()
    if not user:
        return {"message": "If an account exists, a reset link has been generated."}
    token = security.generate_reset_token()
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=2)
    db.commit()
    response = {"message": "Password reset instructions generated."}
    # The raw token must never be returned outside local development.
    # In production it has to be delivered to the user's inbox (email provider).
    if settings.ENVIRONMENT.strip().lower() == "local" and not settings.is_production:
        response["dev_reset_token"] = token
    return response


@router.post("/reset-password")
@limiter.limit("5/minute")
def reset_password(request: Request, req: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == req.token).first()
    expires = user.reset_token_expires if user else None
    if expires is not None and expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if not user or expires is None or expires < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Invalid or expired reset token")
    if len(req.new_password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters long",
        )
    user.hashed_password = security.get_password_hash(req.new_password)
    user.reset_token = None
    user.reset_token_expires = None
    # Invalidate every existing session for this account.
    db.query(RefreshToken).filter(
        RefreshToken.user_id == user.id, RefreshToken.revoked == False
    ).update({"revoked": True})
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
