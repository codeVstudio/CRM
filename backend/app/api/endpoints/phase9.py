import logging
import mimetypes
import os
import re
import tempfile
import time
import uuid
from typing import List, Optional
from urllib.parse import quote

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import RedirectResponse, StreamingResponse
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from app.api import deps
from app.common.notifications import notify_roles
from app.core.config import settings
from app.db.database import get_db
from app.db.models import FileItem, HrProfile, Message, Project, Task, User
from app.schemas.phase9 import FileItemCreate, FileItemResponse, MessageCreate, MessageResponse
from app.shared.audit import record_audit_log
from app.shared.rbac import resolve_user_role

logger = logging.getLogger(__name__)

router = APIRouter()

MAX_UPLOAD_BYTES = 100 * 1024 * 1024  # 100 MB
_CHUNK_BYTES = 64 * 1024
_SAFE_SEGMENT_RE = re.compile(r"^[A-Za-z0-9._ -]+$")


def _user_display_role(user: User, hr_prof: Optional[HrProfile]) -> str:
    role = resolve_user_role(user)
    if role == "super_admin":
        return "Co-Founder"
    if role == "admin":
        return "Admin"
    if role == "hr":
        return "HR"
    if role == "client":
        return "Client"
    if hr_prof and hr_prof.person_type == "intern":
        return "Intern"
    if hr_prof and hr_prof.designation:
        return hr_prof.designation
    return "Employee"


def _sanitize_filename(raw: Optional[str]) -> str:
    name = (raw or "").replace("\x00", "").strip()
    name = name.replace("\\", "/").split("/")[-1].strip()
    name = re.sub(r"[\r\n\t\"<>:|?*]", "_", name)
    name = re.sub(r"\s+", " ", name).strip(" .")
    if not name or name in {".", ".."}:
        return "file"
    if len(name) > 180:
        stem, ext = os.path.splitext(name)
        name = f"{stem[:180 - len(ext)]}{ext}"
    return name


def _sanitize_subfolder(raw: Optional[str]) -> str:
    if not raw or not raw.strip():
        return "General"
    cleaned_parts: list[str] = []
    for seg in raw.replace("\\", "/").split("/"):
        s = seg.strip()
        if not s or s in {".", ".."}:
            continue
        if not _SAFE_SEGMENT_RE.match(s):
            s = re.sub(r"[^A-Za-z0-9._ -]", "_", s).strip(" .")
        if s and s not in {".", ".."}:
            cleaned_parts.append(s[:80])
    return "/".join(cleaned_parts) if cleaned_parts else "General"


def _webdav_auth() -> tuple[str, str]:
    if not settings.nextcloud_configured:
        raise HTTPException(
            status_code=503,
            detail="Nextcloud file storage is not configured on the server.",
        )
    return (settings.NEXTCLOUD_USERNAME.strip(), settings.NEXTCLOUD_APP_PASSWORD.strip())  # type: ignore[union-attr]


def _webdav_url(rel_path: str) -> str:
    base = (settings.NEXTCLOUD_WEBDAV_URL or "").strip().rstrip("/")
    if not base:
        raise HTTPException(
            status_code=503,
            detail="Nextcloud WebDAV URL is not configured on the server.",
        )
    encoded = "/".join(quote(seg, safe="") for seg in rel_path.strip("/").split("/") if seg)
    return f"{base}/{encoded}"


def _ensure_webdav_folder(client: httpx.Client, auth: tuple[str, str], folder_rel: str) -> None:
    current = ""
    for seg in folder_rel.strip("/").split("/"):
        if not seg:
            continue
        current = f"{current}/{seg}" if current else seg
        url = _webdav_url(current)
        try:
            resp = client.request("MKCOL", url, auth=auth)
        except httpx.HTTPError as exc:
            logger.warning("Nextcloud MKCOL failed for folder segment (%s)", type(exc).__name__)
            raise HTTPException(status_code=502, detail="Could not reach Nextcloud storage server.")
        if resp.status_code not in (200, 201, 204, 301, 405):
            logger.warning("Nextcloud MKCOL returned HTTP %s", resp.status_code)
            raise HTTPException(
                status_code=502,
                detail=f"Failed to prepare Nextcloud folder (HTTP {resp.status_code}).",
            )


def _accessible_project_ids(db: Session, user: User) -> set[int]:
    task_proj_ids = [
        row[0]
        for row in db.query(Task.project_id)
        .filter(Task.assigned_user_id == user.id, Task.project_id.isnot(None))
        .distinct()
        .all()
    ]
    filters = [Project.user_id == user.id]
    if user.company_id:
        filters.append(Project.company_id == user.company_id)
    if task_proj_ids:
        filters.append(Project.id.in_(task_proj_ids))
    hr_prof = db.query(HrProfile).filter(HrProfile.user_id == user.id).first()
    if hr_prof and hr_prof.assigned_project and hr_prof.assigned_project.strip():
        filters.append(func.lower(Project.name) == hr_prof.assigned_project.strip().lower())
    return {row[0] for row in db.query(Project.id).filter(or_(*filters)).all()}


def _can_view_file(
    db: Session,
    user: User,
    f_item: FileItem,
    assigned_pids: Optional[set[int]] = None,
) -> bool:
    role = resolve_user_role(user)
    if role in ("super_admin", "admin", "hr"):
        return True
    if role == "client":
        return f_item.company_id is not None and f_item.company_id == user.company_id
    if f_item.uploaded_by_id == user.id:
        return True
    if f_item.project_id is not None:
        pids = assigned_pids if assigned_pids is not None else _accessible_project_ids(db, user)
        return f_item.project_id in pids
    return (f_item.access_level or "team") == "team"


def _serialize_files(db: Session, rows: list[FileItem]) -> list[dict]:
    uploader_ids = {r.uploaded_by_id for r in rows if r.uploaded_by_id}
    project_ids = {r.project_id for r in rows if r.project_id}

    users_map = (
        {u.id: u for u in db.query(User).filter(User.id.in_(uploader_ids)).all()}
        if uploader_ids
        else {}
    )
    profs_map = (
        {p.user_id: p for p in db.query(HrProfile).filter(HrProfile.user_id.in_(uploader_ids)).all()}
        if uploader_ids
        else {}
    )
    projects_map = (
        {p.id: p for p in db.query(Project).filter(Project.id.in_(project_ids)).all()}
        if project_ids
        else {}
    )

    out: list[dict] = []
    for f in rows:
        uploader = users_map.get(f.uploaded_by_id)
        proj = projects_map.get(f.project_id) if f.project_id else None
        effective_size = f.file_size if f.file_size is not None else f.size_bytes
        effective_mime = f.mime_type or f.file_type
        out.append(
            {
                "id": f.id,
                "filename": f.filename,
                "file_url": f.file_url,
                "size_bytes": effective_size,
                "file_size": effective_size,
                "file_type": effective_mime,
                "mime_type": effective_mime,
                "folder": f.folder or "General",
                "folder_path": f.folder_path,
                "storage_provider": f.storage_provider or "nextcloud",
                "project_id": f.project_id,
                "project_name": proj.name if proj else None,
                "company_id": f.company_id,
                "uploaded_by_id": f.uploaded_by_id,
                "uploader_name": uploader.name if uploader else "Team Member",
                "uploader_role": _user_display_role(uploader, profs_map.get(uploader.id))
                if uploader
                else "Member",
                "created_at": f.created_at,
            }
        )
    return out


# --- MESSAGES ---
@router.get("/messages", response_model=List[MessageResponse])
def get_messages(
    company_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_messages),
):
    if not current_user.is_admin and current_user.company_id != company_id:
        raise HTTPException(status_code=403, detail="Not authorized")
    return db.query(Message).filter(Message.company_id == company_id).order_by(Message.created_at.asc()).all()


@router.post("/messages", response_model=MessageResponse)
def create_message(
    msg_in: MessageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_messages),
):
    if not current_user.is_admin and current_user.company_id != msg_in.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")

    msg = Message(**msg_in.model_dump(), sender_id=current_user.id)
    db.add(msg)
    db.commit()
    db.refresh(msg)
    return msg


# --- FILES (Nextcloud WebDAV backed) ---
@router.get("/files", response_model=List[FileItemResponse])
def get_files(
    company_id: Optional[int] = Query(None),
    project_id: Optional[int] = Query(None),
    folder: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    role = resolve_user_role(current_user)
    query = db.query(FileItem)

    if role == "client":
        if not current_user.company_id:
            return []
        query = query.filter(FileItem.company_id == current_user.company_id)
    elif role == "user":
        assigned_pids = _accessible_project_ids(db, current_user)
        vis_filters = [
            FileItem.uploaded_by_id == current_user.id,
            (FileItem.project_id.is_(None)) & (or_(FileItem.access_level == "team", FileItem.access_level.is_(None))),
        ]
        if assigned_pids:
            vis_filters.append(FileItem.project_id.in_(assigned_pids))
        query = query.filter(or_(*vis_filters))

    if company_id is not None:
        if role == "client" and current_user.company_id != company_id:
            raise HTTPException(status_code=403, detail="Not authorized")
        query = query.filter(FileItem.company_id == company_id)
    if project_id is not None:
        query = query.filter(FileItem.project_id == project_id)
    if folder and folder.strip():
        query = query.filter(func.lower(FileItem.folder) == folder.strip().lower())

    rows = query.order_by(FileItem.created_at.desc(), FileItem.id.desc()).all()
    return _serialize_files(db, rows)


@router.post("/files/upload", response_model=FileItemResponse, status_code=201)
def upload_file(
    file: UploadFile = File(...),
    project_id: Optional[int] = Form(None),
    folder: Optional[str] = Form(None),
    company_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    auth = _webdav_auth()
    role = resolve_user_role(current_user)

    resolved_company_id = company_id
    if project_id is not None:
        proj = db.query(Project).filter(Project.id == project_id).first()
        if not proj:
            raise HTTPException(status_code=404, detail="Selected project not found.")
        if role == "user" and project_id not in _accessible_project_ids(db, current_user):
            raise HTTPException(status_code=403, detail="You are not assigned to this project.")
        if role == "client" and proj.company_id != current_user.company_id:
            raise HTTPException(status_code=403, detail="Not authorized for this project.")
        if resolved_company_id is None:
            resolved_company_id = proj.company_id
    elif role == "client":
        resolved_company_id = current_user.company_id

    safe_name = _sanitize_filename(file.filename)
    subfolder = _sanitize_subfolder(folder)
    crm_root = _sanitize_subfolder(settings.NEXTCLOUD_CRM_FOLDER or "CRM_Files")
    folder_rel = f"{crm_root}/{subfolder}"
    unique_name = f"{int(time.time())}_{uuid.uuid4().hex[:8]}_{safe_name}"
    file_rel_path = f"{folder_rel}/{unique_name}"

    guessed_mime, _ = mimetypes.guess_type(safe_name)
    content_type = (file.content_type or "").strip() or guessed_mime or "application/octet-stream"

    total_bytes = 0
    with tempfile.SpooledTemporaryFile(max_size=10 * 1024 * 1024) as spool:
        while True:
            chunk = file.file.read(_CHUNK_BYTES)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > MAX_UPLOAD_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail="File exceeds the 100 MB upload limit.",
                )
            spool.write(chunk)

        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="Cannot upload an empty file.")

        spool.seek(0)

        def _iter_spool():
            while True:
                data = spool.read(_CHUNK_BYTES)
                if not data:
                    break
                yield data

        target_url = _webdav_url(file_rel_path)
        try:
            with httpx.Client(timeout=httpx.Timeout(120.0, connect=15.0)) as client:
                _ensure_webdav_folder(client, auth, folder_rel)
                put_resp = client.put(
                    target_url,
                    auth=auth,
                    content=_iter_spool(),
                    headers={
                        "Content-Type": content_type,
                        "Content-Length": str(total_bytes),
                    },
                )
        except httpx.HTTPError as exc:
            logger.warning("Nextcloud PUT failed (%s)", type(exc).__name__)
            raise HTTPException(status_code=502, detail="Failed to upload file to Nextcloud storage.")

        if put_resp.status_code not in (200, 201, 204):
            logger.warning("Nextcloud PUT returned HTTP %s", put_resp.status_code)
            raise HTTPException(
                status_code=502,
                detail=f"Nextcloud rejected the file upload (HTTP {put_resp.status_code}).",
            )

    f_item = FileItem(
        filename=safe_name,
        file_url="",
        size_bytes=total_bytes,
        file_size=total_bytes,
        file_type=content_type,
        mime_type=content_type,
        folder=subfolder,
        folder_path=file_rel_path,
        storage_provider="nextcloud",
        access_level="team",
        uploaded_by_id=current_user.id,
        company_id=resolved_company_id,
        project_id=project_id,
    )
    try:
        db.add(f_item)
        db.flush()
        f_item.file_url = f"/api/v1/files/{f_item.id}/download"
        record_audit_log(
            db,
            actor_id=current_user.id,
            action="upload",
            entity_type="file_item",
            entity_id=f_item.id,
            details={
                "filename": safe_name,
                "folder": subfolder,
                "project_id": project_id,
                "file_size": total_bytes,
            },
        )
        notify_roles(
            db,
            role_slugs=["super_admin", "hr"],
            exclude_user_id=current_user.id,
            title=f"New file uploaded by {current_user.name}",
            body=f"Uploaded {safe_name}",
            category="file",
            link="/files",
            commit=False,
        )
        db.commit()
        db.refresh(f_item)
    except Exception:
        db.rollback()
        # Best-effort cleanup of the uploaded file on Nextcloud so DB/storage stay aligned
        try:
            with httpx.Client(timeout=15.0) as client:
                client.delete(_webdav_url(file_rel_path), auth=auth)
        except httpx.HTTPError:
            logger.warning("Failed to clean up Nextcloud object after DB error")
        raise

    return _serialize_files(db, [f_item])[0]


@router.get("/files/{file_id}/download")
def download_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    f_item = db.query(FileItem).filter(FileItem.id == file_id).first()
    if not f_item:
        raise HTTPException(status_code=404, detail="File not found")
    if not _can_view_file(db, current_user, f_item):
        raise HTTPException(status_code=403, detail="Not authorized to download this file")

    if (f_item.storage_provider or "nextcloud") == "nextcloud" and f_item.folder_path:
        auth = _webdav_auth()
        remote_url = _webdav_url(f_item.folder_path)
        client = httpx.Client(timeout=httpx.Timeout(120.0, connect=15.0))
        req = client.build_request("GET", remote_url, auth=auth)
        try:
            remote_resp = client.send(req, stream=True)
        except httpx.HTTPError as exc:
            client.close()
            logger.warning("Nextcloud GET failed (%s)", type(exc).__name__)
            raise HTTPException(status_code=502, detail="Could not reach Nextcloud storage server.")

        if remote_resp.status_code == 404:
            remote_resp.close()
            client.close()
            raise HTTPException(status_code=404, detail="File no longer exists on Nextcloud storage.")
        if remote_resp.status_code != 200:
            status = remote_resp.status_code
            remote_resp.close()
            client.close()
            logger.warning("Nextcloud GET returned HTTP %s", status)
            raise HTTPException(status_code=502, detail=f"Failed to download file from Nextcloud (HTTP {status}).")

        def _stream_body():
            try:
                for chunk in remote_resp.iter_bytes(chunk_size=_CHUNK_BYTES):
                    yield chunk
            finally:
                remote_resp.close()
                client.close()

        safe_name = _sanitize_filename(f_item.filename)
        ascii_name = safe_name.encode("ascii", "ignore").decode("ascii").strip() or "download"
        ascii_name = ascii_name.replace('"', "_")
        headers = {
            "Content-Disposition": f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(safe_name)}",
            "X-Content-Type-Options": "nosniff",
        }
        content_len = remote_resp.headers.get("content-length")
        if content_len:
            headers["Content-Length"] = content_len

        return StreamingResponse(
            _stream_body(),
            media_type=f_item.mime_type or f_item.file_type or "application/octet-stream",
            headers=headers,
        )

    if f_item.file_url and f_item.file_url.startswith(("https://", "http://")):
        return RedirectResponse(url=f_item.file_url)
    raise HTTPException(status_code=404, detail="Download source not available for this file.")


@router.post("/files", response_model=FileItemResponse)
def create_file(
    file_in: FileItemCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_active_client_with_files),
):
    role = resolve_user_role(current_user)
    if role == "client" and current_user.company_id != file_in.company_id:
        raise HTTPException(status_code=403, detail="Not authorized")

    data = file_in.model_dump()
    if data.get("file_size") is None and data.get("size_bytes") is not None:
        data["file_size"] = data["size_bytes"]
    if data.get("mime_type") is None and data.get("file_type") is not None:
        data["mime_type"] = data["file_type"]
    f_item = FileItem(**data, uploaded_by_id=current_user.id)
    db.add(f_item)
    db.commit()
    db.refresh(f_item)
    return _serialize_files(db, [f_item])[0]


@router.delete("/files/{file_id}")
def delete_file(
    file_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(deps.get_current_active_user),
):
    f_item = db.query(FileItem).filter(FileItem.id == file_id).first()
    if not f_item:
        raise HTTPException(status_code=404, detail="File not found")

    role = resolve_user_role(current_user)
    can_delete = f_item.uploaded_by_id == current_user.id or role in ("super_admin", "admin", "hr")
    if not can_delete:
        raise HTTPException(status_code=403, detail="Not authorized to delete this file")

    if (
        (f_item.storage_provider or "nextcloud") == "nextcloud"
        and f_item.folder_path
        and settings.nextcloud_configured
    ):
        auth = _webdav_auth()
        try:
            with httpx.Client(timeout=30.0) as client:
                del_resp = client.delete(_webdav_url(f_item.folder_path), auth=auth)
        except httpx.HTTPError as exc:
            logger.warning("Nextcloud DELETE failed (%s)", type(exc).__name__)
            raise HTTPException(status_code=502, detail="Could not delete file from Nextcloud storage.")
        if del_resp.status_code not in (200, 204, 404):
            logger.warning("Nextcloud DELETE returned HTTP %s", del_resp.status_code)
            raise HTTPException(
                status_code=502,
                detail=f"Failed to delete file from Nextcloud (HTTP {del_resp.status_code}).",
            )

    record_audit_log(
        db,
        actor_id=current_user.id,
        action="delete",
        entity_type="file_item",
        entity_id=f_item.id,
        details={"filename": f_item.filename},
    )
    db.delete(f_item)
    db.commit()
    return {"ok": True}
