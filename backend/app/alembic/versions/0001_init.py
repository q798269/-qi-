"""initial schema

Revision ID: 0001_init
Revises:
Create Date: 2026-04-20

"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0001_init"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("feishu_open_id", sa.String(128), nullable=False, unique=True),
        sa.Column("feishu_user_id", sa.String(128), nullable=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("avatar", sa.String(512), nullable=True),
        sa.Column("email", sa.String(256), nullable=True),
        sa.Column("department_id", sa.String(128), nullable=True),
        sa.Column("department_name", sa.String(256), nullable=True),
        sa.Column("role", sa.String(16), nullable=False, server_default="user"),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )
    op.create_index("ix_users_feishu_open_id", "users", ["feishu_open_id"])

    op.create_table(
        "awards",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("code", sa.String(64), nullable=False, unique=True),
        sa.Column("name", sa.String(128), nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("icon_url", sa.String(512), nullable=True),
        sa.Column("sort_order", sa.Integer, nullable=False, server_default="0"),
        sa.Column("enabled", sa.Boolean, nullable=False, server_default=sa.text("1")),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )

    op.create_table(
        "nominations",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("award_id", sa.BigInteger, sa.ForeignKey("awards.id"), nullable=False),
        sa.Column("nominator_user_id", sa.BigInteger, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("nominee_open_id", sa.String(128), nullable=True),
        sa.Column("nominee_snapshot", sa.JSON, nullable=False),
        sa.Column("project", sa.String(255), nullable=True),
        sa.Column("status", sa.String(16), nullable=False, server_default="pending"),
        sa.Column("reject_reason", sa.String(512), nullable=True),
        sa.Column("like_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("comment_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("reviewed_at", sa.DateTime, nullable=True),
        sa.Column("reviewed_by", sa.BigInteger, sa.ForeignKey("users.id"), nullable=True),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )
    op.create_index("idx_nom_status_created", "nominations", ["status", "created_at"])
    op.create_index("idx_nom_status_like", "nominations", ["status", "like_count"])
    op.create_index("ix_nominations_status", "nominations", ["status"])
    op.create_index("ix_nominations_created_at", "nominations", ["created_at"])

    op.create_table(
        "nomination_images",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column(
            "nomination_id",
            sa.BigInteger,
            sa.ForeignKey("nominations.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("url", sa.String(1024), nullable=False),
        sa.Column("sort_order", sa.Integer, nullable=False, server_default="0"),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )

    op.create_table(
        "comments",
        sa.Column("id", sa.BigInteger, primary_key=True, autoincrement=True),
        sa.Column(
            "nomination_id",
            sa.BigInteger,
            sa.ForeignKey("nominations.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("user_id", sa.BigInteger, sa.ForeignKey("users.id"), nullable=False),
        sa.Column(
            "parent_id",
            sa.BigInteger,
            sa.ForeignKey("comments.id", ondelete="CASCADE"),
            nullable=True,
        ),
        sa.Column(
            "reply_to_user_id",
            sa.BigInteger,
            sa.ForeignKey("users.id"),
            nullable=True,
        ),
        sa.Column("content", sa.String(1000), nullable=False),
        sa.Column("like_count", sa.Integer, nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        sa.Column("deleted_at", sa.DateTime, nullable=True),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )
    op.create_index("ix_comments_nomination_id", "comments", ["nomination_id"])
    op.create_index("ix_comments_created_at", "comments", ["created_at"])
    op.create_index("ix_comments_parent_id", "comments", ["parent_id"])

    op.create_table(
        "comment_likes",
        sa.Column(
            "comment_id",
            sa.BigInteger,
            sa.ForeignKey("comments.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("user_id", sa.BigInteger, sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )

    op.create_table(
        "likes",
        sa.Column(
            "nomination_id",
            sa.BigInteger,
            sa.ForeignKey("nominations.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("user_id", sa.BigInteger, sa.ForeignKey("users.id"), primary_key=True),
        sa.Column("created_at", sa.DateTime, server_default=sa.func.now()),
        mysql_engine="InnoDB",
        mysql_charset="utf8mb4",
    )

    # seed awards
    op.execute(
        """
        INSERT INTO awards (code, name, description, sort_order, enabled) VALUES
        ('gold_keyboard', '金键盘', '最有软件思维的硬件工程师/团队。', 1, 1),
        ('gold_wrench', '金扳手', '最能解决物理问题的软件工程师/团队。', 2, 1)
        """
    )


def downgrade() -> None:
    op.drop_table("likes")
    op.drop_table("comment_likes")
    op.drop_table("comments")
    op.drop_table("nomination_images")
    op.drop_table("nominations")
    op.drop_table("awards")
    op.drop_table("users")
