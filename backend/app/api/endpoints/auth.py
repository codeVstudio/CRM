from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel, EmailStr
from sqlalchemy.orm import Session
from jose import JWTError
from app.db.database import get_db
from app.db.models import User, RefreshToken, HrProfile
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


class TotpVerifyCodeRequest(BaseModel):
    code: str


class TotpLoginVerifyRequest(BaseModel):
    mfa_token: str
    code: str


class TotpDisableRequest(BaseModel):
    password: str
    code: str


def _issue_session_tokens(db: Session, user: User) -> dict:
    access_token = security.create_access_token(subject=user.id)
    refresh_jwt = security.create_refresh_token(subject=user.id)
    rt = RefreshToken(
        user_id=user.id,
        token=refresh_jwt,
        expires_at=datetime.now(timezone.utc) + timedelta(days=security.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    db.add(rt)
    db.commit()
    return {
        "access_token": access_token,
        "refresh_token": refresh_jwt,
        "token_type": "bearer",
        "requires_2fa": False,
        "mfa_token": None,
    }


@router.post("/register", response_model=UserResponse)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_in.email.lower()).first()
    if user:
        raise HTTPException(
            status_code=400,
            detail="The user with this email already exists in the system.",
        )
    # Open registration can only create standard 'user' accounts
    assigned_role = "user"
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

    if user.two_factor_enabled and user.totp_secret_encrypted:
        mfa_token = security.create_mfa_token(subject=user.id)
        return {
            "access_token": None,
            "refresh_token": None,
            "token_type": "bearer",
            "requires_2fa": True,
            "mfa_token": mfa_token,
        }

    return _issue_session_tokens(db, user)


@router.post("/login/verify-code", response_model=Token)
def verify_google_authenticator_login(
    payload: TotpLoginVerifyRequest,
    db: Session = Depends(get_db),
):
    try:
        decoded = security.decode_token(payload.mfa_token)
        if decoded.get("type") != "mfa":
            raise HTTPException(status_code=401, detail="Invalid MFA token type")
        user_id = int(decoded["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Expired or invalid verification session. Please sign in again.")

    user = db.query(User).filter(User.id == user_id).first()
    if not user or not user.two_factor_enabled or not user.totp_secret_encrypted:
        raise HTTPException(status_code=400, detail="Google Authenticator is not configured for this account.")
    if user.status == "suspended":
        raise HTTPException(status_code=400, detail="Inactive user")

    secret = security.decrypt_totp_secret(user.totp_secret_encrypted)
    if not security.verify_totp_code(secret, payload.code):
        raise HTTPException(status_code=400, detail="Invalid 6-digit Google Authenticator code.")

    record_audit_log(db, actor_id=user.id, action="login_2fa", entity_type="user", entity_id=user.id)
    return _issue_session_tokens(db, user)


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
    user = db.query(User).filter(User.email == req.email.lower().strip()).first()
    if not user or user.status in ("suspended", "deactivated"):
        raise HTTPException(
            status_code=404,
            detail="No active CRM account found with this email address.",
        )
    token = security.generate_reset_token()
    user.reset_token = token
    user.reset_token_expires = datetime.now(timezone.utc) + timedelta(minutes=30)
    db.commit()

    if settings.smtp_configured:
        from app.core.providers import send_email
        reset_link = f"https://crm.codevstudio.in/reset-password?token={token}"
        try:
            send_email(
                to_email=user.email,
                subject="Reset your codeVstudio CRM password",
                content=(
                    f"Hi {user.name},\n\n"
                    f"Use the link below to reset your codeVstudio CRM password (expires in 30 minutes):\n\n"
                    f"{reset_link}\n\n"
                    f"If you did not request this, you can safely ignore this email."
                ),
            )
        except Exception:
            pass

    resp = {"message": "Password reset link sent to your email."}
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


@router.post("/google-authenticator/setup")
def setup_google_authenticator(
    current_user: User = Depends(deps.get_current_active_user),
    db: Session = Depends(get_db),
):
    secret = security.generate_totp_secret()
    current_user.totp_pending_secret_encrypted = security.encrypt_totp_secret(secret)
    db.commit()
    uri = security.build_totp_uri(secret, current_user.email)
    qr_svg_data_uri = security.build_qr_svg_data_uri(uri)
    return {
        "secret": secret,
        "otpauth_uri": uri,
        "qr_svg_data_uri": qr_svg_data_uri,
    }


@router.post("/google-authenticator/verify-setup")
def verify_google_authenticator_setup(
    payload: TotpVerifyCodeRequest,
    current_user: User = Depends(deps.get_current_active_user),
    db: Session = Depends(get_db),
):
    if not current_user.totp_pending_secret_encrypted:
        raise HTTPException(status_code=400, detail="No pending Google Authenticator setup found. Start setup first.")

    secret = security.decrypt_totp_secret(current_user.totp_pending_secret_encrypted)
    if not security.verify_totp_code(secret, payload.code):
        raise HTTPException(status_code=400, detail="Invalid 6-digit Google Authenticator code. Please try again.")

    current_user.totp_secret_encrypted = current_user.totp_pending_secret_encrypted
    current_user.totp_pending_secret_encrypted = None
    current_user.two_factor_enabled = True
    current_user.totp_verified_at = datetime.now(timezone.utc)
    record_audit_log(db, actor_id=current_user.id, action="enable_google_authenticator", entity_type="user", entity_id=current_user.id)
    db.commit()
    return {"two_factor_enabled": True}


@router.post("/google-authenticator/disable")
def disable_google_authenticator(
    payload: TotpDisableRequest,
    current_user: User = Depends(deps.get_current_active_user),
    db: Session = Depends(get_db),
):
    if not security.verify_password(payload.password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect password")
    if current_user.totp_secret_encrypted:
        secret = security.decrypt_totp_secret(current_user.totp_secret_encrypted)
        if not security.verify_totp_code(secret, payload.code):
            raise HTTPException(status_code=400, detail="Invalid 6-digit Google Authenticator code.")

    current_user.two_factor_enabled = False
    current_user.totp_secret_encrypted = None
    current_user.totp_pending_secret_encrypted = None
    current_user.totp_verified_at = None
    record_audit_log(db, actor_id=current_user.id, action="disable_google_authenticator", entity_type="user", entity_id=current_user.id)
    db.commit()
    return {"two_factor_enabled": False}


@router.post("/2fa/toggle")
def toggle_2fa(
    current_user: User = Depends(deps.get_current_active_user),
    db: Session = Depends(get_db),
):
    if not current_user.two_factor_enabled and not current_user.totp_secret_encrypted:
        raise HTTPException(status_code=400, detail="Complete Google Authenticator QR setup first.")
    current_user.two_factor_enabled = not bool(current_user.two_factor_enabled)
    db.commit()
    return {"two_factor_enabled": current_user.two_factor_enabled}


@router.get("/me", response_model=UserResponse)
def read_users_me(
    current_user: User = Depends(deps.get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == "super_admin":
        display_role = "Co-Founder"
    elif current_user.role == "hr":
        display_role = "HR"
    else:
        prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
        if prof and prof.person_type == "intern":
            display_role = "Intern"
        elif prof and prof.designation:
            display_role = prof.designation
        else:
            display_role = "Employee"

    resp = UserResponse.model_validate(current_user)
    resp.display_role = display_role
    return resp
