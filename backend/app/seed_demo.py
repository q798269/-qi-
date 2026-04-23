"""生成大量 demo 数据：用户 / 提名 / 评论 / 点赞。

Usage (docker):
    docker compose exec backend python -m app.seed_demo [N]

N 为提名数量，默认 60。重复运行会在原有数据之上追加。
"""
from __future__ import annotations

import random
import sys
from datetime import datetime, timedelta

from sqlalchemy import select

from app.core.db import SessionLocal
from app.models import (
    Award,
    Comment,
    CommentLike,
    Like,
    Nomination,
    NominationImage,
    User,
)

FIRST_NAMES = ["子轩", "一鸣", "嘉怡", "思成", "梓萱", "俊杰", "浩然", "欣怡", "奕辰", "语桐",
               "明远", "若曦", "天佑", "雅静", "博文", "婉清", "晨曦", "乐瑶", "昊宇", "诗涵"]
SURNAMES = ["王", "李", "张", "刘", "陈", "杨", "赵", "黄", "周", "吴", "徐", "孙", "马", "朱", "林"]
DEPTS = ["硬件研发部", "软件研发部", "测试部", "产品设计部", "结构设计部",
         "供应链", "客服中心", "市场部", "人力资源", "IT基础架构组"]

TITLES_KB = [
    "把 FPGA 调试脚本写成了一键工具",
    "三行 bash 替代了整条人工流水线",
    "给示波器写了个 Web 看板",
    "自动生成 BOM 差异报告",
    "把烧录台从 30 分钟压到 3 分钟",
    "给万用表做了数据采集中间件",
    "用 Python 重写了 ATE 测试脚本",
    "做了个板级信号自动对齐小工具",
    "把 EDA 里重复的操作全脚本化了",
    "Jenkins 流水线帮硬件每日自动跑回归",
]
TITLES_WR = [
    "软件同学亲手拧螺丝救回了样机",
    "上手排查散热风道问题",
    "画了一套产测治具线路图",
    "驻场产线两周解决良率问题",
    "凭 EMC 直觉定位到电源寄生回路",
    "软件写完还顺手做了结构件改模",
    "把天线方向图自己拿到暗室扫了",
    "从示波器看出了固件时序 bug",
    "带软件团队学会了看原理图",
    "凌晨在产线陪拉了三轮贴片",
]

CONTENT_TEMPLATES = [
    "这次{proj}项目进度原本很紧，{who}硬是把{what}做了出来，救了全组一命。",
    "{who}的工作真的让我刮目相看——{what}，这不是他本职但他做得比谁都好。",
    "提名理由：{what}。看似小事，但{who}每一次都主动顶上，从来不推。",
    "{proj}上线前夜，{who}一个人{what}，第二天大家才发现问题根本没出现。",
    "一个软件背景的工程师{what}，{who}做到了。",
    "不声不响地{what}，{who}是这个团队的秘密武器。",
]

COMMENT_POOL = [
    "厉害啊！", "实至名归 👍", "这就是我说的那个人！", "给跪了", "羡慕一波",
    "这种人多几个咱们项目就好办了", "学到了", "哈哈哈哈太真实了",
    "同组的表示感谢", "救命我也经历过这个", "这才叫工程师精神",
    "真的很强，建议金奖", "之前合作过，靠谱", "必须顶", "期待今年能评上",
    "我跟他一个办公室，天天加班", "所以说跨界的才是最强的", "顶一个",
    "数据我看过，确实漂亮", "这谁教的？"
]
REPLY_POOL = [
    "哈哈同感", "说得对", "+1", "我也觉得", "说到心坎里了", "同意",
    "真的真的", "懂的都懂", "不过也确实辛苦", "强"
]

AVATARS = [f"https://api.dicebear.com/7.x/thumbs/svg?seed={i}" for i in range(1, 60)]
IMAGES = [
    f"https://picsum.photos/seed/vs-{i}/800/1000" for i in range(1, 200)
]


def rand_name() -> str:
    return random.choice(SURNAMES) + random.choice(FIRST_NAMES)


def ensure_users(db, count: int) -> list[User]:
    existing = db.scalars(select(User)).all()
    need = max(0, count - len(existing))
    created: list[User] = list(existing)
    for i in range(need):
        name = rand_name()
        u = User(
            feishu_open_id=f"demo_{random.randint(10**8, 10**9)}_{i}",
            name=name,
            avatar=random.choice(AVATARS),
            department_name=random.choice(DEPTS),
            role="user",
        )
        db.add(u)
        created.append(u)
    db.flush()
    return created


def make_nomination(db, users: list[User], awards: list[Award]) -> Nomination:
    award = random.choice(awards)
    nominator = random.choice(users)
    nominee = random.choice(users)
    is_kb = award.code == "gold_keyboard"
    title = random.choice(TITLES_KB if is_kb else TITLES_WR)
    what = title.lower()
    content = random.choice(CONTENT_TEMPLATES).format(
        who=nominee.name, what=what, proj=random.choice(["北斗", "启明", "飞轮", "银河", "极光", "蜂鸟"]),
    ) + "\n\n" + random.choice(CONTENT_TEMPLATES).format(
        who=nominee.name, what=what, proj="本期",
    )
    days_ago = random.randint(0, 120)
    created_at = datetime.utcnow() - timedelta(days=days_ago, hours=random.randint(0, 23))

    n = Nomination(
        title=title,
        content=content,
        award_id=award.id,
        nominator_user_id=nominator.id,
        nominee_open_id=nominee.feishu_open_id,
        nominee_snapshot={
            "open_id": nominee.feishu_open_id,
            "name": nominee.name,
            "avatar": nominee.avatar,
            "department_name": nominee.department_name,
        },
        project=random.choice([None, "北斗", "启明", "飞轮", "银河"]),
        status="approved",
        like_count=0,
        comment_count=0,
        created_at=created_at,
    )
    db.add(n)
    db.flush()

    # images 0~4
    img_count = random.choices([0, 1, 2, 3, 4], weights=[2, 4, 3, 2, 1])[0]
    for idx in range(img_count):
        db.add(NominationImage(
            nomination_id=n.id, url=random.choice(IMAGES), sort_order=idx,
        ))

    # likes
    liker_count = random.randint(0, min(40, len(users)))
    likers = random.sample(users, liker_count)
    for u in likers:
        db.add(Like(nomination_id=n.id, user_id=u.id))
    n.like_count = liker_count

    # comments (顶层 3~12 条，每条再 0~4 回复)
    top_count = random.randint(3, 12)
    total_comments = 0
    top_ids: list[int] = []
    for _ in range(top_count):
        cu = random.choice(users)
        c = Comment(
            nomination_id=n.id,
            user_id=cu.id,
            content=random.choice(COMMENT_POOL),
            created_at=created_at + timedelta(minutes=random.randint(1, 60 * 24 * 2)),
            like_count=0,
        )
        db.add(c)
        db.flush()
        top_ids.append(c.id)
        total_comments += 1

        # 顶层评论的点赞（拉开差距，方便测"热评"）
        cl_count = random.choices([0, 0, 1, 3, 8, 20], weights=[3, 2, 2, 2, 2, 1])[0]
        cl_count = min(cl_count, len(users))
        for lu in random.sample(users, cl_count):
            db.add(CommentLike(comment_id=c.id, user_id=lu.id))
        c.like_count = cl_count

        # 回复
        reply_count = random.randint(0, 4)
        for _ in range(reply_count):
            ru = random.choice(users)
            r = Comment(
                nomination_id=n.id,
                user_id=ru.id,
                parent_id=c.id,
                reply_to_user_id=cu.id,
                content=random.choice(REPLY_POOL),
                created_at=c.created_at + timedelta(minutes=random.randint(1, 60 * 12)),
                like_count=random.randint(0, 5),
            )
            db.add(r)
            total_comments += 1

    n.comment_count = total_comments
    return n


def main(n_nominations: int = 60) -> None:
    db = SessionLocal()
    try:
        awards = db.scalars(select(Award).where(Award.enabled.is_(True))).all()
        if not awards:
            print("未找到奖项，请先跑 alembic upgrade head")
            return
        users = ensure_users(db, count=40)
        print(f"users: {len(users)}")
        for i in range(n_nominations):
            make_nomination(db, users, awards)
            if (i + 1) % 10 == 0:
                db.commit()
                print(f"  committed {i + 1}/{n_nominations}")
        db.commit()
        print(f"done. inserted {n_nominations} nominations.")
    finally:
        db.close()


if __name__ == "__main__":
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 60
    main(n)
