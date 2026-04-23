from __future__ import annotations

from fastapi import APIRouter

from app.core.deps import CurrentUser
from app.schemas import PresignIn, PresignOut
from app.services.storage import presign_put

router = APIRouter(prefix="/api/uploads", tags=["uploads"])


ALLOWED = {"image/jpeg", "image/png", "image/webp", "image/gif"}


@router.post("/presign", response_model=PresignOut)
def presign(payload: PresignIn, _current: CurrentUser) -> PresignOut:
    ct = payload.content_type.lower()
    if ct not in ALLOWED:
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail=f"不支持的文件类型：{ct}")
    upload_url, public_url, key = presign_put(payload.filename, ct)
    return PresignOut(upload_url=upload_url, public_url=public_url, key=key, expires_in=600)
