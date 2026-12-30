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
    exclude_user_id: Optional[int] = None,
    commit: bool = False,
) -> int:
    count = 0
    for uid in set(user_ids):
        if exclude_user_id is not None and uid == exclude_user_id:
            continue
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
    exclude_user_id: Optional[int] = None,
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
        exclude_user_id=exclude_user_id,
        commit=commit,
    )


def notify_roles(
    db: Session,
    *,
    role_slugs: Iterable[str],
    title: str,
    body: str,
    category: str = "system",
    link: Optional[str] = None,
    exclude_user_id: Optional[int] = None,
    extra_user_ids: Iterable[int] = (),
    commit: bool = False,
) -> int:
    slugs = [s for s in set(role_slugs) if s]
    uids: set[int] = set(extra_user_ids)
    if slugs:
        users = db.query(User.id).filter(User.role.in_(slugs), User.status == "active").all()
        uids.update(row[0] for row in users)
    return notify_users(
        db,
        user_ids=uids,
        title=title,
        body=body,
        category=category,
        link=link,
        exclude_user_id=exclude_user_id,
        commit=commit,
    )
