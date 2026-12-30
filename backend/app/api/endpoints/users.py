from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import User, HrProfile, Role, Permission, UserModuleAccess, UserPermissionOverride
from app.schemas.user import UserResponse, UserUpdate, AdminUserCreate, SelfProfileUpdate, PasswordChangePayload
from app.api import deps
from app.core import security
from app.shared.audit import record_audit_log
from app.shared.rbac_catalog import ensure_rbac_seeded, ALL_MODULE_KEYS
from app.shared.rbac import (
    resolve_user_role,
    require_hr_or_super_admin,
    require_admin_or_super_admin,
    assert_can_manage_user,
    assert_can_delegate_permissions,
    serialize_user,
)

router = APIRouter()


@router.get("/", response_model=List[UserResponse])
def read_users(
    skip: int = 0,
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    ensure_rbac_seeded(db)
    role = resolve_user_role(current_user)
    q = db.query(User)
    if role == "hr":
        # HR can view non-privileged User accounts and their own profile
        q = q.filter((User.role.notin_(["super_admin", "admin", "hr", "hr_manager", "hr_executive"])) | (User.id == current_user.id))
    elif role == "admin":
        q = q.filter((User.role != "super_admin") | (User.id == current_user.id))
    users = q.offset(skip).limit(limit).all()
    return [serialize_user(db, u) for u in users]


@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: AdminUserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    roles_by_slug = ensure_rbac_seeded(db)
    actor_role = resolve_user_role(current_user)

    # Resolve target Role object from role_id or role slug
    target_role_obj = None
    if payload.role_id is not None:
        target_role_obj = db.query(Role).filter(Role.id == payload.role_id).first()
        if not target_role_obj:
            raise HTTPException(status_code=400, detail="Selected role not found.")
    else:
        target_role_obj = roles_by_slug.get(payload.role.lower())
        if not target_role_obj:
            raise HTTPException(status_code=400, detail=f"Invalid role '{payload.role}'.")

    if actor_role == "hr" and target_role_obj.slug not in ("user", "employee", "intern", "developer"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HR can only create accounts with standard user/employee/intern/developer roles.",
        )
    if actor_role == "admin" and target_role_obj.slug == "super_admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin cannot create Super Admin accounts.",
        )

    email = payload.email.lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="A user with this email already exists.")

    # Validate optional initial module access and permission overrides
    if payload.permission_overrides:
        granted = [k for k, eff in payload.permission_overrides.items() if eff == "allow"]
        assert_can_delegate_permissions(db, current_user, granted)

    user = User(
        email=email,
        name=payload.name,
        hashed_password=security.get_password_hash(payload.password),
        status=payload.status,
        role=target_role_obj.slug,
        role_id=target_role_obj.id,
        designation=payload.designation,
        department=payload.department,
        is_admin=(target_role_obj.slug == "super_admin"),
        phone=payload.phone,
        company_id=payload.company_id,
        capacity_hours_per_week=payload.capacity_hours_per_week,
        hourly_rate=payload.hourly_rate,
        modules=[],
    )
    db.add(user)
    db.flush()

    if payload.module_access:
        valid_modules = set(ALL_MODULE_KEYS)
        for mk, enabled in payload.module_access.items():
            if mk in valid_modules:
                db.add(UserModuleAccess(user_id=user.id, module_key=mk, enabled=bool(enabled)))

    if payload.permission_overrides:
        valid_perms = {p.key: p for p in db.query(Permission).all()}
        for pk, eff in payload.permission_overrides.items():
            if pk in valid_perms and eff in ("allow", "deny"):
                db.add(
                    UserPermissionOverride(
                        user_id=user.id,
                        permission_id=valid_perms[pk].id,
                        effect=eff,
                    )
                )

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="create_user",
        entity_type="user",
        entity_id=user.id,
        details={
            "role": user.role,
            "status": user.status,
            "designation": user.designation,
            "department": user.department,
        },
    )
    db.commit()
    db.refresh(user)
    return serialize_user(db, user)


@router.get("/me/profile", response_model=UserResponse)
def read_own_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    return serialize_user(db, current_user)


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
    return serialize_user(db, current_user)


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
        "github_username": prof.github_username or current_user.github_username,
        "github_repo": prof.github_repo,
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
        raise HTTPException(status_code=403, detail="HR cannot access Super Admin, Admin, or other HR accounts.")
    if actor_role == "admin" and target_role == "super_admin" and current_user.id != user.id:
        raise HTTPException(status_code=403, detail="Admin cannot access Super Admin accounts.")
    return serialize_user(db, user)


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_hr_or_super_admin),
):
    roles_by_slug = ensure_rbac_seeded(db)
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    update_data = user_in.model_dump(exclude_unset=True)

    # Resolve role_id <-> role slug cleanly
    if "role_id" in update_data and update_data["role_id"] is not None:
        r_obj = db.query(Role).filter(Role.id == update_data["role_id"]).first()
        if not r_obj:
            raise HTTPException(status_code=400, detail="Selected role not found.")
        update_data["role"] = r_obj.slug
        update_data["role_id"] = r_obj.id
    elif "role" in update_data and update_data["role"] is not None:
        r_obj = roles_by_slug.get(update_data["role"].lower())
        if not r_obj:
            raise HTTPException(status_code=400, detail=f"Invalid role '{update_data['role']}'.")
        update_data["role_id"] = r_obj.id
        update_data["role"] = r_obj.slug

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

    if any(k in update_data for k in ("role", "role_id", "is_admin", "status", "modules")):
        user.permissions_version = (user.permissions_version or 1) + 1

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
    return serialize_user(db, user)


@router.delete("/{user_id}")
def deactivate_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_super_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    assert_can_manage_user(current_user, user, deleting=True)
    user.status = "deactivated"
    user.permissions_version = (user.permissions_version or 1) + 1
    record_audit_log(
        db,
        actor_id=current_user.id,
        action="deactivate_user",
        entity_type="user",
        entity_id=user.id,
    )
    db.commit()
    return {"deactivated": True, "id": user.id}
