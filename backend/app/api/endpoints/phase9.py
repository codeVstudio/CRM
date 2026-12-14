from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.db.models import User, Message, FileItem
from app.schemas.phase9 import MessageCreate, MessageResponse, FileItemCreate, FileItemResponse
from app.api import deps

router = APIRouter()

# --- MESSAGES ---
@router.get("/messages", response_model=List[MessageResponse])
def get_messages(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_messages)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(Message).filter(Message.company_id == company_id).order_by(Message.created_at.asc()).all()

@router.post("/messages", response_model=MessageResponse)
def create_message(msg_in: MessageCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_messages)):
    if not current_user.is_admin and current_user.company_id != msg_in.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    msg = Message(**msg_in.model_dump(), sender_id=current_user.id)
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg

# --- FILES ---
@router.get("/files", response_model=List[FileItemResponse])
def get_files(company_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_files)):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(FileItem).filter(FileItem.company_id == company_id).order_by(FileItem.created_at.desc()).all()

@router.post("/files", response_model=FileItemResponse)
def create_file(file_in: FileItemCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_files)):
    if not current_user.is_admin and current_user.company_id != file_in.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    f_item = FileItem(**file_in.model_dump(), uploaded_by_id=current_user.id)
    db.add(f_item)
    db.commit()
    db.refresh(f_item)
    return f_item

@router.delete("/files/{file_id}")
def delete_file(file_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_files)):
    f_item = db.query(FileItem).filter(FileItem.id == file_id).first()
    if not f_item:
        raise HTTPException(status_code=404, detail="File not found")
        
    if not current_user.is_admin and current_user.company_id != f_item.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
        
    db.delete(f_item)
    db.commit()
    return {"ok": True}
