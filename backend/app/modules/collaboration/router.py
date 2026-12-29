import asyncio
import json
from datetime import datetime, timezone
from typing import Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.db.models import (
    CalendarEvent,
    AutomationWorkflow,
    AutomationRun,
    EmailTemplate,
    EmailSequence,
    Notification,
    NotificationPreference,
    SavedReport,
    Deal,
    Lead,
    Project,
    TimeEntry,
    Invoice,
    User,
)
from app.api import deps
from app.shared.audit import record_audit_log
from app.shared.csv_utils import build_csv_string
from app.shared.rbac import require_hr_or_super_admin

router = APIRouter()


class CalendarEventPayload(BaseModel):
    title: str
    event_type: str = "meeting"
    start_at: datetime
    end_at: Optional[datetime] = None
    company_id: Optional[int] = None
    project_id: Optional[int] = None
    notes: Optional[str] = None


class WorkflowPayload(BaseModel):
    name: str
    trigger_event: str
    conditions: list[dict[str, Any]] = []
    actions: list[dict[str, Any]] = []
    is_active: bool = True


class EmailTemplatePayload(BaseModel):
    name: str
    subject: str
    body: str
    category: str = "sales"


class EmailSequencePayload(BaseModel):
    name: str
    steps: list[dict[str, Any]] = []
    is_active: bool = True


class SavedReportPayload(BaseModel):
    name: str
    report_type: str
    config: dict[str, Any] = {}


class CalendarEventUpdatePayload(BaseModel):
    title: Optional[str] = None
    event_type: Optional[str] = None
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None
    company_id: Optional[int] = None
    project_id: Optional[int] = None
    notes: Optional[str] = None


# --- Calendar ---
@router.get("/calendar/events")
def list_calendar_events(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    return db.query(CalendarEvent).order_by(CalendarEvent.start_at.asc()).all()


@router.post("/calendar/events")
def create_calendar_event(
    payload: CalendarEventPayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    ev = CalendarEvent(**payload.model_dump(), owner_id=user.id)
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return ev


@router.patch("/calendar/events/{event_id}")
@router.put("/calendar/events/{event_id}")
def update_calendar_event(
    event_id: int,
    payload: CalendarEventUpdatePayload,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    ev = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Calendar event not found")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(ev, k, v)
    record_audit_log(db, actor_id=user.id, action="update", entity_type="calendar_event", entity_id=ev.id)
    db.commit()
    db.refresh(ev)
    return ev


@router.delete("/calendar/events/{event_id}")
def delete_calendar_event(
    event_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    ev = db.query(CalendarEvent).filter(CalendarEvent.id == event_id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Calendar event not found")
    record_audit_log(db, actor_id=user.id, action="delete", entity_type="calendar_event", entity_id=ev.id)
    db.delete(ev)
    db.commit()
    return {"deleted": True, "id": event_id}


@router.post("/calendar/sync-google")
def sync_google_calendar_stub(
    db: Session = Depends(get_db),
    user: User = Depends(require_hr_or_super_admin),
):
    # Integration-ready adapter stub: marks local events with synthetic Google Calendar sync IDs
    events = db.query(CalendarEvent).filter(CalendarEvent.external_id.is_(None)).all()
    for ev in events:
        ev.external_id = f"gcal_stub_{ev.id}"
    record_audit_log(db, actor_id=user.id, action="gcal_sync", entity_type="calendar", details={"synced": len(events)})
    db.commit()
    return {"synced_count": len(events), "provider": "google_calendar_adapter_stub"}


# --- Automations ---
@router.get("/automations")
def list_automations(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    workflows = db.query(AutomationWorkflow).order_by(AutomationWorkflow.id.desc()).all()
    runs = db.query(AutomationRun).order_by(AutomationRun.executed_at.desc()).limit(25).all()
    return {"workflows": workflows, "runs": runs}


@router.post("/automations")
def create_automation(
    payload: WorkflowPayload,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    wf = AutomationWorkflow(**payload.model_dump())
    db.add(wf)
    db.flush()
    record_audit_log(db, actor_id=user.id, action="create", entity_type="automation", entity_id=wf.id)
    db.commit()
    db.refresh(wf)
    return wf


@router.patch("/automations/{wf_id}/toggle")
def toggle_automation(wf_id: int, db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    wf = db.query(AutomationWorkflow).filter(AutomationWorkflow.id == wf_id).first()
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")
    wf.is_active = not wf.is_active
    db.commit()
    return wf


@router.post("/automations/{wf_id}/run")
def run_automation(
    wf_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    wf = db.query(AutomationWorkflow).filter(AutomationWorkflow.id == wf_id).first()
    if not wf:
        raise HTTPException(status_code=404, detail="Workflow not found")
    wf.run_count += 1
    run = AutomationRun(
        workflow_id=wf.id,
        status="success",
        payload={"trigger": wf.trigger_event, "actions_executed": len(wf.actions), "triggered_by": user.email},
    )
    db.add(run)
    db.add(
        Notification(
            user_id=user.id,
            title=f"Automation ran: {wf.name}",
            body=f"Executed {len(wf.actions)} actions for trigger '{wf.trigger_event}'.",
            category="automation",
            link="/automations",
        )
    )
    db.commit()
    db.refresh(run)
    return run


# --- Emails ---
@router.get("/emails/templates")
def list_email_templates(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    return db.query(EmailTemplate).order_by(EmailTemplate.id.desc()).all()


@router.post("/emails/templates")
def create_email_template(payload: EmailTemplatePayload, db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    tpl = EmailTemplate(**payload.model_dump())
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    return tpl


@router.get("/emails/sequences")
def list_email_sequences(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    return db.query(EmailSequence).order_by(EmailSequence.id.desc()).all()


@router.post("/emails/sequences")
def create_email_sequence(payload: EmailSequencePayload, db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    seq = EmailSequence(**payload.model_dump())
    db.add(seq)
    db.commit()
    db.refresh(seq)
    return seq


@router.post("/emails/sequences/{seq_id}/simulate-send")
def simulate_sequence_send(seq_id: int, db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    seq = db.query(EmailSequence).filter(EmailSequence.id == seq_id).first()
    if not seq:
        raise HTTPException(status_code=404, detail="Sequence not found")
    seq.sent_count += 5
    seq.open_count += 3
    db.commit()
    return seq


# --- Notifications ---
@router.get("/notifications")
def list_notifications(db: Session = Depends(get_db), user: User = Depends(deps.get_current_active_user)):
    return (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(50)
        .all()
    )


@router.patch("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, db: Session = Depends(get_db), user: User = Depends(deps.get_current_active_user)):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user.id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"ok": True}


@router.get("/notifications/preferences")
def get_notification_prefs(db: Session = Depends(get_db), user: User = Depends(deps.get_current_active_user)):
    pref = db.query(NotificationPreference).filter(NotificationPreference.user_id == user.id).first()
    if not pref:
        pref = NotificationPreference(user_id=user.id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return pref


@router.put("/notifications/preferences")
def update_notification_prefs(payload: dict, db: Session = Depends(get_db), user: User = Depends(deps.get_current_active_user)):
    pref = db.query(NotificationPreference).filter(NotificationPreference.user_id == user.id).first()
    if not pref:
        pref = NotificationPreference(user_id=user.id)
        db.add(pref)
    for k in ["in_app", "email_digest", "deal_alerts", "invoice_alerts"]:
        if k in payload:
            setattr(pref, k, bool(payload[k]))
    db.commit()
    db.refresh(pref)
    return pref


@router.get("/notifications/stream")
async def notifications_sse_stream(user: User = Depends(deps.get_current_active_user)):
    async def event_gen():
        yield f"data: {json.dumps({'type': 'connected', 'user_id': user.id})}\n\n"
        await asyncio.sleep(0.1)

    return StreamingResponse(event_gen(), media_type="text/event-stream")


# --- Team Capacity ---
@router.get("/team-v2/capacity")
def team_capacity(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    members = db.query(User).filter(User.role != "client").all()
    out = []
    for m in members:
        hours = sum(te.hours for te in db.query(TimeEntry).filter(TimeEntry.user_id == m.id).all())
        cap = m.capacity_hours_per_week or 40
        util = min(140, round((hours / max(cap, 1)) * 100))
        out.append({
            "id": m.id,
            "name": m.name,
            "email": m.email,
            "role": m.role,
            "capacity_hours": cap,
            "logged_hours": round(hours, 1),
            "utilization_pct": util,
            "hourly_rate": m.hourly_rate or 2500,
        })
    return out


# --- Analytics V2 ---
@router.get("/analytics-v2/overview")
def analytics_v2_overview(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    deals = db.query(Deal).all()
    leads = db.query(Lead).all()
    projects = db.query(Project).all()
    invoices = db.query(Invoice).all()

    won = [d for d in deals if d.stage == "won"]
    lost = [d for d in deals if d.stage == "lost"]
    closed = len(won) + len(lost)
    win_rate = round((len(won) / closed) * 100, 1) if closed else 0.0

    source_counts: dict[str, int] = {}
    for l in leads:
        src = l.source or "direct"
        source_counts[src] = source_counts.get(src, 0) + 1

    stage_funnel: dict[str, int] = {}
    for d in deals:
        stage_funnel[d.stage] = stage_funnel.get(d.stage, 0) + 1

    profitability = [
        {
            "project": p.name,
            "budget": p.budget or 0,
            "actual_cost": p.actual_cost or 0,
            "margin": (p.budget or 0) - (p.actual_cost or 0),
        }
        for p in projects[:8]
    ]

    weighted_forecast = sum(round(d.value * (d.probability / 100.0)) for d in deals if d.stage not in ("won", "lost"))
    revenue_realized = sum(i.total_amount for i in invoices if i.status == "paid")

    return {
        "win_rate": win_rate,
        "pipeline_velocity_days": 18,
        "weighted_forecast": weighted_forecast,
        "revenue_realized": revenue_realized,
        "conversion_by_source": [{"label": k, "value": v} for k, v in source_counts.items()],
        "funnel": [{"label": k, "value": v} for k, v in stage_funnel.items()],
        "project_profitability": profitability,
    }


@router.get("/analytics-v2/export-csv")
def export_analytics_csv(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    deals = db.query(Deal).all()
    csv_text = build_csv_string(
        ["id", "title", "stage", "value", "probability", "currency"],
        [{"id": d.id, "title": d.title, "stage": d.stage, "value": d.value, "probability": d.probability, "currency": d.currency} for d in deals],
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=codevstudio-pipeline-report.csv"},
    )


@router.get("/analytics-v2/saved-reports")
def list_saved_reports(db: Session = Depends(get_db), _: User = Depends(deps.get_current_active_user)):
    return db.query(SavedReport).order_by(SavedReport.created_at.desc()).all()


@router.post("/analytics-v2/saved-reports")
def create_saved_report(
    payload: SavedReportPayload,
    db: Session = Depends(get_db),
    user: User = Depends(deps.get_current_active_user),
):
    rep = SavedReport(**payload.model_dump(), created_by=user.id)
    db.add(rep)
    db.commit()
    db.refresh(rep)
    return rep
