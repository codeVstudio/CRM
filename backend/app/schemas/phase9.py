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
    file_size: Optional[int] = None
    file_type: Optional[str] = None
    mime_type: Optional[str] = None
    folder: Optional[str] = "General"
    folder_path: Optional[str] = None
    storage_provider: str = "nextcloud"
    project_id: Optional[int] = None

class FileItemCreate(FileItemBase):
    company_id: Optional[int] = None

class FileItemResponse(FileItemBase):
    id: int
    uploaded_by_id: int
    company_id: Optional[int] = None
    uploader_name: Optional[str] = None
    uploader_role: Optional[str] = None
    project_name: Optional[str] = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)
