from __future__ import annotations

import json
import logging
from typing import Any

import httpx

from app.core.config import settings
from app.core.redis_client import redis_client

logger = logging.getLogger(__name__)

OPEN_API = "https://open.feishu.cn/open-apis"
TOKEN_KEY = "feishu:tenant_access_token"
USER_TOKEN_KEY = "feishu:user_access_token:{uid}"
SEARCH_CACHE_TTL = 30  # seconds


class FeishuError(RuntimeError):
    pass


async def _post(url: str, **kwargs: Any) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(url, **kwargs)
    resp.raise_for_status()
    return resp.json()


async def _get(url: str, **kwargs: Any) -> dict[str, Any]:
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url, **kwargs)
    if resp.status_code >= 400:
        logger.warning("feishu GET %s -> %s %s", url, resp.status_code, resp.text)
    resp.raise_for_status()
    return resp.json()


async def get_tenant_access_token() -> str:
    cached = redis_client.get(TOKEN_KEY)
    if cached:
        return cached

    data = await _post(
        f"{OPEN_API}/auth/v3/tenant_access_token/internal",
        json={"app_id": settings.feishu_app_id, "app_secret": settings.feishu_app_secret},
    )
    if data.get("code") != 0:
        raise FeishuError(f"tenant_access_token error: {data}")
    token = data["tenant_access_token"]
    expire = int(data.get("expire", 7200))
    # 提前 60s 过期避免边界
    redis_client.setex(TOKEN_KEY, max(expire - 60, 60), token)
    return token


async def exchange_user_access_token(code: str) -> dict[str, Any]:
    """拿 code 换 user_access_token + 基础身份信息"""
    app_token = await get_tenant_access_token()
    data = await _post(
        f"{OPEN_API}/authen/v1/oidc/access_token",
        headers={"Authorization": f"Bearer {app_token}"},
        json={"grant_type": "authorization_code", "code": code},
    )
    if data.get("code") != 0:
        raise FeishuError(f"oidc access_token error: {data}")
    return data["data"]


async def get_user_info(user_access_token: str) -> dict[str, Any]:
    data = await _get(
        f"{OPEN_API}/authen/v1/user_info",
        headers={"Authorization": f"Bearer {user_access_token}"},
    )
    if data.get("code") != 0:
        raise FeishuError(f"user_info error: {data}")
    return data["data"]


def save_user_access_token(user_id: int, token: str, expires_in: int) -> None:
    """登录后缓存 user_access_token,用于后续搜索人员等需要用户身份的接口。"""
    ttl = max(expires_in - 60, 60)
    redis_client.setex(USER_TOKEN_KEY.format(uid=user_id), ttl, token)


def get_user_access_token(user_id: int) -> str | None:
    return redis_client.get(USER_TOKEN_KEY.format(uid=user_id))


def _headers() -> dict[str, str]:
    # 同步接口使用；调用方需已 await 过 token 并缓存到 Redis
    token = redis_client.get(TOKEN_KEY)
    if not token:
        raise FeishuError("tenant_access_token missing, call get_tenant_access_token first")
    return {"Authorization": f"Bearer {token}"}


async def search_user(query: str, page_size: int = 20) -> list[dict[str, Any]]:
    """directory/v1/employees/search 支持 tenant_access_token,不需要用户授权。"""
    cache_key = f"feishu:search_user:{query}:{page_size}"
    cached = redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    token = await get_tenant_access_token()
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            f"{OPEN_API}/directory/v1/employees/search",
            headers={"Authorization": f"Bearer {token}"},
            params={"employee_id_type": "open_id"},
            json={
                "query": query,
                "page_request": {"page_size": page_size},
                "required_fields": [
                    "base_info.name.name",
                    "base_info.avatar.avatar_origin",
                    "base_info.email",
                    "base_info.departments",
                    "base_info.employee_id",
                ],
            },
        )
    if resp.status_code >= 400:
        logger.warning("feishu directory search -> %s %s", resp.status_code, resp.text)
        resp.raise_for_status()
    data = resp.json()
    if data.get("code") != 0:
        logger.warning("feishu directory search non-zero: %s", data)
        return []

    employees = (data.get("data") or {}).get("employees") or []

    out: list[dict[str, Any]] = []
    for emp in employees:
        base = emp.get("base_info") or {}
        oid = base.get("employee_id") or ""
        # name 实际路径: base.name.name.default_value
        name_wrap = base.get("name") or {}
        name_obj = name_wrap.get("name") if isinstance(name_wrap, dict) else None
        name = (name_obj or {}).get("default_value") if isinstance(name_obj, dict) else ""
        avatar_field = base.get("avatar") or {}
        avatar = avatar_field.get("avatar_origin") if isinstance(avatar_field, dict) else None
        email_field = base.get("email")
        if isinstance(email_field, dict):
            email = email_field.get("default_value") or None
        else:
            email = email_field or None
        depts = base.get("departments") or []
        first_dept = depts[0] if depts else {}
        first_dept_id = first_dept.get("department_id") or first_dept.get("open_department_id")
        dept_name_obj = first_dept.get("name") or {}
        first_dept_name = (
            dept_name_obj.get("default_value") if isinstance(dept_name_obj, dict) else (dept_name_obj or None)
        )
        out.append(
            {
                "open_id": oid,
                "name": name or "",
                "avatar": avatar,
                "department_id": first_dept_id,
                "department_name": first_dept_name,
                "email": email,
            }
        )

    redis_client.setex(cache_key, SEARCH_CACHE_TTL, json.dumps(out, ensure_ascii=False))
    return out


async def get_department(dept_id: str) -> dict[str, Any] | None:
    if not dept_id:
        return None
    cache_key = f"feishu:dept:{dept_id}"
    cached = redis_client.get(cache_key)
    if cached:
        return json.loads(cached)

    await get_tenant_access_token()
    data = await _get(
        f"{OPEN_API}/contact/v3/departments/{dept_id}",
        headers=_headers(),
        params={"department_id_type": "open_department_id"},
    )
    if data.get("code") != 0:
        return None
    dept = (data.get("data") or {}).get("department")
    if dept:
        redis_client.setex(cache_key, 300, json.dumps(dept, ensure_ascii=False))
    return dept


async def list_department_children(parent_id: str = "0") -> list[dict[str, Any]]:
    """获取子部门（parent_id='0' 即根下顶级中心）"""
    await get_tenant_access_token()
    data = await _get(
        f"{OPEN_API}/contact/v3/departments/{parent_id}/children",
        headers=_headers(),
        params={"department_id_type": "open_department_id", "page_size": 50},
    )
    if data.get("code") != 0:
        return []
    return (data.get("data") or {}).get("items") or []
