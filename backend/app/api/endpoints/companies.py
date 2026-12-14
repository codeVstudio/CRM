from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import Company, User
from app.schemas.company import CompanyCreate, CompanyUpdate, CompanyResponse
from app.api import deps

router = APIRouter()

@router.get("/me", response_model=CompanyResponse)
def get_my_company(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client),
):
    if not current_user.company_id:
        raise HTTPException(status_code=404, detail="Company profile not found.")
    
    company = db.query(Company).filter(Company.id == current_user.company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")
    return company

@router.post("/", response_model=CompanyResponse)
def create_my_company(
    company_in: CompanyCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client),
):
    if current_user.company_id:
        raise HTTPException(status_code=400, detail="You already belong to a company.")
        
    company = Company(**company_in.model_dump())
    db.add(company)
    db.commit()
    db.refresh(company)
    
    current_user.company_id = company.id
    db.add(current_user)
    db.commit()
    
    return company

@router.patch("/me", response_model=CompanyResponse)
def update_my_company(
    company_in: CompanyUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client),
):
    if not current_user.company_id:
        raise HTTPException(status_code=404, detail="Company profile not found.")
        
    company = db.query(Company).filter(Company.id == current_user.company_id).first()
    
    update_data = company_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(company, field, value)
        
    db.add(company)
    db.commit()
    db.refresh(company)
    return company

@router.get("/", response_model=list[CompanyResponse])
def get_all_companies(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_admin)
):
    return db.query(Company).all()

@router.get("/{company_id}", response_model=CompanyResponse)
def get_company(
    company_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_admin)
):
    company = db.query(Company).filter(Company.id == company_id).first()
    if not company:
        raise HTTPException(status_code=404, detail="Company not found.")
    return company
