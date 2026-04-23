from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.db import get_db
from app.core.deps import CurrentUser
from app.core.security import create_access_token
from app.models import User
from app.schemas import AuthMeOut, LoginCallbackIn, LoginFakeIn, TokenOut
from app.services import feishu as feishu_svc

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _upsert_user(
    db: Session,
    *,
    open_id: str,
    name: str,
    avatar: str | None = None,
    email: str | None = None,
    department_id: str | None = None,
    department_name: str | None = None,
    user_id: str | None = None,
) -> User:
    user = db.scalar(select(User).where(User.feishu_open_id == open_id))
    if not user:
        role = "admin" if open_id in settings.admin_open_id_set else "user"
        user = User(
            feishu_open_id=open_id,
            feishu_user_id=user_id,
            name=name,
            avatar=avatar,
            email=email,
            department_id=department_id,
            department_name=department_name,
            role=role,
        )
        db.add(user)
    else:
        user.name = name or user.name
        if avatar:
            user.avatar = avatar
        if email:
            user.email = email
        if department_id:
            user.department_id = department_id
        if department_name:
            user.department_name = department_name
    db.commit()
    db.refresh(user)
    return user


@router.post("/feishu/callback", response_model=TokenOut)
async def feishu_callback(payload: LoginCallbackIn, db: Session = Depends(get_db)) -> TokenOut:
    try:
        tok = await feishu_svc.exchange_user_access_token(payload.code)
        info = await feishu_svc.get_user_info(tok["access_token"])
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"飞书登录失败: {exc}") from exc

    user = _upsert_user(
        db,
        open_id=info["open_id"],
        user_id=info.get("user_id"),
        name=info.get("name", ""),
        avatar=info.get("avatar_url"),
        email=info.get("email"),
    )
    # 缓存 user_access_token 供后续搜人/部门接口使用
    feishu_svc.save_user_access_token(
        user.id, tok["access_token"], int(tok.get("expires_in", 7200))
    )
    token = create_access_token(subject=str(user.id), extra={"role": user.role})
    return TokenOut(access_token=token, user=AuthMeOut.model_validate(user))


@router.post("/dev/login", response_model=TokenOut)
def dev_login(payload: LoginFakeIn, db: Session = Depends(get_db)) -> TokenOut:
    if not settings.dev_fake_login:
        raise HTTPException(status_code=404, detail="Not available")
    user = _upsert_user(
        db,
        open_id=payload.open_id,
        name=payload.name,
        department_name=payload.department_name,
    )
    token = create_access_token(subject=str(user.id), extra={"role": user.role})
    return TokenOut(access_token=token, user=AuthMeOut.model_validate(user))


@router.get("/me", response_model=AuthMeOut)
def me(current: CurrentUser) -> AuthMeOut:
    return AuthMeOut.model_validate(current)
