from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    User,
    Deal,
    Task,
    Invoice,
    Payment,
    Lead,
    Company,
    Project,
    CalendarEvent,
    Notification,
    HrProfile,
    HrCandidate,
    HrOnboardingItem,
    HrAttendanceRecord,
    HrLeaveRequest,
    HrEvaluation,
    HrInternshipProgress,
)
from app.api import deps
from app.modules.hr.onboarding_sync import sync_onboarding_items_for_user
from app.shared.rbac import resolve_user_role

router = APIRouter()


@router.get("/pulse")
def get_pulse_feed(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    now = datetime.now(timezone.utc)
    today = now.strftime("%Y-%m-%d")
    role = resolve_user_role(current_user)
    greeting_name = (current_user.name or "Studio").split(" ")[0]

    # ==========================================================================
    # 1. SUPER ADMIN — Company-wide management Pulse
    # ==========================================================================
    if role == "super_admin":
        items: list[dict] = []

        deals = db.query(Deal).filter(Deal.stage.notin_(["won", "lost"])).order_by(Deal.value.desc()).limit(4).all()
        for d in deals:
            entered = d.stage_entered_at or d.created_at or now
            if entered.tzinfo is None:
                entered = entered.replace(tzinfo=timezone.utc)
            age_days = max(0, (now - entered).days)
            act = d.last_activity_at or d.created_at or now
            if act.tzinfo is None:
                act = act.replace(tzinfo=timezone.utc)
            recency_days = max(0, (now - act).days)
            health = max(15, min(100, 95 - recency_days * 4 - age_days * 2))
            comp = db.query(Company).filter(Company.id == d.company_id).first() if d.company_id else None
            items.append({
                "id": f"deal-{d.id}",
                "category": "at_risk" if health < 65 else "followup",
                "title": d.title,
                "client": comp.name if comp else "Prospect",
                "client_id": d.company_id or 0,
                "meta": f"₹{d.value:,} · Stage: {d.stage.title()} ({age_days}d)",
                "health_score": health,
                "next_best_action": "Send walkthrough & milestone split" if d.stage == "proposal" else "Schedule scoping call",
                "action_label": "Open Pipeline",
                "target_path": "/deals",
            })

        invoices = db.query(Invoice).filter(Invoice.status.in_(["sent", "overdue"])).limit(3).all()
        for inv in invoices:
            comp = db.query(Company).filter(Company.id == inv.company_id).first()
            items.append({
                "id": f"inv-{inv.id}",
                "category": "invoice",
                "title": f"Invoice {inv.invoice_number} ({inv.status})",
                "client": comp.name if comp else "Client",
                "client_id": inv.company_id,
                "meta": f"₹{inv.total_amount:,}",
                "health_score": 55 if inv.status == "overdue" else 82,
                "next_best_action": "Send payment reminder with NEFT/UPI details",
                "action_label": "View Finance",
                "target_path": "/finance",
            })

        leads = db.query(Lead).filter(Lead.acquisition_stage == "new").order_by(Lead.created_at.desc()).limit(3).all()
        for l in leads:
            items.append({
                "id": f"lead-{l.id}",
                "category": "new_lead",
                "title": f"New lead: {l.business_name}",
                "client": l.source or "Inbound",
                "client_id": l.converted_company_id or 0,
                "meta": f"Score: {l.lead_score or 50} · ₹{(l.estimated_value or 0):,}",
                "health_score": l.lead_score or 75,
                "next_best_action": "Review lead score & reach out",
                "action_label": "Open Leads",
                "target_path": "/leads",
            })

        tasks = db.query(Task).filter(Task.status != "done").order_by(Task.due_date.asc()).limit(3).all()
        for t in tasks:
            items.append({
                "id": f"task-{t.id}",
                "category": "overdue",
                "title": t.title,
                "client": f"Priority: {t.priority.title()}",
                "client_id": t.company_id or 0,
                "meta": t.due_date.strftime("%d %b") if t.due_date else "No due date",
                "next_best_action": "Complete or reassign task",
                "action_label": "Open Tasks",
                "target_path": "/tasks",
            })

        pending_leaves = db.query(HrLeaveRequest).filter(HrLeaveRequest.status == "pending").count()
        today_att = db.query(HrAttendanceRecord).filter(HrAttendanceRecord.attendance_date == today).all()
        revenue_collected = sum(p.amount for p in db.query(Payment).all())
        capacity_hours = sum(u.capacity_hours_per_week or 0 for u in db.query(User).all())

        return {
            "role": "super_admin",
            "greeting_name": greeting_name,
            "items": items[:10],
            "summary": {
                "open_deals": db.query(Deal).filter(Deal.stage.notin_(["won", "lost"])).count(),
                "open_tasks": db.query(Task).filter(Task.status != "done").count(),
                "pending_invoices": db.query(Invoice).filter(Invoice.status.in_(["sent", "overdue"])).count(),
                "new_leads": db.query(Lead).filter(Lead.acquisition_stage == "new").count(),
                "total_employees": db.query(HrProfile).filter(HrProfile.person_type == "employee").count(),
                "total_interns": db.query(HrProfile).filter(HrProfile.person_type == "intern").count(),
                "active_projects": db.query(Project).filter(Project.status == "active").count(),
                "pending_candidates": db.query(HrCandidate).filter(HrCandidate.stage.in_(["applied", "screening", "interview"])).count(),
                "pending_leaves": pending_leaves,
                "today_present": sum(1 for a in today_att if a.status == "present"),
                "revenue_collected": revenue_collected,
                "total_capacity_hours": capacity_hours,
            },
        }

    # ==========================================================================
    # 2. HR — Dedicated HR Operations Pulse (NO finance/sales/admin data)
    # ==========================================================================
    if role == "hr":
        items = []
        today_att = db.query(HrAttendanceRecord).filter(HrAttendanceRecord.attendance_date == today).all()
        pending_leaves = db.query(HrLeaveRequest).filter(HrLeaveRequest.status == "pending").order_by(HrLeaveRequest.created_at.desc()).limit(4).all()
        profile_names = {p.id: p.full_name for p in db.query(HrProfile.id, HrProfile.full_name).all()}

        for lv in pending_leaves:
            items.append({
                "id": f"leave-{lv.id}",
                "category": "leave",
                "title": f"Leave request: {profile_names.get(lv.profile_id, 'Staff')}",
                "client": lv.leave_type.title(),
                "client_id": lv.profile_id,
                "meta": f"{lv.start_date} → {lv.end_date} ({lv.days}d)",
                "next_best_action": "Review and approve or reject leave request",
                "action_label": "Open Leave",
                "target_path": "/hr/leave",
            })

        candidates = db.query(HrCandidate).filter(HrCandidate.stage.in_(["applied", "screening", "interview"])).order_by(HrCandidate.created_at.desc()).limit(4).all()
        for c in candidates:
            items.append({
                "id": f"cand-{c.id}",
                "category": "recruitment",
                "title": f"Candidate: {c.name}",
                "client": c.position,
                "client_id": c.id,
                "meta": f"Stage: {c.stage.title()}",
                "next_best_action": "Update interview schedule or record feedback",
                "action_label": "Open Recruitment",
                "target_path": "/hr/recruitment",
            })

        onboarding_pending = db.query(HrOnboardingItem).filter(HrOnboardingItem.status != "completed").limit(3).all()
        for ob in onboarding_pending:
            items.append({
                "id": f"ob-{ob.id}",
                "category": "onboarding",
                "title": f"Task: {ob.title}",
                "client": profile_names.get(ob.profile_id, "Assignee"),
                "client_id": ob.profile_id,
                "meta": ob.due_date or "No due date",
                "next_best_action": "Verify task completion status",
                "action_label": "Open Task Management",
                "target_path": "/hr/task-management",
            })

        prog_rows = db.query(HrInternshipProgress).all()
        avg_prog = round(sum(r.task_completion_pct for r in prog_rows) / len(prog_rows)) if prog_rows else 0
        hr_notifications = (
            db.query(Notification)
            .filter(Notification.user_id == current_user.id)
            .order_by(Notification.created_at.desc())
            .limit(5)
            .all()
        )

        return {
            "role": "hr",
            "greeting_name": greeting_name,
            "items": items[:10],
            "summary": {
                "total_employees": db.query(HrProfile).filter(HrProfile.person_type == "employee").count(),
                "total_interns": db.query(HrProfile).filter(HrProfile.person_type == "intern").count(),
                "active_people": db.query(HrProfile).filter(HrProfile.status == "active").count(),
                "pending_candidates": db.query(HrCandidate).filter(HrCandidate.stage.in_(["applied", "screening", "interview"])).count(),
                "upcoming_interviews": db.query(HrCandidate).filter(HrCandidate.stage == "interview").count(),
                "today_present": sum(1 for a in today_att if a.status == "present"),
                "today_absent": sum(1 for a in today_att if a.status == "absent"),
                "today_late": sum(1 for a in today_att if a.status == "late"),
                "pending_leaves": db.query(HrLeaveRequest).filter(HrLeaveRequest.status == "pending").count(),
                "pending_onboarding": db.query(HrOnboardingItem).filter(HrOnboardingItem.status != "completed").count(),
                "pending_evaluations": db.query(HrEvaluation).filter(HrEvaluation.status == "draft").count(),
                "avg_internship_progress_pct": avg_prog,
            },
            "notifications": [
                {"id": n.id, "title": n.title, "body": n.body, "is_read": n.is_read, "created_at": n.created_at}
                for n in hr_notifications
            ],
        }

    # ==========================================================================
    # 3. USER — Personal Dashboard (strictly scoped to authenticated user)
    # ==========================================================================
    own_profile = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
    person_type = own_profile.person_type if own_profile else None
    if own_profile:
        sync_onboarding_items_for_user(db, current_user, own_profile)

    my_tasks = (
        db.query(Task)
        .filter(Task.assigned_user_id == current_user.id)
        .order_by(Task.due_date.asc())
        .limit(10)
        .all()
    )
    task_project_ids = [t.project_id for t in my_tasks if t.project_id]
    if current_user.company_id:
        my_projects = (
            db.query(Project)
            .filter(
                (Project.company_id == current_user.company_id)
                | (Project.user_id == current_user.id)
                | (Project.id.in_(task_project_ids) if task_project_ids else False)
            )
            .order_by(Project.created_at.desc())
            .limit(6)
            .all()
        )
    elif task_project_ids:
        my_projects = (
            db.query(Project)
            .filter((Project.user_id == current_user.id) | (Project.id.in_(task_project_ids)))
            .order_by(Project.created_at.desc())
            .limit(6)
            .all()
        )
    else:
        my_projects = (
            db.query(Project)
            .filter(Project.user_id == current_user.id)
            .order_by(Project.created_at.desc())
            .limit(6)
            .all()
        )

    my_attendance = (
        db.query(HrAttendanceRecord)
        .filter(HrAttendanceRecord.profile_id == own_profile.id)
        .order_by(HrAttendanceRecord.attendance_date.desc())
        .limit(10)
        .all()
        if own_profile
        else []
    )
    today_record = next((a for a in my_attendance if a.attendance_date == today), None)

    my_leaves = (
        db.query(HrLeaveRequest)
        .filter(HrLeaveRequest.profile_id == own_profile.id)
        .order_by(HrLeaveRequest.created_at.desc())
        .limit(10)
        .all()
        if own_profile
        else []
    )

    my_evaluations = (
        db.query(HrEvaluation)
        .filter(HrEvaluation.profile_id == own_profile.id)
        .order_by(HrEvaluation.created_at.desc())
        .limit(10)
        .all()
        if own_profile
        else []
    )

    my_progress = (
        db.query(HrInternshipProgress)
        .filter(HrInternshipProgress.profile_id == own_profile.id)
        .order_by(HrInternshipProgress.created_at.desc())
        .all()
        if own_profile and person_type == "intern"
        else []
    )
    avg_my_progress = (
        round(sum(p.task_completion_pct for p in my_progress) / len(my_progress))
        if my_progress
        else 0
    )

    schedule = (
        db.query(CalendarEvent)
        .filter(CalendarEvent.owner_id == current_user.id)
        .order_by(CalendarEvent.start_at.asc())
        .limit(6)
        .all()
    )
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(8)
        .all()
    )

    return {
        "role": "user",
        "person_type": person_type,
        "greeting_name": greeting_name,
        "profile": {
            "name": current_user.name,
            "email": current_user.email,
            "role": "user",
            "person_type": person_type,
            "department": own_profile.department if own_profile else None,
            "designation": own_profile.designation if own_profile else None,
            "mentor_name": own_profile.mentor_name if own_profile else None,
            "start_date": own_profile.start_date if own_profile else None,
            "end_date": own_profile.end_date if own_profile else None,
            "assigned_project": own_profile.assigned_project if own_profile else None,
        },
        "summary": {
            "assigned_tasks": len(my_tasks),
            "pending_tasks": sum(1 for t in my_tasks if t.status != "done"),
            "completed_tasks": sum(1 for t in my_tasks if t.status == "done"),
            "my_projects": len(my_projects),
            "today_attendance": today_record.status if today_record else "not_marked",
            "pending_leaves": sum(1 for l in my_leaves if l.status == "pending"),
            "avg_internship_progress_pct": avg_my_progress,
        },
        "tasks": [
            {
                "id": t.id,
                "title": t.title,
                "status": t.status,
                "priority": t.priority,
                "due_date": t.due_date,
            }
            for t in my_tasks
        ],
        "projects": [
            {"id": p.id, "name": p.name, "status": p.status, "health": p.health}
            for p in my_projects
        ],
        "attendance": [
            {
                "id": a.id,
                "attendance_date": a.attendance_date,
                "status": a.status,
                "check_in": a.check_in,
                "check_out": a.check_out,
            }
            for a in my_attendance
        ],
        "leaves": [
            {
                "id": l.id,
                "leave_type": l.leave_type,
                "start_date": l.start_date,
                "end_date": l.end_date,
                "days": l.days,
                "status": l.status,
            }
            for l in my_leaves
        ],
        "internship_progress": [
            {
                "id": p.id,
                "milestone_title": p.milestone_title,
                "task_completion_pct": p.task_completion_pct,
                "mentor_feedback": p.mentor_feedback,
                "status": p.status,
                "review_date": p.review_date,
            }
            for p in my_progress
        ],
        "evaluations": [
            {
                "id": e.id,
                "period": e.period,
                "rating": e.rating,
                "feedback": e.feedback,
                "status": e.status,
            }
            for e in my_evaluations
        ],
        "schedule": [
            {"id": ev.id, "title": ev.title, "event_type": ev.event_type, "start_at": ev.start_at}
            for ev in schedule
        ],
        "notifications": [
            {"id": n.id, "title": n.title, "body": n.body, "is_read": n.is_read, "created_at": n.created_at}
            for n in notifications
        ],
    }
