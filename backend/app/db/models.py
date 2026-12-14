from sqlalchemy import Column, Integer, String, Boolean, JSON, DateTime, ForeignKey
from sqlalchemy.sql import func
from sqlalchemy.orm import relationship
from app.db.database import Base

class Company(Base):
    __tablename__ = "companies"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    website = Column(String, nullable=True)
    industry = Column(String, nullable=True)
    description = Column(String, nullable=True)
    contact_name = Column(String, nullable=True)
    contact_email = Column(String, nullable=True)
    contact_phone = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    users = relationship("User", back_populates="company")

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    status = Column(String, default="registered", nullable=False) # registered, active, suspended, deactivated
    is_admin = Column(Boolean, default=False, nullable=False)
    modules = Column(JSON, default=list, nullable=False) # list of module names allowed
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    company = relationship("Company", back_populates="users")
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

class ProjectBrief(Base):
    __tablename__ = "project_briefs"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    overview = Column(String, nullable=True)
    service_type = Column(String, nullable=True)
    industry = Column(String, nullable=True)
    target_audience = Column(String, nullable=True)
    features = Column(String, nullable=True)
    tech_stack = Column(String, nullable=True)
    budget = Column(String, nullable=True)
    deadline = Column(String, nullable=True)
    requirements = Column(String, nullable=True)
    
    status = Column(String, default="draft", nullable=False)
    admin_note = Column(String, nullable=True)
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    company = relationship("Company", backref="briefs")
    user = relationship("User", backref="briefs")

class Project(Base):
    __tablename__ = "projects"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    
    status = Column(String, default="planned", nullable=False)
    priority = Column(String, default="medium", nullable=False)
    
    start_date = Column(DateTime(timezone=True), nullable=True)
    deadline = Column(DateTime(timezone=True), nullable=True)
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    brief_id = Column(Integer, ForeignKey("project_briefs.id"), nullable=True, unique=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    company = relationship("Company", backref="projects")
    brief = relationship("ProjectBrief", backref="project", uselist=False)
    user = relationship("User", backref="created_projects")

class Task(Base):
    __tablename__ = "tasks"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(String, nullable=True)
    status = Column(String, default="todo", nullable=False)
    priority = Column(String, default="medium", nullable=False)
    start_date = Column(DateTime(timezone=True), nullable=True)
    due_date = Column(DateTime(timezone=True), nullable=True)
    
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    creator_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    assigned_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", backref="tasks")
    company = relationship("Company", backref="tasks")
    creator = relationship("User", foreign_keys=[creator_id])
    assigned_user = relationship("User", foreign_keys=[assigned_user_id])

class Milestone(Base):
    __tablename__ = "milestones"
    
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    due_date = Column(DateTime(timezone=True), nullable=True)
    status = Column(String, default="pending", nullable=False)
    display_order = Column(Integer, default=0, nullable=False)
    
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", backref="milestones")
    company = relationship("Company", backref="milestones")

class Deliverable(Base):
    __tablename__ = "deliverables"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(String, nullable=True)
    version = Column(String, nullable=True)
    file_metadata = Column(JSON, nullable=True)
    submission_notes = Column(String, nullable=True)
    status = Column(String, default="draft", nullable=False)
    review_comments = Column(String, nullable=True)
    
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    reviewer_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    project = relationship("Project", backref="deliverables")
    company = relationship("Company", backref="deliverables")
    reviewer = relationship("User", foreign_keys=[reviewer_id])

class Message(Base):
    __tablename__ = "messages"
    
    id = Column(Integer, primary_key=True, index=True)
    content = Column(String, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    sender = relationship("User", foreign_keys=[sender_id])
    company = relationship("Company", backref="messages")
    project = relationship("Project", backref="messages")

class FileItem(Base):
    __tablename__ = "file_items"
    
    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, nullable=False)
    file_url = Column(String, nullable=False)
    size_bytes = Column(Integer, nullable=True)
    file_type = Column(String, nullable=True)
    
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    uploaded_by = relationship("User", foreign_keys=[uploaded_by_id])
    company = relationship("Company", backref="files")
    project = relationship("Project", backref="files")

class Proposal(Base):
    __tablename__ = "proposals"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    content = Column(String, nullable=True)
    status = Column(String, default="draft", nullable=False) # draft, sent, accepted, rejected
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    company = relationship("Company", backref="proposals")
    project = relationship("Project", backref="proposals")
    lead = relationship("Lead", backref="proposals")

class Contract(Base):
    __tablename__ = "contracts"
    
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    content = Column(String, nullable=True)
    status = Column(String, default="draft", nullable=False) # draft, sent, signed
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    
    accepted_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    company = relationship("Company", backref="contracts")
    project = relationship("Project", backref="contracts")

class Invoice(Base):
    __tablename__ = "invoices"
    
    id = Column(Integer, primary_key=True, index=True)
    invoice_number = Column(String, nullable=False, unique=True, index=True)
    status = Column(String, default="draft", nullable=False) # draft, sent, paid, overdue
    due_date = Column(DateTime(timezone=True), nullable=True)
    
    subtotal = Column(Integer, default=0, nullable=False) # store in cents
    tax_amount = Column(Integer, default=0, nullable=False)
    total_amount = Column(Integer, default=0, nullable=False)
    line_items = Column(JSON, nullable=True)
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    company = relationship("Company", backref="invoices")
    project = relationship("Project", backref="invoices")

class Payment(Base):
    __tablename__ = "payments"
    
    id = Column(Integer, primary_key=True, index=True)
    amount = Column(Integer, nullable=False) # in cents
    payment_method = Column(String, nullable=True)
    payment_date = Column(DateTime(timezone=True), server_default=func.now())
    
    invoice_id = Column(Integer, ForeignKey("invoices.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    invoice = relationship("Invoice", backref="payments")
    company = relationship("Company", backref="payments")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    
    id = Column(Integer, primary_key=True, index=True)
    action = Column(String, nullable=False)
    entity_type = Column(String, nullable=False)
    entity_id = Column(Integer, nullable=True)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    details = Column(JSON, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    actor = relationship("User", foreign_keys=[actor_id])
    company = relationship("Company")

class CompanySetting(Base):
    __tablename__ = "company_settings"
    
    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False)
    key = Column(String, nullable=False)
    value = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    company = relationship("Company", backref="settings")

class Lead(Base):
    __tablename__ = "leads"
    
    id = Column(Integer, primary_key=True, index=True)
    business_name = Column(String, nullable=False)
    website_url = Column(String, nullable=True, unique=True)
    industry = Column(String, nullable=True)
    description = Column(String, nullable=True)
    contact_details = Column(JSON, nullable=True)
    location = Column(String, nullable=True)
    source = Column(String, nullable=True)
    source_url = Column(String, nullable=True)
    
    research_status = Column(String, default="none")
    acquisition_stage = Column(String, default="new")
    priority = Column(String, default="medium")
    
    lead_score = Column(Integer, nullable=True)
    score_explanation = Column(String, nullable=True)
    
    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)
    notes = Column(String, nullable=True)
    next_follow_up = Column(DateTime(timezone=True), nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    assignee = relationship("User", foreign_keys=[assigned_to])

class ResearchReport(Base):
    __tablename__ = "research_reports"
    
    id = Column(Integer, primary_key=True, index=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=False)
    content = Column(JSON, nullable=False)
    confidence = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    
    lead = relationship("Lead", backref="research_reports")

class Opportunity(Base):
    __tablename__ = "opportunities"
    
    id = Column(Integer, primary_key=True, index=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=False)
    research_report_id = Column(Integer, ForeignKey("research_reports.id"), nullable=True)
    
    title = Column(String, nullable=False)
    description = Column(String, nullable=True)
    potential_service = Column(String, nullable=True)
    evidence = Column(String, nullable=True)
    fit_score = Column(Integer, nullable=True)
    confidence = Column(Integer, nullable=True)
    explanation = Column(String, nullable=True)
    
    status = Column(String, default="new")
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    lead = relationship("Lead", backref="opportunities")
    report = relationship("ResearchReport")

class OutreachDraft(Base):
    __tablename__ = "outreach_drafts"
    
    id = Column(Integer, primary_key=True, index=True)
    lead_id = Column(Integer, ForeignKey("leads.id"), nullable=False)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), nullable=True)
    proposal_id = Column(Integer, ForeignKey("proposals.id"), nullable=True)
    
    channel = Column(String, nullable=False) # e.g. email, linkedin
    recipient_info = Column(String, nullable=False)
    content = Column(String, nullable=False)
    
    status = Column(String, default="draft") # draft, approved, sent, failed
    
    approved_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    sent_at = Column(DateTime(timezone=True), nullable=True)
    provider_reference = Column(String, nullable=True)
    
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())
    
    lead = relationship("Lead", backref="outreach_drafts")
    opportunity = relationship("Opportunity")
    proposal = relationship("Proposal")
    approver = relationship("User", foreign_keys=[approved_by])
