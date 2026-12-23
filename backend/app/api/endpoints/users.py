from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, HrProfile
from app.schemas.user import UserResponse, UserUpdate, AdminUserCreate, SelfProfileUpdate, PasswordChangePayload
from app.api import deps
from app.core import security
from app.shared.audit import record_audit_log
from app.shared.rbac import (
    resolve_user_role,
    require_hr_or_super_admin,
    require_super_admin,
    assert_can_manage_user,
)

router = APIRouter()


@router.get("/", response_model=List[UserResponse])
def read_users(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    role = resolve_user_role(current_user)
    q = db.query(User)
    if role == "hr":
        # HR can view User accounts and their own profile, never Super Admin or other HR accounts
        q = q.filter((User.role == "user") | (User.id == current_user.id))
    return q.offset(skip).limit(limit).all()


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminUserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    actor_role = resolve_user_role(current_user)
    if actor_role == "hr" and payload.role != "user":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HR can only create accounts with the 'user' role.",
        )

    email = payload.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="A user with this email already exists.")

    user = User(
        email=email,
        name=payload.name,
        hashed_password=security.get_password_hash(payload.password),
        status=payload.status,
        role=payload.role,
        is_admin=(payload.role == "super_admin"),
        phone=payload.phone,
        company_id=payload.company_id,
        capacity_hours_per_week=payload.capacity_hours_per_week,
        hourly_rate=payload.hourly_rate,
        modules=[],
    )
    db.add(user)
    db.flush()
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="create_user",
        entity_type="user",
        entity_id=user.id,
        details={"role": user.role, "status": user.status},
    )
    db.commit()
    db.refresh(user)
    return user


@router.get("/me/profile", response_model=UserResponse)
def read_own_profile(
    current_user: User = Depends(deps.get_current_active_user),
):
    return current_user


@router.patch("/me/profile", response_model=UserResponse)
def update_own_profile(
    payload: SelfProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    # Strictly limited fields: users cannot change their own role, status, or privileges
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(current_user, field, value)
    db.add(current_user)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/me/change-password")
def change_own_password(
    payload: PasswordChangePayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    if not security.verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if len(payload.new_password) < 8:
        raise HTTPException(status_code=400, detail="New password must be at least 8 characters.")
    if payload.new_password == payload.current_password:
        raise HTTPException(status_code=400, detail="New password must be different from current password.")
    current_user.hashed_password = security.get_password_hash(payload.new_password)
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="change_password",
        entity_type="user",
        entity_id=current_user.id,
    )
    db.commit()
    return {"updated": True, "message": "Password changed successfully."}


@router.get("/me/hr-profile")
def read_own_hr_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
    if not prof:
        return None
    return {
        "id": prof.id,
        "user_id": prof.user_id,
        "person_type": prof.person_type,
        "full_name": prof.full_name,
        "email": prof.email,
        "phone": prof.phone,
        "department": prof.department,
        "designation": prof.designation,
        "status": prof.status,
        "mentor_name": prof.mentor_name,
        "assigned_project": prof.assigned_project,
        "start_date": prof.start_date,
        "end_date": prof.end_date,
    }


@router.get("/{user_id}", response_model=UserResponse)
def read_user_by_id(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    actor_role = resolve_user_role(current_user)
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    target_role = resolve_user_role(user)

    if actor_role == "user" and current_user.id != user.id:
        raise HTTPException(status_code=403, detail="Users can only access their own profile.")
    if actor_role == "hr" and target_role != "user" and current_user.id != user.id:
        raise HTTPException(status_code=403, detail="HR cannot access Super Admin or other HR accounts.")
    return user


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    update_data = user_in.model_dump(exclude_unset=True)
    assert_can_manage_user(
        current_user,
        user,
        new_role=update_data.get("role"),
        new_status=update_data.get("status"),
        new_is_admin=update_data.get("is_admin"),
    )

    # Keep is_admin synchronized with role changes
    if "role" in update_data and "is_admin" not in update_data:
        update_data["is_admin"] = update_data["role"] == "super_admin"

    for field, value in update_data.items():
        setattr(user, field, value)

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="update_user",
        entity_type="user",
        entity_id=user.id,
        details=update_data,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}")
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    assert_can_manage_user(current_user, user, deleting=True)
    user.status = "deactivated"
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="deactivate_user",
        entity_type="user",
        entity_id=user.id,
    )
    db.commit()
    return {"deactivated": True, "id": user.id}
