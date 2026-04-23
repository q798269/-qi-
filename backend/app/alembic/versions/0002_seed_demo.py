"""seed demo nominations

Revision ID: 0002_seed_demo
Revises: 0001_init
Create Date: 2026-04-20

仅用于本地/演示环境快速看效果。回滚：alembic downgrade -1
"""
from __future__ import annotations

import json
from datetime import datetime, timedelta

import sqlalchemy as sa
from alembic import op

revision = "0002_seed_demo"
down_revision = "0001_init"
branch_labels = None
depends_on = None


DEMO_NOMINATORS = [
    ("seed:demo:u1", "李明", "工程中心", "https://i.pravatar.cc/150?img=12"),
    ("seed:demo:u2", "王芳", "运营中心", "https://i.pravatar.cc/150?img=20"),
    ("seed:demo:u3", "张伟", "算法中心", "https://i.pravatar.cc/150?img=33"),
    ("seed:demo:u4", "陈静", "数据中心", "https://i.pravatar.cc/150?img=45"),
]


# (title, content, award_code, nominee_name, nominee_dept, project, like, comment, days_ago, image_seeds)
DEMO_NOMINATIONS = [
    (
        "凌晨三点的救火队长",
        "上线前夜核心服务出现内存泄漏,他独自排查到凌晨四点定位问题并修复,第二天准时上线。这种担当让人佩服。",
        "gold_keyboard", "赵磊", "工程中心", "支付网关 v2", 128, 24, 2,
        ["var-star-1a", "var-star-1b"],
    ),
    (
        "把繁琐文档写成艺术",
        "新人接手项目时一头雾水,她主动梳理了一份长达 60 页的入门手册,图文并茂,今年新同学几乎人手一本。",
        "gold_wrench", "孙婷", "运营中心", None, 96, 18, 5,
        ["var-star-2a"],
    ),
    (
        "一行代码省下一台机器",
        "他重写了搜索召回的 ranking 逻辑,QPS 提升 40%,机器规模反而砍掉一半。",
        "gold_keyboard", "周浩", "算法中心", "搜索体验优化", 215, 31, 8,
        ["var-star-3a", "var-star-3b", "var-star-3c"],
    ),
    (
        "永远在线的客服一姐",
        "凡是被她接待过的客户都成了铁粉。半年里 NPS 单人贡献提升 12 分。",
        "gold_wrench", "吴敏", "运营中心", None, 78, 12, 11,
        ["var-star-4a"],
    ),
    (
        "数据看板背后的隐形英雄",
        "默默优化了 BI 平台的查询缓存,让全公司同学打开报表时间从 18s 降到 2s。",
        "gold_keyboard", "黄强", "数据中心", "BI 平台优化", 145, 9, 14,
        ["var-star-5a", "var-star-5b"],
    ),
    (
        "把客户当家人",
        "她记得每一位重点客户的生日和喜好,续约率今年 99%。",
        "gold_wrench", "林雪", "运营中心", "重点客户运营", 62, 8, 18,
        ["var-star-6a"],
    ),
    (
        "组里最年轻的技术 mentor",
        "实习生跟他一个月就独立提 PR,组里出了三个晋升名额。",
        "gold_keyboard", "刘洋", "工程中心", None, 102, 15, 23,
        ["var-star-7a", "var-star-7b"],
    ),
    (
        "用算法守护用户钱包",
        "上线了实时反欺诈模型,季度内拦截可疑交易 37 万笔。",
        "gold_keyboard", "郑斌", "算法中心", "反欺诈引擎", 188, 27, 30,
        ["var-star-8a", "var-star-8b"],
    ),
    (
        "运营活动的灵魂玩家",
        "她策划的春季用户回归活动 ROI 创历史新高。",
        "gold_wrench", "韩雪琴", "运营中心", "春季回归季", 91, 14, 42,
        ["var-star-9a"],
    ),
    (
        "把混乱数据梳理成金矿",
        "重新设计了用户标签体系,下游 12 个业务都受益。",
        "gold_keyboard", "彭浩", "数据中心", "用户标签 v3", 73, 6, 55,
        ["var-star-10a", "var-star-10b"],
    ),
    (
        "故障复盘会上的清醒声音",
        "每次复盘他都能提出可落地的改进项,今年线上事故下降 40%。",
        "gold_keyboard", "高远", "工程中心", None, 54, 5, 70,
        ["var-star-11a"],
    ),
    (
        "把每一次售后都做成口碑",
        "客户投诉到她手里基本都能转化为推荐人。",
        "gold_wrench", "白露", "运营中心", None, 47, 7, 85,
        ["var-star-12a"],
    ),
]


def _img(seed: str) -> str:
    return f"https://picsum.photos/seed/{seed}/600/800"


def upgrade() -> None:
    bind = op.get_bind()

    user_ids: dict[str, int] = {}
    for open_id, name, dept, avatar in DEMO_NOMINATORS:
        bind.execute(
            sa.text(
                "INSERT INTO users (feishu_open_id, name, avatar, department_name, role) "
                "VALUES (:oid, :n, :av, :d, 'user')"
            ),
            {"oid": open_id, "n": name, "av": avatar, "d": dept},
        )
        row = bind.execute(
            sa.text("SELECT id FROM users WHERE feishu_open_id = :oid"),
            {"oid": open_id},
        ).fetchone()
        user_ids[open_id] = row[0]

    award_rows = bind.execute(sa.text("SELECT id, code FROM awards")).fetchall()
    awards = {code: aid for aid, code in award_rows}

    nominator_keys = list(user_ids.keys())

    for idx, (title, content, code, nominee_name, nominee_dept, project,
              likes, comments, days_ago, image_seeds) in enumerate(DEMO_NOMINATIONS):
        nominator_id = user_ids[nominator_keys[idx % len(nominator_keys)]]
        award_id = awards[code]
        snapshot = {
            "open_id": f"seed:demo:nominee:{idx}",
            "name": nominee_name,
            "avatar": f"https://i.pravatar.cc/150?img={50 + idx}",
            "department_id": None,
            "department_name": nominee_dept,
        }
        created = datetime.utcnow() - timedelta(days=days_ago, hours=idx)

        result = bind.execute(
            sa.text(
                "INSERT INTO nominations "
                "(title, content, award_id, nominator_user_id, nominee_open_id, "
                " nominee_snapshot, project, status, like_count, comment_count, created_at) "
                "VALUES (:t, :c, :aw, :nu, :no, :ns, :p, 'approved', :lk, :cm, :ct)"
            ),
            {
                "t": title, "c": content, "aw": award_id, "nu": nominator_id,
                "no": snapshot["open_id"], "ns": json.dumps(snapshot, ensure_ascii=False),
                "p": project, "lk": likes, "cm": comments, "ct": created,
            },
        )
        nid = result.lastrowid

        for s_idx, seed in enumerate(image_seeds):
            bind.execute(
                sa.text(
                    "INSERT INTO nomination_images (nomination_id, url, sort_order) "
                    "VALUES (:nid, :u, :so)"
                ),
                {"nid": nid, "u": _img(seed), "so": s_idx},
            )


def downgrade() -> None:
    bind = op.get_bind()
    bind.execute(sa.text(
        "DELETE n, ni FROM nominations n "
        "LEFT JOIN nomination_images ni ON ni.nomination_id = n.id "
        "JOIN users u ON u.id = n.nominator_user_id "
        "WHERE u.feishu_open_id LIKE 'seed:demo:%'"
    ))
    bind.execute(sa.text("DELETE FROM users WHERE feishu_open_id LIKE 'seed:demo:%'"))
