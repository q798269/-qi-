from __future__ import annotations

from fastapi import APIRouter, Query

from app.core.deps import CurrentUser
from app.schemas import FeishuDepartmentOut, FeishuUserOut
from app.services import feishu as feishu_svc

router = APIRouter(prefix="/api/feishu", tags=["feishu"])


@router.get("/search-user", response_model=list[FeishuUserOut])
async def search_user(
    _current: CurrentUser,
    q: str = Query(min_length=1, max_length=64),
    page_size: int = Query(15, ge=1, le=50),
) -> list[FeishuUserOut]:
    items = await feishu_svc.search_user(q, page_size=page_size)
    return [FeishuUserOut(**item) for item in items]


@router.get("/departments", response_model=list[FeishuDepartmentOut])
async def departments(
    _current: CurrentUser,
    parent: str = Query("0"),
) -> list[FeishuDepartmentOut]:
    items = await feishu_svc.list_department_children(parent)
    return [
        FeishuDepartmentOut(
            id=d.get("open_department_id") or d.get("department_id", ""),
            name=d.get("name", ""),
            parent_id=d.get("parent_department_id") or None,
        )
        for d in items
    ]
