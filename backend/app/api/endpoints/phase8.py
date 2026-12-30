from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from app.db.database import get_db
from app.db.models import Project, User, Task, Milestone, Deliverable
from app.schemas.phase8 import (
    TaskCreate, TaskUpdate, TaskResponse,
    MilestoneCreate, MilestoneUpdate, MilestoneResponse,
    DeliverableCreate, DeliverableUpdate, DeliverableReview, DeliverableResponse
)
from app.api import deps
from app.modules.projects_v2.router import _user_can_access_project

router = APIRouter()

def get_project_and_verify_access(db: Session, project_id: int, current_user: User):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    if not _user_can_access_project(db, current_user, project):
        raise HTTPException(status_code=403, detail="Not authorized")
    return project

# --- TASKS ---
@router.get("/tasks", response_model=List[TaskResponse])
def get_tasks(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    get_project_and_verify_access(db, project_id, current_user)
    return db.query(Task).filter(Task.project_id == project_id).all()

@router.post("/tasks", response_model=TaskResponse)
def create_task(task_in: TaskCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    project = get_project_and_verify_access(db, task_in.project_id, current_user)
    
    if task_in.assigned_user_id:
        assigned_user = db.query(User).filter(User.id == task_in.assigned_user_id).first()
        if not assigned_user or (not assigned_user.is_admin and assigned_user.company_id != project.company_id):
            raise HTTPException(status_code=400, detail="Invalid user assignment")
            
    task = Task(**task_in.model_dump(), company_id=project.company_id, creator_id=current_user.id)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task

@router.patch("/tasks/{task_id}", response_model=TaskResponse)
def update_task(task_id: int, task_in: TaskUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_projects)):
    task = db.query(Task).filter(Task.id == task_id).first()
    if not task: raise HTTPException(status_code=404, detail="Task not found")
    get_project_and_verify_access(db, task.project_id, current_user)
    
    # Clients can only update status
    if not current_user.is_admin:
        update_data = task_in.model_dump(exclude_unset=True)
        if any(k != "status" for k in update_data.keys()):
            raise HTTPException(status_code=403, detail="Clients can only update task status")
    else:
        if task_in.assigned_user_id:
            assigned_user = db.query(User).filter(User.id == task_in.assigned_user_id).first()
            if not assigned_user or (not assigned_user.is_admin and assigned_user.company_id != task.company_id):
                raise HTTPException(status_code=400, detail="Invalid user assignment")
                
    for field, value in task_in.model_dump(exclude_unset=True).items():
        setattr(task, field, value)
        
    db.commit()
    db.refresh(task)
    return task

# --- MILESTONES ---
@router.get("/milestones", response_model=List[MilestoneResponse])
def get_milestones(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    get_project_and_verify_access(db, project_id, current_user)
    return db.query(Milestone).filter(Milestone.project_id == project_id).order_by(Milestone.display_order).all()

@router.post("/milestones", response_model=MilestoneResponse)
def create_milestone(milestone_in: MilestoneCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    project = get_project_and_verify_access(db, milestone_in.project_id, current_user)
    milestone = Milestone(**milestone_in.model_dump(), company_id=project.company_id)
    db.add(milestone)
    db.commit()
    db.refresh(milestone)
    return milestone

@router.patch("/milestones/{milestone_id}", response_model=MilestoneResponse)
def update_milestone(milestone_id: int, milestone_in: MilestoneUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    milestone = db.query(Milestone).filter(Milestone.id == milestone_id).first()
    if not milestone: raise HTTPException(status_code=404, detail="Milestone not found")
    
    for field, value in milestone_in.model_dump(exclude_unset=True).items():
        setattr(milestone, field, value)
        
    db.commit()
    db.refresh(milestone)
    return milestone

# --- DELIVERABLES ---
@router.get("/deliverables", response_model=List[DeliverableResponse])
def get_deliverables(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_active_user)):
    get_project_and_verify_access(db, project_id, current_user)
    return db.query(Deliverable).filter(Deliverable.project_id == project_id).all()

@router.post("/deliverables", response_model=DeliverableResponse)
def create_deliverable(deliv_in: DeliverableCreate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    project = get_project_and_verify_access(db, deliv_in.project_id, current_user)
    deliverable = Deliverable(**deliv_in.model_dump(), company_id=project.company_id)
    db.add(deliverable)
    db.commit()
    db.refresh(deliverable)
    return deliverable

@router.patch("/deliverables/{deliv_id}", response_model=DeliverableResponse)
def update_deliverable(deliv_id: int, deliv_in: DeliverableUpdate, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    deliv = db.query(Deliverable).filter(Deliverable.id == deliv_id).first()
    if not deliv: raise HTTPException(status_code=404, detail="Deliverable not found")
    
    if deliv.status in ["approved"]:
        raise HTTPException(status_code=400, detail="Cannot edit approved deliverable")
        
    for field, value in deliv_in.model_dump(exclude_unset=True).items():
        setattr(deliv, field, value)
        
    db.commit()
    db.refresh(deliv)
    return deliv

@router.post("/deliverables/{deliv_id}/submit", response_model=DeliverableResponse)
def submit_deliverable(deliv_id: int, db: Session = Depends(get_db), current_user: User = Depends(deps.get_current_admin)):
    deliv = db.query(Deliverable).filter(Deliverable.id == deliv_id).first()
    if not deliv: raise HTTPException(status_code=404, detail="Deliverable not found")
    if deliv.status not in ["draft", "changes_requested"]:
        raise HTTPException(status_code=400, detail="Can only submit drafts or change requests")
    
    deliv.status = "submitted"
    deliv.submitted_at = datetime.utcnow()
    db.commit()
    db.refresh(deliv)
    return deliv

@router.post("/deliverables/{deliv_id}/review", response_model=DeliverableResponse)
def review_deliverable(deliv_id: int, review_in: DeliverableReview, db: Session = Depends(get_db), current_user: User = Depends(deps.get_active_client_with_projects)):
    deliv = db.query(Deliverable).filter(Deliverable.id == deliv_id).first()
    if not deliv: raise HTTPException(status_code=404, detail="Deliverable not found")
    get_project_and_verify_access(db, deliv.project_id, current_user)
    
    if current_user.is_admin:
        raise HTTPException(status_code=400, detail="Admins cannot client-review their own deliverables")
        
    if deliv.status != "submitted":
        raise HTTPException(status_code=400, detail="Can only review submitted deliverables")
        
    deliv.status = review_in.status
    deliv.review_comments = review_in.review_comments
    deliv.reviewer_id = current_user.id
    deliv.reviewed_at = datetime.utcnow()
    
    db.commit()
    db.refresh(deliv)
    return deliv
