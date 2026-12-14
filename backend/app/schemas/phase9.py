from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime

class MessageBase(BaseModel):
    content: str
    project_id: Optional[int] = None

class MessageCreate(MessageBase):
    company_id: int

class MessageResponse(MessageBase):
    id: int
    is_read: bool
    sender_id: int
    company_id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)

class FileItemBase(BaseModel):
    filename: str
    file_url: str
    size_bytes: Optional[int] = None
    file_type: Optional[str] = None
    project_id: Optional[int] = None

class FileItemCreate(FileItemBase):
    company_id: int

class FileItemResponse(FileItemBase):
    id: int
    uploaded_by_id: int
    company_id: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
