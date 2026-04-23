from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", case_sensitive=False)

    app_env: Literal["dev", "prod", "test"] = "dev"
    app_secret: str = "change-me"
    jwt_expire_minutes: int = 720

    database_url: str = "mysql+pymysql://app:app@localhost:3306/variable_star?charset=utf8mb4"
    redis_url: str = "redis://localhost:6379/0"

    feishu_app_id: str = ""
    feishu_app_secret: str = ""
    feishu_redirect_uri: str = "http://localhost:5173/login/callback"

    s3_endpoint: str = "http://localhost:9000"
    s3_public_endpoint: str = "http://localhost:9000"
    s3_region: str = "us-east-1"
    s3_bucket: str = "variable-star"
    s3_access_key: str = ""
    s3_secret_key: str = ""
    s3_force_path_style: bool = True

    dev_fake_login: bool = False
    admin_open_ids: str = ""  # comma-separated

    @property
    def admin_open_id_set(self) -> set[str]:
        return {x.strip() for x in self.admin_open_ids.split(",") if x.strip()}

    cors_allow_origins: str = "http://localhost:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [x.strip() for x in self.cors_allow_origins.split(",") if x.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
