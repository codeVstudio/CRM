from typing import Dict, Optional, List
from datetime import datetime
from pydantic import BaseModel, EmailStr, field_validator, ConfigDict

VALID_STATUSES = {"registered", "active", "suspended", "deactivated"}
VALID_ROLES = {"super_admin", "admin", "hr", "hr_manager", "hr_executive", "developer", "intern", "employee", "user"}
VALID_MODULES = {
    "Overview", "User Management", "Acquisition", "Clients",
    "Projects", "Messages", "Files", "Finance", "Team",
    "Analytics", "Settings", "Audit Logs",
}


class UserBase(BaseModel):
    email: EmailStr
    name: str


class UserCreate(UserBase):
    password: str
    role: Optional[str] = "user"


class AdminUserCreate(UserBase):
    password: str
    role: str = "user"
    role_id: Optional[int] = None
    status: str = "active"
    phone: Optional[str] = None
    designation: Optional[str] = None
    department: Optional[str] = None
    company_id: Optional[int] = None
    capacity_hours_per_week: int = 40
    hourly_rate: int = 2500
    module_access: Optional[Dict[str, bool]] = None
    permission_overrides: Optional[Dict[str, str]] = None

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: str) -> str:
        cleaned = v.strip().lower()
        if not cleaned:
            raise ValueError("Role cannot be empty.")
        return cleaned

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: str) -> str:
        if v not in VALID_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {VALID_STATUSES}")
        return v


class SelfProfileUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None


class PasswordChangePayload(BaseModel):
    current_password: str
    new_password: str


class UserUpdate(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    designation: Optional[str] = None
    department: Optional[str] = None
    status: Optional[str] = None
    is_admin: Optional[bool] = None
    role: Optional[str] = None
    role_id: Optional[int] = None
    modules: Optional[List[str]] = None
    capacity_hours_per_week: Optional[int] = None
    hourly_rate: Optional[int] = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v not in VALID_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {VALID_STATUSES}")
        return v

    @field_validator("role")
    @classmethod
    def validate_role(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            cleaned = v.strip().lower()
            if not cleaned:
                raise ValueError("Role cannot be empty.")
            return cleaned
        return v

    @field_validator("modules")
    @classmethod
    def validate_modules(cls, v: Optional[List[str]]) -> Optional[List[str]]:
        if v is not None:
            invalid = set(v) - VALID_MODULES
            if invalid:
                raise ValueError(f"Invalid modules: {invalid}")
        return v


class UserInDBBase(UserBase):
    id: int
    status: str
    is_admin: bool
    role: str = "user"
    role_id: Optional[int] = None
    role_name: Optional[str] = None
    designation: Optional[str] = None
    department: Optional[str] = None
    hierarchy_level: int = 20
    permissions_version: int = 1
    modules: List[str] = []
    effective_modules: List[str] = []
    effective_permissions: List[str] = []
    company_id: Optional[int] = None
    phone: Optional[str] = None
    capacity_hours_per_week: int = 40
    hourly_rate: int = 2500
    two_factor_enabled: bool = False
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class UserResponse(UserInDBBase):
    display_role: Optional[str] = None
    person_type: Optional[str] = None


class Token(BaseModel):
    access_token: Optional[str] = None
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    requires_2fa: bool = False
    mfa_token: Optional[str] = None
