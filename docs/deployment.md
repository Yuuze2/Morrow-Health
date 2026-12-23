# 公网部署与复验

[演示](https://morrow-health-yuuze2.wayback654.chatgpt.site) · [公网双端验证](https://github.com/Yuuze2/Morrow-Health/actions/runs/51298851064) · [全套 CI](https://github.com/Yuuze2/Morrow-Health/actions/workflows/ci.yml)

开发和 CI 直接运行 Next.js 的 Node.js 服务。在线演示使用同一个 Next.js 生产构建的首页和静态资源，API 入口使用相同的六组 Route Handlers。Sites 的 Cloudflare Worker 负责同源路由，Supabase Edge Functions 承载需要连接 PostgreSQL 的部分。浏览器不用登录托管服务。

```mermaid
flowchart LR
  B[浏览器] -->|HTTPS| W[站点 Worker]
  W -->|静态请求| N[Next.js 生产资源]
  W -->|固定地址与服务密钥| E[Supabase Edge Function]
  E --> H[NextRequest 与路由]
  H --> S[原有鉴权、校验与业务服务]
  S --> P[Prisma PG adapter]
  P -->|TLS| D[(PostgreSQL)]
```

## 可复现的打包方式

在仓库根目录按 README 安装依赖后执行下列命令。普通本地开发不需要这条部署分支。

```sh
pnpm build
node scripts/edge/prepare.mjs
```

脚本把工具的锁文件和部署适配代码复制到 `tmp/hosting/tools`，只在生成的 Prisma schema 副本启用 client 引擎。表、枚举和约束沿用原迁移。产物包括站点入口 `tmp/hosting/worker/index.js` 和 `tmp/hosting/tools/supabase/functions/morrow/index.ts`。后者用 esbuild 打包路由、算法、Zod 校验、Prisma 和 WebAssembly 查询编译器。在 Deno 使用 PrismaPg 代替本机二进制引擎。更新 Prisma 或 Next.js 后需重新检查适配入口和公网流程。

## 配置边界

1. 在单独的 PostgreSQL schema `morrow` 上用迁移角色运行两条迁移。应用角色的 search_path 首项设为 morrow，允许读和插入五张业务表、更新测评和订阅的 status、first_activated_at。角色不能修改已生成的报告。实测 anon 和 authenticated 无权使用该 schema。
2. Supabase 函数侧通过 Secrets 配置 `MORROW_DB`、`MORROW_CA`、`MORROW_GATE`、`APP_ORIGIN` 和 `SESSION_TTL_SECONDS`。数据库地址使用受限账号与连接池，CA 为 PEM 的 Base64 内容。TLS 校验开启。源为实际站点 HTTPS origin，有效期为 604800 秒。
3. 在 Supabase 发布 morrow，入口使用独立的随机 32 字节十六进制服务密钥，关闭平台用户 JWT 检查。函数校验服务密钥后才重建原始请求。应用使用自己的不透明 Session。站点侧仅配置 `MORROW_API` 为完整函数地址和 `MORROW_GATE` 为相同服务密钥，两项均放入托管环境的秘密配置。运行时才读取。
4. Worker 只代理受支持的路径到固定地址。转交原始方法、来源、查询、正文和 sessionId。网关过滤其他 Cookie 和托管身份头，拒绝上游重定向，业务响应一律 no-store。会话由应用签发，外层只在新建成功时返回 Set-Cookie。密钥、数据库地址和样本凭证均不进入网页资源或仓库。

## 远程验证

从 Actions 手动运行 Public browser check，或在装好 Chromium 的机器执行下面的命令。两者都会在演示环境写入新的虚构数据。日常 CI 只使用临时 PostgreSQL。

```sh
pnpm exec playwright test --config scripts/hosted.config.mjs
pnpm exec node scripts/hosted-report.mjs
```

第一条复用移动端完整场景，包含并行的另一浏览器上下文。第二条从 390 和 1440 像素的全新浏览器打开站点，检查进度恢复、原始 JSON、关闭弹窗、开通、重放、Cookie 属性和刷新，保存 18 张界面截图。工作流将截图保存七天。2026-12-23 在 GitHub runner 通过，同日开发机到托管域名的线路收到 Cloudflare 403。首次本机公网试跑使用的短期转发已结束。
