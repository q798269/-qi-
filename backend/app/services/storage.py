from __future__ import annotations

import uuid
from datetime import timedelta

import boto3
from botocore.client import Config

from app.core.config import settings


def _client():
    # 前端直传：用户浏览器访问的是 S3_PUBLIC_ENDPOINT
    # 签名必须基于最终访问的 host，否则 MinIO 会判定签名不匹配
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_public_endpoint,
        region_name=settings.s3_region,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key,
        config=Config(s3={"addressing_style": "path" if settings.s3_force_path_style else "auto"}),
    )


def presign_put(filename: str, content_type: str, expires: int = 600) -> tuple[str, str, str]:
    """返回 (upload_url, public_url, key)"""
    ext = ""
    if "." in filename:
        ext = "." + filename.rsplit(".", 1)[-1].lower()[:6]
    key = f"nominations/{uuid.uuid4().hex}{ext}"

    client = _client()
    upload_url = client.generate_presigned_url(
        "put_object",
        Params={"Bucket": settings.s3_bucket, "Key": key, "ContentType": content_type},
        ExpiresIn=expires,
    )
    # 公网地址（MinIO 场景下 host 与内网不同）
    base = settings.s3_public_endpoint.rstrip("/")
    public_url = f"{base}/{settings.s3_bucket}/{key}"
    return upload_url, public_url, key
