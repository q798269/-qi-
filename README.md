# Variable Star · 提名展示平台

内部员工提名/表彰平台。金键盘 + 金扳手两个奖项，小红书风格浏览，飞书 SSO 登录。

## 功能

- 飞书 SSO 登录 + JWT 会话
- 提名：实时搜索飞书同事、选奖项、填理由、上传图片
- 主页：双列瀑布流（综合排序 / 最热 / 最新 / 最近三个月）
- 详情页：图文 · 点赞 · 评论
- 管理后台：表格审核（先审后发）· 通过/拒绝 · Excel 导出
- 奖项解读页

## 技术栈

| 层 | 选型 |
| --- | --- |
| 前端 | React 18 + Vite + TypeScript + Tailwind + TanStack Query |
| 后端 | FastAPI + SQLAlchemy 2 + Alembic + Pydantic v2 |
| 存储 | MySQL 8.0 · Redis · S3/MinIO |
| 部署 | Docker · K8s · Helm |

## 本地开发

```bash
cp .env.example .env
# 编辑 .env 配置飞书 App / S3；开发阶段可保持 DEV_FAKE_LOGIN=true
docker compose up --build
```

- Web:      http://localhost:5173
- API:      http://localhost:8000/api/health
- MinIO UI: http://localhost:9001  (minioadmin / minioadmin)

首次启动会执行 Alembic 迁移并种子两个奖项（`金键盘` / `金扳手`）。

### 开发登录

`.env` 中 `DEV_FAKE_LOGIN=true` 时，登录页有 "开发登录" 折叠项，可用任意 open_id 进入，方便没有飞书应用也能开发 UI。

### 提升为管理员

将飞书 `open_id` 添加到 `.env` 的 `ADMIN_OPEN_IDS`（逗号分隔），该用户下次登录即自动成为 admin；或直接 MySQL：

```sql
UPDATE users SET role='admin' WHERE feishu_open_id='xxx';
```

## 飞书应用权限

后端调用的主要接口：

- `authen/v1/oidc/access_token`、`authen/v1/user_info` — SSO 登录
- `search/v1/user` — 实时搜索同事
- `contact/v3/users/batch`、`contact/v3/departments/:id`、`contact/v3/departments/children` — 部门信息

在飞书开放平台给应用授予对应的 "通讯录" 读权限即可。

## 部署（K8s / Helm）

```bash
# 构建并推送镜像（请替换为你的 registry）
docker build -t ghcr.io/your-org/variable-star-backend:0.1.0  -f deploy/docker/Dockerfile.backend  backend
docker build -t ghcr.io/your-org/variable-star-frontend:0.1.0 -f deploy/docker/Dockerfile.frontend frontend
docker push ghcr.io/your-org/variable-star-backend:0.1.0
docker push ghcr.io/your-org/variable-star-frontend:0.1.0

# 创建 Secret（APP_SECRET / FEISHU_* / S3_* / ADMIN_OPEN_IDS）
kubectl create secret generic variable-star-secret \
  --from-literal=APP_SECRET=xxx \
  --from-literal=FEISHU_APP_ID=cli_xxx \
  --from-literal=FEISHU_APP_SECRET=xxx \
  --from-literal=FEISHU_REDIRECT_URI=https://nominate.example.com/login/callback \
  --from-literal=S3_ENDPOINT=https://oss-cn-hangzhou.aliyuncs.com \
  --from-literal=S3_PUBLIC_ENDPOINT=https://cdn.example.com \
  --from-literal=S3_BUCKET=variable-star \
  --from-literal=S3_ACCESS_KEY=xxx \
  --from-literal=S3_SECRET_KEY=xxx \
  --from-literal=ADMIN_OPEN_IDS=ou_xxx

kubectl create secret generic variable-star-mysql-secret \
  --from-literal=mysql-password=xxx \
  --from-literal=mysql-root-password=xxx \
  --from-literal=MYSQL_PASSWORD=xxx

helm dep update deploy/helm/variable-star
helm upgrade --install variable-star deploy/helm/variable-star \
  --namespace variable-star --create-namespace \
  -f deploy/helm/variable-star/values.yaml
```

## 目录

```
backend/          FastAPI 应用
frontend/         React + Vite 前端
deploy/docker/    Dockerfile（backend / frontend / frontend.dev）
deploy/helm/      Helm chart
docker-compose.yml 本地一键栈
```

## 后续计划

- 飞书机器人通知审核结果
- 关键词搜索支持被提名人姓名
- 详情页图片轮播（而非纵向列表）
- 评论软删除后台界面
