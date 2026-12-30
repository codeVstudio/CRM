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
    HrProfile,
    WorkspaceMessage,
    MessageReadState,
)
from app.api import deps
from app.common.notifications import notify_users
from app.shared.audit import record_audit_log
from app.shared.csv_utils import build_csv_string
from app.shared.rbac import require_hr_or_super_admin, resolve_user_role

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
    active_ids = [
        row[0]
        for row in db.query(User.id).filter(User.status == "active", User.id != user.id).all()
    ]
    if active_ids:
        when_label = ev.start_at.strftime("%d %b %Y, %I:%M %p") if ev.start_at else "TBD"
        notify_users(
            db,
            user_ids=active_ids,
            exclude_user_id=user.id,
            title=f"New calendar event: {ev.title}",
            body=f"Scheduled for {when_label}",
            category="calendar",
            link="/calendar",
            commit=False,
        )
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


# --- Team Messenger (WhatsApp-style DMs & Group Threads) ---

class CollaborationMessageCreate(BaseModel):
    thread_key: str
    content: str
    channel_id: Optional[str] = "general"


def _user_display_role(u: User, hr_prof: Optional[HrProfile]) -> str:
    role = resolve_user_role(u)
    if role == "super_admin":
        return "Co-Founder"
    if role == "admin":
        return "Admin"
    if role == "hr":
        return "HR"
    if hr_prof and hr_prof.person_type == "intern":
        return "Intern"
    if hr_prof and hr_prof.designation:
        return hr_prof.designation
    return "Employee"


def _dm_thread_key(id_a: int, id_b: int) -> str:
    lo, hi = (id_a, id_b) if id_a <= id_b else (id_b, id_a)
    return f"dm:{lo}:{hi}"


def _can_access_thread(db: Session, user: User, thread_key: str) -> tuple[bool, Optional[int]]:
    if thread_key == "group:all-team":
        return True, None
    if thread_key == "group:interns":
        role = resolve_user_role(user)
        if role in ("super_admin", "admin", "hr"):
            return True, None
        prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
        is_intern = bool(prof and prof.person_type == "intern")
        return is_intern, None
    if thread_key.startswith("dm:"):
        parts = thread_key.split(":")
        if len(parts) != 3:
            return False, None
        try:
            a, b = int(parts[1]), int(parts[2])
        except ValueError:
            return False, None
        if user.id not in (a, b):
            return False, None
        other_id = b if user.id == a else a
        return True, other_id
    return False, None


@router.get("/collaboration/chat-threads")
def list_chat_threads(
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    users = (
        db.query(User)
        .filter(User.status.notin_(["suspended", "deactivated"]))
        .order_by(User.name.asc())
        .all()
    )
    user_ids = [u.id for u in users]
    profs_map = (
        {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(user_ids)).all()}
        if user_ids
        else {}
    )
    states_map = {
        s.thread_key: s
        for s in db.query(MessageReadState).filter(MessageReadState.user_id == current_user.id).all()
    }

    def _thread_meta(thread_key: str) -> dict[str, Any]:
        last_msg = (
            db.query(WorkspaceMessage)
            .filter(WorkspaceMessage.thread_key == thread_key)
            .order_by(WorkspaceMessage.created_at.desc(), WorkspaceMessage.id.desc())
            .first()
        )
        state = states_map.get(thread_key)
        last_read = state.last_read_at if state else None
        if last_read is not None and last_read.tzinfo is None:
            last_read = last_read.replace(tzinfo=timezone.utc)

        unread_q = db.query(WorkspaceMessage).filter(
            WorkspaceMessage.thread_key == thread_key,
            WorkspaceMessage.sender_id != current_user.id,
        )
        if last_read is not None:
            unread_q = unread_q.filter(WorkspaceMessage.created_at > last_read)
        unread_count = unread_q.count()

        return {
            "last_message": last_msg.content if last_msg else None,
            "last_message_at": last_msg.created_at.isoformat() if last_msg and last_msg.created_at else None,
            "unread_count": unread_count,
            "is_favorite": bool(state.is_favorite) if state else False,
        }

    threads: list[dict[str, Any]] = []

    # 1. Built-in group threads
    threads.append(
        {
            "thread_key": "group:all-team",
            "is_group": True,
            "name": "codeVstudio — General",
            "email": "",
            "display_role": "Group",
            "member_count": len(users),
            **_thread_meta("group:all-team"),
        }
    )

    my_prof = profs_map.get(current_user.id)
    my_role = resolve_user_role(current_user)
    if my_role in ("super_admin", "admin", "hr") or (my_prof and my_prof.person_type == "intern"):
        intern_count = sum(
            1
            for u in users
            if resolve_user_role(u) in ("super_admin", "admin", "hr")
            or (profs_map.get(u.id) and profs_map[u.id].person_type == "intern")
        )
        threads.append(
            {
                "thread_key": "group:interns",
                "is_group": True,
                "name": "Interns Group",
                "email": "",
                "display_role": "Group",
                "member_count": intern_count,
                **_thread_meta("group:interns"),
            }
        )

    # 2. Direct Message threads with all other active CRM team members
    for u in users:
        if u.id == current_user.id:
            continue
        tkey = _dm_thread_key(current_user.id, u.id)
        drole = _user_display_role(u, profs_map.get(u.id))
        threads.append(
            {
                "thread_key": tkey,
                "is_group": False,
                "user_id": u.id,
                "name": u.name,
                "email": u.email,
                "display_role": drole,
                **_thread_meta(tkey),
            }
        )

    return threads


@router.get("/collaboration/messages")
def list_collaboration_messages(
    thread_key: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    allowed, _ = _can_access_thread(db, current_user, thread_key)
    if not allowed:
        raise HTTPException(status_code=403, detail="You do not have access to this conversation.")

    msgs = (
        db.query(WorkspaceMessage)
        .filter(WorkspaceMessage.thread_key == thread_key)
        .order_by(WorkspaceMessage.created_at.asc(), WorkspaceMessage.id.asc())
        .limit(300)
        .all()
    )
    sender_ids = {m.sender_id for m in msgs}
    senders = {u.id: u for u in db.query(User).filter(User.id.in_(sender_ids)).all()} if sender_ids else {}
    profs = (
        {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(sender_ids)).all()}
        if sender_ids
        else {}
    )

    return [
        {
            "id": m.id,
            "thread_key": m.thread_key,
            "channel_id": m.channel_id,
            "sender_id": m.sender_id,
            "recipient_id": m.recipient_id,
            "sender_name": senders[m.sender_id].name if m.sender_id in senders else "Member",
            "sender_role": _user_display_role(senders[m.sender_id], profs.get(m.sender_id))
            if m.sender_id in senders
            else "Member",
            "content": m.content,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in msgs
    ]


@router.post("/collaboration/messages", status_code=201)
def send_collaboration_message(
    payload: CollaborationMessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    tkey = payload.thread_key.strip()
    allowed, recipient_id = _can_access_thread(db, current_user, tkey)
    if not allowed:
        raise HTTPException(status_code=403, detail="You do not have access to this conversation.")
    text = payload.content.strip()
    if not text:
        raise HTTPException(status_code=400, detail="Message content cannot be empty.")

    msg = WorkspaceMessage(
        thread_key=tkey,
        channel_id=(payload.channel_id or "general").strip() or "general",
        sender_id=current_user.id,
        recipient_id=recipient_id,
        content=text,
    )
    db.add(msg)

    # Mark sender's own read state up to now
    state = (
        db.query(MessageReadState)
        .filter(MessageReadState.user_id == current_user.id, MessageReadState.thread_key == tkey)
        .first()
    )
    now = datetime.now(timezone.utc)
    if state:
        state.last_read_at = now
    else:
        db.add(MessageReadState(user_id=current_user.id, thread_key=tkey, last_read_at=now, is_favorite=False))

    # Create in-app notifications for target recipients (excluding sender)
    target_ids: list[int] = []
    notif_title = f"New message from {current_user.name}"
    if recipient_id is not None:
        if recipient_id != current_user.id:
            target_ids = [recipient_id]
        notif_title = f"New message from {current_user.name}"
    elif tkey == "group:interns":
        active_users = db.query(User).filter(User.status == "active", User.id != current_user.id).all()
        active_ids = [u.id for u in active_users]
        profs_map = (
            {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(active_ids)).all()}
            if active_ids
            else {}
        )
        target_ids = [
            u.id
            for u in active_users
            if resolve_user_role(u) in ("super_admin", "hr")
            or (profs_map.get(u.id) and profs_map[u.id].person_type == "intern")
        ]
        notif_title = f"{current_user.name} in Interns Group"
    else:
        active_users = db.query(User).filter(User.status == "active", User.id != current_user.id).all()
        target_ids = [u.id for u in active_users]
        notif_title = f"{current_user.name} in codeVstudio — General"

    if target_ids:
        notify_users(
            db,
            user_ids=target_ids,
            title=notif_title,
            body=text[:140],
            category="message",
            link=f"/messages?thread={tkey}",
            commit=False,
        )

    db.commit()
    db.refresh(msg)
    prof = db.query(HrProfile).filter(HrProfile.user_id == current_user.id).first()
    return {
        "id": msg.id,
        "thread_key": msg.thread_key,
        "channel_id": msg.channel_id,
        "sender_id": msg.sender_id,
        "recipient_id": msg.recipient_id,
        "sender_name": current_user.name,
        "sender_role": _user_display_role(current_user, prof),
        "content": msg.content,
        "created_at": msg.created_at.isoformat() if msg.created_at else now.isoformat(),
    }


@router.post("/collaboration/threads/{thread_key:path}/read")
def mark_thread_read(
    thread_key: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    allowed, _ = _can_access_thread(db, current_user, thread_key)
    if not allowed:
        raise HTTPException(status_code=403, detail="You do not have access to this conversation.")
    now = datetime.now(timezone.utc)
    state = (
        db.query(MessageReadState)
        .filter(MessageReadState.user_id == current_user.id, MessageReadState.thread_key == thread_key)
        .first()
    )
    if state:
        state.last_read_at = now
    else:
        state = MessageReadState(user_id=current_user.id, thread_key=thread_key, last_read_at=now, is_favorite=False)
        db.add(state)
    db.commit()
    return {"thread_key": thread_key, "last_read_at": now.isoformat()}


@router.post("/collaboration/threads/{thread_key:path}/favorite")
def toggle_thread_favorite(
    thread_key: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    allowed, _ = _can_access_thread(db, current_user, thread_key)
    if not allowed:
        raise HTTPException(status_code=403, detail="You do not have access to this conversation.")
    state = (
        db.query(MessageReadState)
        .filter(MessageReadState.user_id == current_user.id, MessageReadState.thread_key == thread_key)
        .first()
    )
    if state:
        state.is_favorite = not bool(state.is_favorite)
    else:
        state = MessageReadState(user_id=current_user.id, thread_key=thread_key, last_read_at=None, is_favorite=True)
        db.add(state)
    db.commit()
    db.refresh(state)
    return {"thread_key": thread_key, "is_favorite": bool(state.is_favorite)}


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
