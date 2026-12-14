from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app.db.database import get_db
from app.db.models import ProjectBrief, User, Project
from app.schemas.brief import ProjectBriefCreate, ProjectBriefUpdate, ProjectBriefResponse, ProjectBriefReview
from app.schemas.project import ProjectCreate, ProjectResponse
from app.api import deps

router = APIRouter()

@router.get("/", response_model=List[ProjectBriefResponse])
def get_my_briefs(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_projects),
):
    if current_user.is_admin:
        return db.query(ProjectBrief).all()
        
    if not current_user.company_id:
        return []
    return db.query(ProjectBrief).filter(ProjectBrief.company_id == current_user.company_id).all()

@router.post("/", response_model=ProjectBriefResponse)
def create_brief(
    brief_in: ProjectBriefCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_projects),
):
    if current_user.is_admin:
        raise HTTPException(status_code=400, detail="Admins cannot create client briefs directly.")
    if not current_user.company_id:
        raise HTTPException(status_code=400, detail="User has no associated company. Complete company profile first.")
        
    brief = ProjectBrief(
        **brief_in.model_dump(),
        status="draft",
        company_id=current_user.company_id,
        user_id=current_user.id
    )
    db.add(brief)
    db.commit()
    db.refresh(brief)
    return brief

@router.get("/{brief_id}", response_model=ProjectBriefResponse)
def get_brief(
    brief_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_projects),
):
    brief = db.query(ProjectBrief).filter(ProjectBrief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found.")
        
    if not current_user.is_admin and brief.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized to view this brief.")
        
    return brief

@router.patch("/{brief_id}", response_model=ProjectBriefResponse)
def update_brief(
    brief_id: int,
    brief_in: ProjectBriefUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_projects),
):
    brief = db.query(ProjectBrief).filter(ProjectBrief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found.")
        
    if not current_user.is_admin and brief.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized to update this brief.")
        
    if not current_user.is_admin and brief.status not in ["draft", "rejected"]:
        raise HTTPException(status_code=400, detail="Cannot update a brief that is already submitted or approved.")
        
    update_data = brief_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(brief, field, value)
        
    db.commit()
    db.refresh(brief)
    return brief

@router.post("/{brief_id}/submit", response_model=ProjectBriefResponse)
def submit_brief(
    brief_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_projects),
):
    brief = db.query(ProjectBrief).filter(ProjectBrief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found.")
        
    if not current_user.is_admin and brief.company_id != current_user.company_id:
        raise HTTPException(status_code=403, detail="Not authorized.")
        
    if brief.status not in ["draft", "rejected"]:
        raise HTTPException(status_code=400, detail="Only draft or rejected briefs can be submitted.")
        
    brief.status = "submitted"
    db.commit()
    db.refresh(brief)
    return brief

# Admin-only endpoints for review and conversion
@router.patch("/{brief_id}/review", response_model=ProjectBriefResponse)
def review_brief(
    brief_id: int,
    review_in: ProjectBriefReview,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_admin),
):
    brief = db.query(ProjectBrief).filter(ProjectBrief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found.")
        
    if review_in.status == "converted":
        raise HTTPException(status_code=400, detail="Use the conversion endpoint to mark as converted.")
        
    brief.status = review_in.status
    if review_in.admin_note is not None:
        brief.admin_note = review_in.admin_note
        
    db.commit()
    db.refresh(brief)
    return brief

@router.post("/{brief_id}/convert", response_model=ProjectResponse)
def convert_brief_to_project(
    brief_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_admin),
):
    brief = db.query(ProjectBrief).filter(ProjectBrief.id == brief_id).first()
    if not brief:
        raise HTTPException(status_code=404, detail="Brief not found.")
        
    if brief.status != "approved":
        raise HTTPException(status_code=400, detail="Only approved briefs can be converted.")
        
    # Check for existing project
    existing = db.query(Project).filter(Project.brief_id == brief.id).first()
    if existing:
        raise HTTPException(status_code=400, detail="Brief has already been converted to a project.")
        
    try:
        project = Project(
            name=brief.title,
            description=brief.overview,
            status="planned",
            priority="medium",
            company_id=brief.company_id,
            brief_id=brief.id,
            user_id=current_user.id
        )
        db.add(project)
        
        brief.status = "converted"
        
        db.commit()
        db.refresh(project)
        return project
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Failed to convert brief to project. Database transaction rolled back.")
