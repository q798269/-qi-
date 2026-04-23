from __future__ import annotations

from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, select, text, update
from sqlalchemy.orm import Session, selectinload

from app.core.db import get_db
from app.core.deps import CurrentUser, OptionalUser
from app.models import Award, Comment, CommentLike, Like, Nomination, NominationImage
from app.schemas import (
    AwardOut,
    CommentCreate,
    CommentOut,
    NominationCreate,
    NominationDetail,
    NominationImageOut,
    NominationListItem,
    Page,
    UserOut,
)

router = APIRouter(prefix="/api", tags=["nominations"])


SortKey = Literal["default", "hot", "new", "3m"]


def _to_list_item(n: Nomination) -> NominationListItem:
    cover = n.images[0].url if n.images else None
    return NominationListItem(
        id=n.id,
        title=n.title,
        award=AwardOut.model_validate(n.award),
        nominator=UserOut.model_validate(n.nominator),
        nominee_snapshot=n.nominee_snapshot,
        like_count=n.like_count,
        comment_count=n.comment_count,
        created_at=n.created_at,
        images=[NominationImageOut.model_validate(i) for i in n.images],
        cover_url=cover,
    )


@router.get("/awards", response_model=list[AwardOut])
def list_awards(db: Session = Depends(get_db)) -> list[AwardOut]:
    rows = db.scalars(select(Award).where(Award.enabled.is_(True)).order_by(Award.sort_order)).all()
    return [AwardOut.model_validate(a) for a in rows]


@router.get("/nominations", response_model=Page)
def list_nominations(
    db: Session = Depends(get_db),
    sort: SortKey = "default",
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=60),
    award_id: int | None = None,
    q: str | None = None,
) -> Page:
    stmt = select(Nomination).where(Nomination.status == "approved")
    if award_id:
        stmt = stmt.where(Nomination.award_id == award_id)
    if q:
        like = f"%{q}%"
        stmt = stmt.where((Nomination.title.ilike(like)) | (Nomination.content.ilike(like)))

    if sort == "new":
        stmt = stmt.order_by(Nomination.created_at.desc())
    elif sort == "hot":
        stmt = stmt.order_by(Nomination.like_count.desc(), Nomination.created_at.desc())
    elif sort == "3m":
        stmt = stmt.where(Nomination.created_at >= datetime.utcnow() - timedelta(days=90))
        stmt = stmt.order_by(Nomination.created_at.desc())
    else:  # default: 综合排序 — 热度/时间衰减
        score = text(
            "(nominations.like_count * 2 + nominations.comment_count) / "
            "POW(TIMESTAMPDIFF(HOUR, nominations.created_at, NOW()) + 2, 1.5) DESC"
        )
        stmt = stmt.order_by(score, Nomination.created_at.desc())

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(
        stmt.options(selectinload(Nomination.images)).offset((page - 1) * size).limit(size)
    ).all()

    return Page(total=total, page=page, size=size, items=[_to_list_item(n).model_dump() for n in rows])


@router.get("/nominations/{nid}", response_model=NominationDetail)
def get_nomination(
    nid: int,
    current: OptionalUser,
    db: Session = Depends(get_db),
) -> NominationDetail:
    n = db.scalar(
        select(Nomination)
        .where(Nomination.id == nid, Nomination.status == "approved")
        .options(selectinload(Nomination.images))
    )
    if not n:
        raise HTTPException(status_code=404, detail="未找到")
    liked = False
    if current:
        liked = bool(
            db.scalar(
                select(func.count())
                .select_from(Like)
                .where(Like.nomination_id == nid, Like.user_id == current.id)
            )
        )
    return NominationDetail(
        id=n.id,
        title=n.title,
        content=n.content,
        project=n.project,
        status=n.status,
        award=AwardOut.model_validate(n.award),
        nominator=UserOut.model_validate(n.nominator),
        nominee_snapshot=n.nominee_snapshot,
        like_count=n.like_count,
        comment_count=n.comment_count,
        liked_by_me=liked,
        created_at=n.created_at,
        images=[NominationImageOut.model_validate(i) for i in n.images],
    )


@router.post("/nominations", response_model=NominationDetail, status_code=201)
def create_nomination(
    payload: NominationCreate,
    current: CurrentUser,
    db: Session = Depends(get_db),
) -> NominationDetail:
    award = db.get(Award, payload.award_id)
    if not award or not award.enabled:
        raise HTTPException(status_code=400, detail="奖项不可用")

    n = Nomination(
        title=payload.title.strip(),
        content=payload.content,
        award_id=award.id,
        nominator_user_id=current.id,
        nominee_open_id=payload.nominee.open_id,
        nominee_snapshot=payload.nominee.model_dump(),
        project=payload.project,
        status="pending",
    )
    db.add(n)
    db.flush()
    for idx, url in enumerate(payload.image_urls):
        db.add(NominationImage(nomination_id=n.id, url=url, sort_order=idx))
    db.commit()
    db.refresh(n)

    return NominationDetail(
        id=n.id,
        title=n.title,
        content=n.content,
        project=n.project,
        status=n.status,
        award=AwardOut.model_validate(award),
        nominator=UserOut.model_validate(current),
        nominee_snapshot=n.nominee_snapshot,
        like_count=0,
        comment_count=0,
        liked_by_me=False,
        created_at=n.created_at,
        images=[NominationImageOut.model_validate(i) for i in n.images],
    )


@router.post("/nominations/{nid}/like")
def like(nid: int, current: CurrentUser, db: Session = Depends(get_db)) -> Response:
    n = db.scalar(select(Nomination).where(Nomination.id == nid, Nomination.status == "approved"))
    if not n:
        raise HTTPException(status_code=404, detail="未找到")
    exists = db.scalar(
        select(Like).where(Like.nomination_id == nid, Like.user_id == current.id)
    )
    if exists:
        return Response(status_code=204)
    db.add(Like(nomination_id=nid, user_id=current.id))
    db.execute(
        update(Nomination).where(Nomination.id == nid).values(like_count=Nomination.like_count + 1)
    )
    db.commit()
    return Response(status_code=204)


@router.delete("/nominations/{nid}/like")
def unlike(nid: int, current: CurrentUser, db: Session = Depends(get_db)) -> Response:
    row = db.scalar(select(Like).where(Like.nomination_id == nid, Like.user_id == current.id))
    if not row:
        return Response(status_code=204)
    db.delete(row)
    db.execute(
        update(Nomination)
        .where(Nomination.id == nid, Nomination.like_count > 0)
        .values(like_count=Nomination.like_count - 1)
    )
    db.commit()
    return Response(status_code=204)


@router.get("/nominations/{nid}/comments", response_model=list[CommentOut])
def list_comments(
    nid: int,
    current: OptionalUser,
    db: Session = Depends(get_db),
) -> list[CommentOut]:
    rows = db.scalars(
        select(Comment)
        .where(Comment.nomination_id == nid, Comment.deleted_at.is_(None))
        .order_by(Comment.created_at.asc())
    ).all()
    liked_ids: set[int] = set()
    if current and rows:
        liked_ids = set(
            db.scalars(
                select(CommentLike.comment_id).where(
                    CommentLike.user_id == current.id,
                    CommentLike.comment_id.in_([c.id for c in rows]),
                )
            ).all()
        )
    out: list[CommentOut] = []
    for c in rows:
        item = CommentOut.model_validate(c)
        item.liked_by_me = c.id in liked_ids
        out.append(item)
    return out


@router.post("/nominations/{nid}/comments", response_model=CommentOut, status_code=201)
def create_comment(
    nid: int,
    payload: CommentCreate,
    current: CurrentUser,
    db: Session = Depends(get_db),
) -> CommentOut:
    n = db.scalar(select(Nomination).where(Nomination.id == nid, Nomination.status == "approved"))
    if not n:
        raise HTTPException(status_code=404, detail="未找到")
    parent_id_final: int | None = None
    reply_to_uid: int | None = None
    if payload.parent_id is not None:
        parent = db.scalar(
            select(Comment).where(
                Comment.id == payload.parent_id,
                Comment.nomination_id == nid,
                Comment.deleted_at.is_(None),
            )
        )
        if not parent:
            raise HTTPException(status_code=404, detail="父评论不存在")
        parent_id_final = parent.parent_id if parent.parent_id else parent.id
        reply_to_uid = parent.user_id
    c = Comment(
        nomination_id=nid,
        user_id=current.id,
        content=payload.content,
        parent_id=parent_id_final,
        reply_to_user_id=reply_to_uid,
    )
    db.add(c)
    db.execute(
        update(Nomination).where(Nomination.id == nid).values(comment_count=Nomination.comment_count + 1)
    )
    db.commit()
    db.refresh(c)
    return CommentOut.model_validate(c)


@router.post("/nominations/{nid}/comments/{cid}/like", status_code=204)
def like_comment(nid: int, cid: int, current: CurrentUser, db: Session = Depends(get_db)) -> Response:
    c = db.scalar(
        select(Comment).where(
            Comment.id == cid,
            Comment.nomination_id == nid,
            Comment.deleted_at.is_(None),
        )
    )
    if not c:
        raise HTTPException(status_code=404, detail="评论不存在")
    exists = db.scalar(
        select(CommentLike).where(CommentLike.comment_id == cid, CommentLike.user_id == current.id)
    )
    if exists:
        return Response(status_code=204)
    db.add(CommentLike(comment_id=cid, user_id=current.id))
    db.execute(update(Comment).where(Comment.id == cid).values(like_count=Comment.like_count + 1))
    db.commit()
    return Response(status_code=204)


@router.delete("/nominations/{nid}/comments/{cid}/like", status_code=204)
def unlike_comment(nid: int, cid: int, current: CurrentUser, db: Session = Depends(get_db)) -> Response:
    row = db.scalar(
        select(CommentLike).where(CommentLike.comment_id == cid, CommentLike.user_id == current.id)
    )
    if not row:
        return Response(status_code=204)
    db.delete(row)
    db.execute(
        update(Comment)
        .where(Comment.id == cid, Comment.like_count > 0)
        .values(like_count=Comment.like_count - 1)
    )
    db.commit()
    return Response(status_code=204)
