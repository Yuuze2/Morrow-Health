# Morrow Health

[![CI](https://github.com/Yuuze2/Morrow-Health/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Yuuze2/Morrow-Health/actions/workflows/ci.yml)

[在线演示](https://morrow-health-yuuze2.wayback654.chatgpt.site) · [公网浏览器验收](https://github.com/Yuuze2/Morrow-Health/actions/runs/51298851064) · [验证记录](docs/release.md) · [API 与 cURL](docs/api.md) · [AI 协作复盘](docs/ai-collaboration.md)

Morrow 是一个免注册的三步健康测评。用户填写七项信息，离开后可以从上次确认的步骤继续。提交后先看到 BMI 和目标体重差，确认模拟支付后再查看每日建议摄入量与预计目标日期。全程无需银行卡，模拟支付不会扣款。

![Morrow 首页面向手机与桌面浏览器](docs/screenshots/home.png)

| 设定目标 | 免费报告 | 确认开通 | 完整报告 |
| --- | --- | --- | --- |
| ![体重输入](docs/screenshots/goal.png) | ![免费结果](docs/screenshots/free.png) | ![支付弹窗](docs/screenshots/dialog.png) | ![会员结果](docs/screenshots/report.png) |

## 在线体验

演示站点由 Sites 托管 Next.js 生产页面，Supabase Edge Functions 执行同一组 Route Handlers。无需注册或开发者账号。[部署与验证方法](docs/deployment.md)包含浏览器证据和环境配置。验收时一条网络线路访问首页收到 Cloudflare 403，GitHub Actions 能直接访问。遇到 403 可按下方步骤在本地运行，使用全新的会话体验。

## 两分钟复现

用虚构样本体验。选择女、34 岁、减重，输入 165 cm、72.5 kg、65 kg。保存第二步后关掉标签页，在同一浏览器重开，应回到运动频率。选择「从不」并确认提交。

- 免费报告显示 BMI **26.63**，距目标 **7.5 kg**。打开弹窗后选择「稍后再说」，权限保持不变。
- 确认模拟支付后，报告增加 **1539 kcal/天** 和提交日后 **105 天**的日期。刷新后仍能读取同一份报告。
- 用无痕窗口打开可从头测评。已支付样本的专用 Cookie 随交付材料单独提供，用法见下方。

## 本地启动

准备 Node.js 24、pnpm 12.15.0 和运行中的 Docker。首次使用下面的命令创建独立开发库。脚本绑定回环随机端口，生成随机密码，区分迁移与运行角色，写入仅当前用户可读的 `.env`。已有配置时会停止。

```sh
git clone https://github.com/Yuuze2/Morrow-Health.git
cd Morrow-Health
pnpm install --frozen-lockfile
pnpm exec node scripts/dev-db.mjs
pnpm exec prisma generate
pnpm dev
```

访问 [http://localhost:3000](http://localhost:3000)。后续直接用 `pnpm dev`。开发库容器名为 `morrow-dev`，可用 `docker stop morrow-dev` 和 `docker start morrow-dev` 停启。生产构建使用 `pnpm build && pnpm start`。

已有 PostgreSQL 时，从 [.env.example](.env.example) 复制配置，跳过初始化脚本，执行 `pnpm exec prisma migrate deploy` 并按[数据库说明](docs/database.md)分配权限。

| 变量 | 用途 |
| --- | --- |
| `DATABASE_URL` | 服务端受限连接。可读写评估所需表，禁止修改历史结果 |
| `MIGRATION_DATABASE_URL` | 同库同 schema 的迁移连接，部署迁移时单独提供 |
| `APP_ORIGIN` | 浏览器实际源，包括协议和非默认端口，末尾无斜杠。线上用 HTTPS |
| `SESSION_TTL_SECONDS` | 默认 604800，服务端与 Cookie 共用七天有效期 |
| `TEST_DATABASE_URL` | 仅外部测试库模式需要。Docker 套件自动生成，限定回环地址、专用角色和以 `_test` 结尾的库 |

## 系统与业务流程

Next.js App Router 让页面与六个 HTTP 操作同源。TypeScript 配合 Zod 在运行时校验输入与返回值。Prisma 管理迁移和短事务，PostgreSQL 的约束、条件写和行锁让多个实例共用一份状态。

```mermaid
flowchart LR
  B["浏览器与 HttpOnly Cookie"] --> H["Next.js Route Handlers"]
  H --> A["会话、来源、Zod"]
  A --> S["测评、结果、订阅服务"]
  S --> V["health-v1 纯函数"]
  S --> P["Prisma 事务与参数化查询"]
  P --> D[("PostgreSQL")]
  S --> O["严格 DTO / no-store"]
  O --> B
```

```mermaid
flowchart TD
  Start["打开页面"] --> R{"有有效会话？"}
  R -->|否| New["显式开始并创建草稿"]
  R -->|是| Resume["读取进度"]
  New --> Form["分步填写并保存"]
  Resume -->|未完成| Form
  Form -->|断网或冲突| Check["读回整步并由用户确认"]
  Check --> Form
  Form --> Review["核对七项答案"]
  Review -->|修改| Form
  Review -->|确认提交| Freeze["同一事务冻结答案并写入结果"]
  Resume -->|已完成| Read["按当前订阅读取结果"]
  Freeze --> Read
  Read -->|免费| Preview["BMI 与体重差"]
  Preview --> Dialog["会员弹窗"]
  Dialog -->|关闭| Preview
  Dialog -->|确认| Pay["POST /pay 条件开通"]
  Pay -->|成功或响应丢失| Read
  Read -->|会员| Full["完整报告"]
```

## 数据模型与一致性

![五表实体关系及主外键](docs/er.png)

[Mermaid 源图](docs/er.mmd) · [SQL 约束](prisma/migrations) · [技术决策](docs/decisions.md)

- **归属**　服务端用 32 字节随机值签发 `sessionId`，只保存 SHA-256 摘要。Cookie 启用 HttpOnly、Secure 和 SameSite=Lax。每次从有效会话推导用户，写请求校验来源。
- **并发**　[保存与提交](src/server/assessment/service.ts)竞争同一测评行。条件包含所有者、draft 和 expectedRevision。整步同值重放不升版，不同值冲突返回 409。提交冻结与结果插入共用短事务，失败一起回滚。
- **权限**　[结果查询](src/server/result/service.ts)用用户和来源版本关联订阅与结果。SQL 的 CASE 限制付费列，严格 DTO 只构造允许的字段。免费阶段前端仅根据自己的输入算体重差。
- **支付**　[开通服务](src/server/subscription/service.ts)只更新 inactive 行，保留首次开通时间。事务内复查完整结果，交付失败就回滚。响应丢失先重读，只有 full 才展示会员指标。

## 算法与版本

[health-v1](src/server/health/v1.ts) 采用项目约定的演示公式。体重以 0.1 kg 整数持久化，最后一步才舍入。首次成功提交保存算法版本、来源版本、UTC 生成时间与三项结果。升级时向[注册表](src/server/health/registry.ts)添加新版本，历史报告直接读原值。

| 指标 | 规则 |
| --- | --- |
| BMI | 体重 kg 除以身高 m 的平方，四舍五入至两位小数。减重目标按未舍入值校验 BMI ≥ 18.5 |
| 每日摄入量 | (10 × 体重 kg + 6.25 × 身高 cm − 5 × 年龄 + 性别系数) × 运动系数 × 目标系数，四舍五入取整 |
| 日期 | 提交的 UTC 日历日加上⌈体重差 kg × 14⌉ 天。维持目标取提交日 |

性别系数女 −161、男 5。运动频率从不、每月数次、每周数次、几乎每天依次取 1.2、1.3、1.5、1.7。减重系数 0.9，维持系数 1。

## HTTP 接口

| 请求 | 请求示例或行为 |
| --- | --- |
| `POST /sessions` | `{}`，新建 201，复用 200。Cookie 随响应签发 |
| `GET /assessment` | 恢复 answers、revision、nextStep、status |
| `PUT /assessment/steps/1` | `{"sex":"female","age":34,"expectedRevision":0}` → `{"nextStep":2,"revision":1}`。另两步传本步全组字段 |
| `POST /assessment/submit` | `{"expectedRevision":3}` → `{"status":"completed","revision":3}` |
| `GET /result` | 以当前权限返回下方两种响应之一 |
| `POST /pay` | `{}` → `{"subscription_status":"active"}` |

同一虚构样本在 2026-12-23 UTC 提交，支付前后实际回读如下。

```json
{"access":"preview","bmi":26.63,"upgradeMessage":"模拟支付后查看建议摄入量和目标日期"}
```

```json
{"access":"full","bmi":26.63,"dailyCalories":1539,"targetDate":"2027-04-07"}
```

### 重放支付

先按 [完整 cURL](docs/api.md#复现支付和重放)创建新样本，或直接用交付材料内已支付样本。将 `BASE_URL` 设为对应环境的源。下方命令在 Bash 中交互读取仅含值的 sessionId，不把凭证写入命令历史。连续执行两次后结果相同。不同数据库的 Session 相互独立。

```bash
export BASE_URL=https://morrow-health-yuuze2.wayback654.chatgpt.site
read -rs -p "sessionId " SID
printf '\n'
curl -fsS -b "sessionId=$SID" "$BASE_URL/result"
for i in 1 2; do
  curl -fsS -b "sessionId=$SID" -H 'Content-Type: application/json' -d '{}' "$BASE_URL/pay"
  curl -fsS -b "sessionId=$SID" "$BASE_URL/result"
done
unset SID
```

缺凭证 401，来源错误 403，状态冲突 409，正文超过 16 KiB 返回 413，字段错误 422，依赖异常 503。详细顺序见 [API 合同](docs/api.md)。

## 一键验证

```sh
pnpm exec playwright install chromium
pnpm test:all
```

安装浏览器只需一次。macOS 已安装 Chrome 时可直接执行 `pnpm test:all`。脚本在临时 Docker PostgreSQL 上跑真实迁移，失败返回非零。各组覆盖存在交集，按组展示。

| 本地实测 | 通过 | 为什么测 |
| --- | ---: | --- |
| Vitest 单元 | 237/237 | 数字精度、目标边界、公式、舍入、闰日 |
| PostgreSQL 集成 | 175/175 | 条件写竞争、事务回滚、五表快照与行版本 |
| Playwright HTTP | 13/13 | Cookie 重入、状态码、结果白名单和重放 |
| 独立矩阵 | 456/456 | 用另一套输入和期望检查合同、故障与隔离 |
| 补充验收 | 16/16 | 扩展边界、权限角色与 X10–X13 |
| Chrome | 10/10 | 中断、断网、双击、关闭弹窗、支付失败重试与刷新 |

TypeScript、ESLint 和生产构建通过。CI 采用同一入口。[首次完整 CI](https://github.com/Yuuze2/Morrow-Health/actions/runs/51239695015) · [最新分支运行](https://github.com/Yuuze2/Morrow-Health/actions/workflows/ci.yml) · [逐项验收与范围](docs/release.md)

当前验证聚焦同步模拟支付与 Chrome 真实浏览器。接入第三方收款时再引入订单、签名校验和事件去重。跨设备找回需要账户体系，长期容量评估需要先确定目标并发与数据规模。Safari 和 Firefox 仍需独立回归。
