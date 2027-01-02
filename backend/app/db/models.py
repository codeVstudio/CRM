from sqlalchemy import Column, Integer, BigInteger, String, Boolean, JSON, DateTime, ForeignKey, Float, UniqueConstraint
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
    gstin = Column(String, nullable=True)
    segment = Column(String, nullable=True)
    tags = Column(JSON, default=list, nullable=True)
    custom_fields = Column(JSON, default=dict, nullable=True)
    status = Column(String, default="active", nullable=True)
    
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
    role = Column(String, default="user", nullable=False) # role slug (super_admin, admin, hr, hr_manager, developer, intern, employee, user, or custom)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=True, index=True)
    designation = Column(String, nullable=True)
    department = Column(String, nullable=True)
    permissions_version = Column(Integer, default=1, nullable=False)
    modules = Column(JSON, default=list, nullable=False) # legacy module list preserved for backward compatibility
    phone = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True)
    github_username = Column(String, nullable=True)
    capacity_hours_per_week = Column(Integer, default=40, nullable=False)
    hourly_rate = Column(Integer, default=2500, nullable=False)
    two_factor_enabled = Column(Boolean, default=False, nullable=False)
    totp_secret_encrypted = Column(String, nullable=True)
    totp_pending_secret_encrypted = Column(String, nullable=True)
    totp_verified_at = Column(DateTime(timezone=True), nullable=True)
    reset_token = Column(String, nullable=True)
    reset_token_expires = Column(DateTime(timezone=True), nullable=True)
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    company = relationship("Company", back_populates="users")
    role_ref = relationship("Role", back_populates="users", foreign_keys=[role_id])
    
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
    share_token = Column(String, unique=True, nullable=True, index=True)
    currency = Column(String, default="INR", nullable=True)
    goals = Column(String, nullable=True)
    
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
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
    health = Column(String, default="on_track", nullable=True)
    budget = Column(Integer, default=0, nullable=True)
    actual_cost = Column(Integer, default=0, nullable=True)
    currency = Column(String, default="INR", nullable=True)
    github_repo = Column(String, nullable=True)
    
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
    reminder_at = Column(DateTime(timezone=True), nullable=True)
    recurrence = Column(String, nullable=True)
    
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    deal_id = Column(Integer, nullable=True)
    parent_task_id = Column(Integer, ForeignKey("tasks.id", ondelete="CASCADE"), nullable=True, index=True)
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
    amount = Column(Integer, default=0, nullable=True)
    approved_by_client = Column(Boolean, default=False, nullable=True)
    approved_at = Column(DateTime(timezone=True), nullable=True)
    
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
    file_size = Column(BigInteger, nullable=True)
    file_type = Column(String, nullable=True)
    mime_type = Column(String, nullable=True)
    folder = Column(String, default="General", nullable=True)
    folder_path = Column(String, nullable=True)
    storage_provider = Column(String, default="nextcloud", nullable=False, server_default="nextcloud")
    access_level = Column(String, default="team", nullable=True)
    
    uploaded_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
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
    version = Column(Integer, default=1, nullable=True)
    currency = Column(String, default="INR", nullable=True)
    line_items = Column(JSON, default=list, nullable=True)
    milestones = Column(JSON, default=list, nullable=True)
    total_amount = Column(Integer, default=0, nullable=True)
    share_token = Column(String, unique=True, nullable=True, index=True)
    signed_by = Column(String, nullable=True)
    signed_at = Column(DateTime(timezone=True), nullable=True)
    deal_id = Column(Integer, nullable=True)
    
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
    version = Column(Integer, default=1, nullable=True)
    renewal_date = Column(DateTime(timezone=True), nullable=True)
    signed_by = Column(String, nullable=True)
    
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
    
    subtotal = Column(Integer, default=0, nullable=False) # store in smallest unit or whole INR
    tax_rate = Column(Float, default=18.0, nullable=True)
    tax_amount = Column(Integer, default=0, nullable=False)
    total_amount = Column(Integer, default=0, nullable=False)
    currency = Column(String, default="INR", nullable=True)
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
    score_breakdown = Column(JSON, default=list, nullable=True)
    contact_name = Column(String, nullable=True)
    email = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    utm_source = Column(String, nullable=True)
    utm_medium = Column(String, nullable=True)
    utm_campaign = Column(String, nullable=True)
    estimated_value = Column(Integer, default=0, nullable=True)
    converted_company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    converted_deal_id = Column(Integer, nullable=True)
    custom_fields = Column(JSON, default=dict, nullable=True)
    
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


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    token = Column(String, unique=True, nullable=False, index=True)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    revoked = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ApiKey(Base):
    __tablename__ = "api_keys"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    key_prefix = Column(String, nullable=False)
    key_hash = Column(String, unique=True, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    last_used_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False, index=True)  # appearance, finance, scoring, general
    key = Column(String, unique=True, nullable=False, index=True)
    value = Column(JSON, nullable=True)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), server_default=func.now())


class PipelineStage(Base):
    __tablename__ = "pipeline_stages"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    slug = Column(String, unique=True, nullable=False)
    order_index = Column(Integer, default=0, nullable=False)
    probability = Column(Integer, default=20, nullable=False)
    color = Column(String, default="#0066FF", nullable=False)
    max_age_days = Column(Integer, default=14, nullable=False)
    is_won = Column(Boolean, default=False, nullable=False)
    is_lost = Column(Boolean, default=False, nullable=False)


class LeadScoringRule(Base):
    __tablename__ = "lead_scoring_rules"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    field = Column(String, nullable=False)
    operator = Column(String, default="exists", nullable=False)  # exists, contains, gte
    value = Column(String, nullable=True)
    points = Column(Integer, default=10, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)


class CustomFieldDefinition(Base):
    __tablename__ = "custom_field_definitions"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String, nullable=False, index=True)  # lead, company, contact, deal, project
    name = Column(String, nullable=False)
    label = Column(String, nullable=False)
    field_type = Column(String, default="text", nullable=False)
    options = Column(JSON, default=list, nullable=True)
    required = Column(Boolean, default=False, nullable=False)


class SavedView(Base):
    __tablename__ = "saved_views"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    filters = Column(JSON, default=dict, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Contact(Base):
    __tablename__ = "contacts"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    phone = Column(String, nullable=True)
    title = Column(String, nullable=True)
    is_primary = Column(Boolean, default=False, nullable=False)
    tags = Column(JSON, default=list, nullable=False)
    segment = Column(String, nullable=True)
    custom_fields = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    company = relationship("Company", backref="contacts")


class Deal(Base):
    __tablename__ = "deals"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True, index=True)
    contact_id = Column(Integer, ForeignKey("contacts.id"), nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    stage = Column(String, default="discovery", nullable=False, index=True)
    value = Column(Integer, default=0, nullable=False)
    currency = Column(String, default="INR", nullable=False)
    probability = Column(Integer, default=25, nullable=False)
    expected_close_date = Column(DateTime(timezone=True), nullable=True)
    win_loss_reason = Column(String, nullable=True)
    stage_entered_at = Column(DateTime(timezone=True), server_default=func.now())
    last_activity_at = Column(DateTime(timezone=True), server_default=func.now())
    custom_fields = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    company = relationship("Company", backref="deals")
    contact = relationship("Contact", backref="deals")
    owner = relationship("User", foreign_keys=[owner_id])


class Activity(Base):
    __tablename__ = "activities"

    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String, nullable=False, index=True)  # company, deal, lead, project
    entity_id = Column(Integer, nullable=False, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True, index=True)
    activity_type = Column(String, default="note", nullable=False)  # call, email, meeting, note, system
    subject = Column(String, nullable=False)
    body = Column(String, nullable=True)
    mentions = Column(JSON, default=list, nullable=False)
    attachments = Column(JSON, default=list, nullable=False)
    actor_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    occurred_at = Column(DateTime(timezone=True), server_default=func.now())

    actor = relationship("User", foreign_keys=[actor_id])


class TimeEntry(Base):
    __tablename__ = "time_entries"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=False, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    hours = Column(Float, nullable=False)
    billable = Column(Boolean, default=True, nullable=False)
    notes = Column(String, nullable=True)
    logged_date = Column(DateTime(timezone=True), server_default=func.now())

    project = relationship("Project", backref="time_entries")
    user = relationship("User", foreign_keys=[user_id])


class Retainer(Base):
    __tablename__ = "retainers"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, index=True)
    title = Column(String, nullable=False)
    amount = Column(Integer, nullable=False)
    currency = Column(String, default="INR", nullable=False)
    billing_cycle = Column(String, default="monthly", nullable=False)  # monthly, quarterly, annual
    next_invoice_date = Column(DateTime(timezone=True), nullable=True)
    status = Column(String, default="active", nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    company = relationship("Company", backref="retainers")


class Expense(Base):
    __tablename__ = "expenses"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    category = Column(String, nullable=False)
    description = Column(String, nullable=False)
    amount = Column(Integer, nullable=False)
    currency = Column(String, default="INR", nullable=False)
    incurred_at = Column(DateTime(timezone=True), server_default=func.now())


class RetentionRecord(Base):
    __tablename__ = "retention_records"

    id = Column(Integer, primary_key=True, index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=False, index=True)
    contract_id = Column(Integer, ForeignKey("contracts.id"), nullable=True)
    kind = Column(String, default="renewal", nullable=False)  # renewal, maintenance, upsell, nps
    title = Column(String, nullable=False)
    renewal_date = Column(DateTime(timezone=True), nullable=True)
    arr_value = Column(Integer, default=0, nullable=False)
    nps_score = Column(Integer, nullable=True)
    feedback = Column(String, nullable=True)
    status = Column(String, default="upcoming", nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    company = relationship("Company", backref="retention_records")


class CalendarEvent(Base):
    __tablename__ = "calendar_events"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    event_type = Column(String, default="meeting", nullable=False)
    start_at = Column(DateTime(timezone=True), nullable=False)
    end_at = Column(DateTime(timezone=True), nullable=True)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    project_id = Column(Integer, ForeignKey("projects.id"), nullable=True)
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    external_id = Column(String, nullable=True)  # Google Calendar stub ID
    notes = Column(String, nullable=True)


class AutomationWorkflow(Base):
    __tablename__ = "automation_workflows"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    trigger_event = Column(String, nullable=False)
    conditions = Column(JSON, default=list, nullable=False)
    actions = Column(JSON, default=list, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    run_count = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class AutomationRun(Base):
    __tablename__ = "automation_runs"

    id = Column(Integer, primary_key=True, index=True)
    workflow_id = Column(Integer, ForeignKey("automation_workflows.id"), nullable=False)
    status = Column(String, default="success", nullable=False)
    payload = Column(JSON, default=dict, nullable=False)
    executed_at = Column(DateTime(timezone=True), server_default=func.now())


class EmailTemplate(Base):
    __tablename__ = "email_templates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    subject = Column(String, nullable=False)
    body = Column(String, nullable=False)
    category = Column(String, default="sales", nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class EmailSequence(Base):
    __tablename__ = "email_sequences"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    steps = Column(JSON, default=list, nullable=False)
    sent_count = Column(Integer, default=0, nullable=False)
    open_count = Column(Integer, default=0, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String, nullable=False)
    body = Column(String, nullable=False)
    category = Column(String, default="system", nullable=False)
    link = Column(String, nullable=True)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    in_app = Column(Boolean, default=True, nullable=False)
    email_digest = Column(Boolean, default=True, nullable=False)
    deal_alerts = Column(Boolean, default=True, nullable=False)
    invoice_alerts = Column(Boolean, default=True, nullable=False)


class SavedReport(Base):
    __tablename__ = "saved_reports"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    report_type = Column(String, nullable=False)
    config = Column(JSON, default=dict, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


# ==============================================================================
# HR WORKSPACE MODELS
# ==============================================================================

class HrCandidate(Base):
    __tablename__ = "hr_candidates"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    phone = Column(String, nullable=True)
    position = Column(String, nullable=False)
    stage = Column(String, default="applied", nullable=False)  # applied, screening, interview, offered, hired, rejected
    interview_at = Column(DateTime(timezone=True), nullable=True)
    feedback = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class HrProfile(Base):
    __tablename__ = "hr_profiles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    person_type = Column(String, nullable=False, default="employee")  # employee, intern
    full_name = Column(String, nullable=False)
    email = Column(String, nullable=False, index=True)
    phone = Column(String, nullable=True)
    department = Column(String, nullable=True)
    designation = Column(String, nullable=True)
    github_username = Column(String, nullable=True)
    github_repo = Column(String, nullable=True)
    status = Column(String, default="active", nullable=False)  # active, onboarding, completed, inactive
    mentor_name = Column(String, nullable=True)
    assigned_project = Column(String, nullable=True)
    team_name = Column(String, nullable=True, index=True)
    start_date = Column(String, nullable=True)
    end_date = Column(String, nullable=True)
    history = Column(JSON, default=list, nullable=True)
    notes = Column(String, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class HrOnboardingItem(Base):
    __tablename__ = "hr_onboarding_items"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("hr_profiles.id"), nullable=False, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id", ondelete="SET NULL"), nullable=True, index=True)
    title = Column(String, nullable=False)
    task_type = Column(String, default="task", nullable=False)  # task, document, orientation
    status = Column(String, default="pending", nullable=False)  # pending, in_progress, completed
    document_submitted = Column(Boolean, default=False, nullable=False)
    due_date = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class HrAttendanceRecord(Base):
    __tablename__ = "hr_attendance"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("hr_profiles.id"), nullable=False, index=True)
    attendance_date = Column(String, nullable=False, index=True)  # YYYY-MM-DD
    status = Column(String, default="present", nullable=False)  # present, absent, late, half_day, leave
    check_in = Column(String, nullable=True)
    check_out = Column(String, nullable=True)
    notes = Column(String, nullable=True)
    recorded_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class HrLeaveRequest(Base):
    __tablename__ = "hr_leave_requests"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("hr_profiles.id"), nullable=False, index=True)
    leave_type = Column(String, default="casual", nullable=False)  # casual, sick, paid, unpaid
    start_date = Column(String, nullable=False)
    end_date = Column(String, nullable=False)
    days = Column(Integer, default=1, nullable=False)
    reason = Column(String, nullable=True)
    status = Column(String, default="pending", nullable=False)  # pending, approved, rejected
    reviewed_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class HrEvaluation(Base):
    __tablename__ = "hr_evaluations"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("hr_profiles.id"), nullable=False, index=True)
    evaluation_type = Column(String, default="employee", nullable=False)  # employee, intern
    period = Column(String, nullable=False)
    rating = Column(Integer, default=3, nullable=False)  # 1-5
    feedback = Column(String, nullable=True)
    status = Column(String, default="draft", nullable=False)  # draft, completed
    evaluator_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class HrInternshipProgress(Base):
    __tablename__ = "hr_internship_progress"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("hr_profiles.id"), nullable=False, index=True)
    milestone_title = Column(String, nullable=False)
    task_completion_pct = Column(Integer, default=0, nullable=False)
    mentor_feedback = Column(String, nullable=True)
    status = Column(String, default="in_progress", nullable=False)  # pending, in_progress, completed
    review_date = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class HrHoliday(Base):
    __tablename__ = "hr_holidays"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    holiday_date = Column(String, nullable=False, index=True)  # YYYY-MM-DD
    holiday_type = Column(String, default="company", nullable=False)  # national, company, optional
    description = Column(String, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class HrLearningResource(Base):
    __tablename__ = "hr_learning_resources"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    category = Column(String, default="onboarding", nullable=False)  # onboarding, coding, git, policy, tool
    url = Column(String, nullable=True)
    description = Column(String, nullable=True)
    audience = Column(String, default="all", nullable=False)  # all, intern, employee
    is_published = Column(Boolean, default=True, nullable=False)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class HrOffboardingRecord(Base):
    __tablename__ = "hr_offboarding_records"

    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("hr_profiles.id"), nullable=False, index=True)
    exit_date = Column(String, nullable=True)  # YYYY-MM-DD
    reason = Column(String, nullable=True)
    checklist_json = Column(JSON, default=list, nullable=False)
    access_revoked = Column(Boolean, default=False, nullable=False)
    final_evaluation_signed = Column(Boolean, default=False, nullable=False)
    certificate_issued = Column(Boolean, default=False, nullable=False)
    certificate_issued_at = Column(DateTime(timezone=True), nullable=True)
    status = Column(String, default="initiated", nullable=False)  # initiated, in_progress, completed
    notes = Column(String, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class Role(Base):
    __tablename__ = "roles"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String, unique=True, index=True, nullable=False)
    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    is_system = Column(Boolean, default=False, nullable=False)
    hierarchy_level = Column(Integer, default=20, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    users = relationship("User", back_populates="role_ref", foreign_keys="User.role_id")
    role_permissions = relationship("RolePermission", back_populates="role", cascade="all, delete-orphan")


class Permission(Base):
    __tablename__ = "permissions"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String, unique=True, index=True, nullable=False)  # e.g. "hr-employees.view"
    module_key = Column(String, index=True, nullable=False)
    action = Column(String, nullable=False)
    label = Column(String, nullable=False)
    description = Column(String, nullable=True)
    is_sensitive = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class RolePermission(Base):
    __tablename__ = "role_permissions"
    __table_args__ = (UniqueConstraint("role_id", "permission_id", name="uq_role_permission"),)

    id = Column(Integer, primary_key=True, index=True)
    role_id = Column(Integer, ForeignKey("roles.id", ondelete="CASCADE"), nullable=False, index=True)
    permission_id = Column(Integer, ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False, index=True)

    role = relationship("Role", back_populates="role_permissions")
    permission = relationship("Permission")


class UserModuleAccess(Base):
    __tablename__ = "user_module_access"
    __table_args__ = (UniqueConstraint("user_id", "module_key", name="uq_user_module_access"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    module_key = Column(String, nullable=False, index=True)
    enabled = Column(Boolean, default=True, nullable=False)


class UserPermissionOverride(Base):
    __tablename__ = "user_permission_overrides"
    __table_args__ = (UniqueConstraint("user_id", "permission_id", name="uq_user_permission_override"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    permission_id = Column(Integer, ForeignKey("permissions.id", ondelete="CASCADE"), nullable=False, index=True)
    effect = Column(String, nullable=False)  # "allow" or "deny"

    permission = relationship("Permission")


# ==============================================================================
# DAILY WORK LOGS & GITHUB VERIFICATION
# ==============================================================================

class DailyWorkLog(Base):
    __tablename__ = "daily_work_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    log_date = Column(String, nullable=False, index=True)  # YYYY-MM-DD
    summary_today = Column(String, nullable=False)
    blockers = Column(String, nullable=True)
    plan_tomorrow = Column(String, nullable=True)
    github_commits_count = Column(Integer, default=0, nullable=False)
    github_commits_json = Column(JSON, default=list, nullable=False)
    github_repo = Column(String, nullable=True)
    is_commit_verified = Column(Boolean, default=False, nullable=False)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True, index=True)
    start_time = Column(String, nullable=True)
    end_time = Column(String, nullable=True)
    duration_hours = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", foreign_keys=[user_id])
    task = relationship("Task", foreign_keys=[task_id])


# ==============================================================================
# TEAM MESSENGER (WhatsApp-style DMs & Group Threads)
# ==============================================================================

class WorkspaceMessage(Base):
    __tablename__ = "workspace_messages"

    id = Column(Integer, primary_key=True, index=True)
    thread_key = Column(String, nullable=False, index=True)  # "dm:{min}:{max}" | "group:all-team" | "group:interns"
    channel_id = Column(String, default="general", nullable=False, index=True)
    sender_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    recipient_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    content = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    sender = relationship("User", foreign_keys=[sender_id])
    recipient = relationship("User", foreign_keys=[recipient_id])


class MessageReadState(Base):
    __tablename__ = "message_read_states"
    __table_args__ = (UniqueConstraint("user_id", "thread_key", name="uq_message_read_state_user_thread"),)

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    thread_key = Column(String, nullable=False, index=True)
    last_read_at = Column(DateTime(timezone=True), nullable=True)
    is_favorite = Column(Boolean, default=False, nullable=False)
