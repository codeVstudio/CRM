from typing import Iterable, Optional
from sqlalchemy.orm import Session
from app.db.models import Notification, User


def send_notification(
    db: Session,
    *,
    user_id: int,
    title: str,
    body: str,
    category: str = "system",
    link: Optional[str] = None,
    commit: bool = False,
) -> Notification:
    """Create an in-app notification row for a user (reuses existing Notification model)."""
    item = Notification(
        user_id=user_id,
        title=title,
        body=body,
        category=category,
        link=link,
        is_read=False,
    )
    db.add(item)
    if commit:
        db.commit()
        db.refresh(item)
    return item


def notify_users(
    db: Session,
    *,
    user_ids: Iterable[int],
    title: str,
    body: str,
    category: str = "system",
    link: Optional[str] = None,
    commit: bool = False,
) -> int:
    count = 0
    for uid in set(user_ids):
        send_notification(db, user_id=uid, title=title, body=body, category=category, link=link, commit=False)
        count += 1
    if commit and count:
        db.commit()
    return count


def notify_role(
    db: Session,
    *,
    role_slug: str,
    title: str,
    body: str,
    category: str = "system",
    link: Optional[str] = None,
    commit: bool = False,
) -> int:
    users = db.query(User).filter(User.role == role_slug, User.status == "active").all()
    return notify_users(
        db,
        user_ids=[u.id for u in users],
        title=title,
        body=body,
        category=category,
        link=link,
        commit=commit,
    )
