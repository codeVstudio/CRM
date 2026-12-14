from typing import Optional, List
from pydantic import BaseModel, EmailStr, field_validator, ConfigDict
from datetime import datetime

VALID_STATUSES = {"registered", "active", "suspended", "deactivated"}
VALID_MODULES = {
    "Overview", "User Management", "Acquisition", "Clients", 
    "Projects", "Messages", "Files", "Finance", "Team", 
    "Analytics", "Settings", "Audit Logs"
}

class UserBase(BaseModel):
    email: EmailStr
    name: str

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    status: Optional[str] = None
    is_admin: Optional[bool] = None
    modules: Optional[List[str]] = None

    @field_validator('status')
    def validate_status(cls, v):
        if v is not None and v not in VALID_STATUSES:
            raise ValueError(f"Invalid status. Must be one of: {VALID_STATUSES}")
        return v
        
    @field_validator('modules')
    def validate_modules(cls, v):
        if v is not None:
            invalid = set(v) - VALID_MODULES
            if invalid:
                raise ValueError(f"Invalid modules: {invalid}")
        return v

class UserInDBBase(UserBase):
    id: int
    status: str
    is_admin: bool
    modules: List[str]
    company_id: Optional[int] = None
    created_at: datetime
    
    model_config = ConfigDict(from_attributes=True)

class UserResponse(UserInDBBase):
    pass

class Token(BaseModel):
    access_token: str
    token_type: str
