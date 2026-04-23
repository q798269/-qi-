from __future__ import annotations

from datetime import datetime
from io import BytesIO

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.db import get_db
from app.core.deps import AdminUser
from app.models import Nomination
from app.schemas import AdminReviewIn, Page

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/nominations", response_model=Page)
def list_all(
    _admin: AdminUser,
    db: Session = Depends(get_db),
    status: str | None = Query(default=None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
) -> Page:
    stmt = select(Nomination)
    if status:
        stmt = stmt.where(Nomination.status == status)
    stmt = stmt.order_by(Nomination.created_at.desc())
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.options(selectinload(Nomination.images)).offset((page - 1) * size).limit(size)
    ).all()

    items = [
        {
            "id": n.id,
            "title": n.title,
            "content": n.content,
            "award": {"id": n.award.id, "code": n.award.code, "name": n.award.name},
            "nominator": {"id": n.nominator.id, "name": n.nominator.name},
            "nominee": n.nominee_snapshot,
            "project": n.project,
            "status": n.status,
            "reject_reason": n.reject_reason,
            "like_count": n.like_count,
            "comment_count": n.comment_count,
            "images": [i.url for i in n.images],
            "created_at": n.created_at.isoformat(),
            "reviewed_at": n.reviewed_at.isoformat() if n.reviewed_at else None,
        }
        for n in rows
    ]
    return Page(total=total, page=page, size=size, items=items)


@router.post("/nominations/{nid}/approve")
def approve(nid: int, admin: AdminUser, db: Session = Depends(get_db)) -> Response:
    n = db.get(Nomination, nid)
    if not n:
        raise HTTPException(status_code=404, detail="未找到")
    n.status = "approved"
    n.reject_reason = None
    n.reviewed_at = datetime.utcnow()
    n.reviewed_by = admin.id
    db.commit()
    return Response(status_code=204)


@router.post("/nominations/{nid}/reject")
def reject(
    nid: int,
    payload: AdminReviewIn,
    admin: AdminUser,
    db: Session = Depends(get_db),
) -> Response:
    n = db.get(Nomination, nid)
    if not n:
        raise HTTPException(status_code=404, detail="未找到")
    n.status = "rejected"
    n.reject_reason = (payload.reason or "").strip() or None
    n.reviewed_at = datetime.utcnow()
    n.reviewed_by = admin.id
    db.commit()
    return Response(status_code=204)


@router.get("/export.xlsx")
def export_xlsx(_admin: AdminUser, db: Session = Depends(get_db)) -> StreamingResponse:
    rows = db.scalars(
        select(Nomination).options(selectinload(Nomination.images)).order_by(Nomination.created_at.desc())
    ).all()
    wb = Workbook()
    ws = wb.active
    ws.title = "nominations"
    ws.append(
        [
            "ID", "标题", "奖项", "提名人", "被提名人", "被提名人部门",
            "项目", "状态", "点赞", "评论", "创建时间", "审核时间", "拒绝原因", "内容",
        ]
    )
    for n in rows:
        snap = n.nominee_snapshot or {}
        ws.append(
            [
                n.id,
                n.title,
                n.award.name,
                n.nominator.name,
                snap.get("name"),
                snap.get("department_name"),
                n.project,
                n.status,
                n.like_count,
                n.comment_count,
                n.created_at.isoformat(),
                n.reviewed_at.isoformat() if n.reviewed_at else "",
                n.reject_reason or "",
                n.content,
            ]
        )

    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    filename = f"nominations_{datetime.utcnow().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
