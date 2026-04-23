from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ORMBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class AwardOut(ORMBase):
    id: int
    code: str
    name: str
    description: str
    icon_url: str | None = None


class UserOut(ORMBase):
    id: int
    name: str
    avatar: str | None = None
    department_name: str | None = None
    role: str


class AuthMeOut(UserOut):
    feishu_open_id: str
    email: str | None = None


class LoginCallbackIn(BaseModel):
    code: str


class LoginFakeIn(BaseModel):
    """开发模式 mock 登录"""
    open_id: str = Field(min_length=1, max_length=128)
    name: str = Field(min_length=1, max_length=128)
    department_name: str | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: AuthMeOut


class NomineeInfo(BaseModel):
    open_id: str | None = None
    name: str
    avatar: str | None = None
    department_id: str | None = None
    department_name: str | None = None


class NominationCreate(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    content: str = Field(min_length=1, max_length=10000)
    award_id: int
    nominee: NomineeInfo
    project: str | None = Field(default=None, max_length=255)
    image_urls: list[str] = Field(default_factory=list, max_length=9)


class NominationImageOut(ORMBase):
    id: int
    url: str
    sort_order: int


class NominationListItem(ORMBase):
    id: int
    title: str
    award: AwardOut
    nominator: UserOut
    nominee_snapshot: dict
    like_count: int
    comment_count: int
    created_at: datetime
    images: list[NominationImageOut]
    # 列表里只取首图足矣，但保留 images 便于前端
    cover_url: str | None = None


class NominationDetail(ORMBase):
    id: int
    title: str
    content: str
    project: str | None
    status: str
    award: AwardOut
    nominator: UserOut
    nominee_snapshot: dict
    like_count: int
    comment_count: int
    liked_by_me: bool = False
    created_at: datetime
    images: list[NominationImageOut]


class CommentCreate(BaseModel):
    content: str = Field(min_length=1, max_length=1000)
    parent_id: int | None = None


class CommentOut(ORMBase):
    id: int
    content: str
    user: UserOut
    created_at: datetime
    parent_id: int | None = None
    reply_to_user: UserOut | None = None
    like_count: int = 0
    liked_by_me: bool = False


class PresignIn(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    content_type: str = Field(min_length=1, max_length=128)


class PresignOut(BaseModel):
    upload_url: str
    public_url: str
    key: str
    expires_in: int


class Page(BaseModel):
    total: int
    page: int
    size: int
    items: list


class AdminReviewIn(BaseModel):
    reason: str | None = Field(default=None, max_length=500)


class FeishuUserOut(BaseModel):
    open_id: str
    name: str
    avatar: str | None = None
    department_id: str | None = None
    department_name: str | None = None
    email: str | None = None


class FeishuDepartmentOut(BaseModel):
    id: str
    name: str
    parent_id: str | None = None
