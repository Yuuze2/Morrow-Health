# HTTP 接口与前端恢复

[架构](architecture.md) · [数据库](database.md) · [决策](decisions.md) · [验收标准](requirements.md) · [测试计划](test-plan.md)

前端页面用 `/`。六个操作都走同源根路径，JSON 字段名区分大小写。建议从下表的第一行开始走完样本 A，步骤和请求体可直接用于 TC-018A。

| 方法与路径 | 输入 | 成功响应 | 主要场景 |
| --- | --- | --- | --- |
| `POST /sessions` | 空正文或 `{}` | 新建 201 并发 Cookie，复用 200。两者正文均为 `{}` | TC-001A、TC-001C |
| `GET /assessment` | 仅 Cookie | 200，`answers`、`nextStep`、`revision`、`status` | TC-005A、TC-006A |
| `PUT /assessment/steps/{step}` | 当前步全部字段和 `expectedRevision` | 200，`nextStep`、`revision` | TC-002A、TC-007B、TC-008A |
| `POST /assessment/submit` | 只有 `expectedRevision` | 200，`status`、`revision` | TC-009A、TC-013A |
| `GET /result` | 仅 Cookie | 200，按 `access` 区分两种精确 DTO | TC-015A、TC-016A |
| `POST /pay` | 空 JSON 对象 `{}` | 200，只有 `subscription_status` | TC-018A、TC-019A |

## 所有路由共用的处理顺序

1. **定位路径和方法。** 仅 `1`、`2`、`3` 是有效步骤路径段，`0`、`4`、附加 ID 等返回 404。已知路径用错方法返回 405 并设置 `Allow`。对 Next.js 支持的方法显式接入统一错误处理，尤其是 `GET /pay`。为未匹配的 API 子路径提供兜底 Route Handler，避免回落到 HTML 错误页。HTTP HEAD 只发响应头。[Route Handler 方法约定](https://nextjs.org/docs/app/api-reference/file-conventions/route)
2. **识别 Session。** 除 `POST /sessions` 外先解析 Cookie 并查库，缺失、伪造、撤销或过期返回 401。数据库不可达返回 503。只有显式建会话可在凭证无效时创建独立用户。已登录的失败请求不会创建另一账号。
3. **限定来源和输入。** 浏览器写请求校验 `Origin` 与配置的 `APP_ORIGIN` 完全一致。拒绝跨站来源及 `Origin: null`。无 Origin 的命令行客户端可携带 Cookie 和 JSON 请求，浏览器的跨站 Fetch Metadata 也拒绝。禁用跨站凭证共享。所有接口业务查询参数集合为空，夹带身份、订阅、结果、`order` 或未知键返回 422。额外 `isMember` Cookie 不参与授权。[OWASP 来源校验](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
4. **限制正文并区分语法和语义。** 建号、保存、最终提交、模拟支付均使用 UTF-8 JSON，非空正文须声明 `Content-Type: application/json`。每个请求正文最多 16 KiB（16,384 字节，含空白），恰好达到上限仍正常校验。声明长度或实际读取的累计字节数超过上限时，优先于 JSON 解析返回 413 `PAYLOAD_TOO_LARGE`。分块传输同样受限。缺少必需正文、截断、裸 `NaN`、裸 `Infinity` 为 400。语法合法但根为数组、null、错误类型、`1e309`、未知键均为 422。Zod 只收严格对象，不使用 coercion、隐式默认值或自动丢弃未知键。有多个错误时按字段声明顺序返回首个，未知键返回字段名，不回显字段值。
5. **判业务状态、执行、投影。** 所有读写从 Session 派生用户范围，校验成功才进入写操作。事务提交后才发成功回执。所有会话相关响应含错误均设 `Cache-Control: no-store`，不通过静态生成、共享缓存或预取分发私人数据。统一映射响应，禁止直接序列化 Prisma 行、异常和 Zod 原始错误。

### 嵌套 JSON 与数字精度

限额内先检查完整 JSON 语法，按顶层字段判断语义，不单设嵌套深度限制。所有写接口都只接受扁平对象。若其他字段合法，额外的 `extra` 即使包含 3,500 层数组，也返回 422 `UNKNOWN_FIELD`，`field=extra`。把同一个数组传给 `age` 返回 422 `INVALID_FIELD`，`field=age`。根数组定位到 `body`。缺少闭合括号则属于语法错误，返回 400。

顶层数字始终用原文复核，即使同一对象还含有嵌套结构。例如 `age` 为 `34.00000000000000001` 且含深层额外键时，仍优先返回 422 `INVALID_FIELD` 并定位 `age`。嵌套结构由严格 schema 拒绝，无需递归遍历子树。任何语法、字段或限额错误均不写库。

## Session 与进度

新会话以 `Set-Cookie` 签发 `sessionId`，持久属性见[架构](architecture.md#session-与用户边界)。正文不返回 token。重入同一有效会话得到原用户，草稿、会员和生成时间都不刷新。请求缺凭证时只在用户选择开始新测评后调用创建接口。恢复遇到 503 时保留当前页面并重试，不能用新账号替代。

新建后 `GET /assessment` 的响应为

```json
{"answers":{},"nextStep":1,"revision":0,"status":"draft"}
```

三步按下表顺序发送，每个请求体都是一个完整的 JSON 对象。保存第 2 步后关闭再打开，在第 3 步请求前先读进度。

| PUT 路径 | 请求正文 | 200 回执 |
| --- | --- | --- |
| `/assessment/steps/1` | `{"sex":"female","age":34,"expectedRevision":0}` | `{"nextStep":2,"revision":1}` |
| `/assessment/steps/2` | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `{"nextStep":3,"revision":2}` |
| `/assessment/steps/3` | `{"exerciseFrequency":"never","expectedRevision":2}` | `{"nextStep":"submit","revision":3}` |

A2 恢复响应只含已保存步骤，不用 null 占位。完整测评的恢复响应保留同样四个顶层键，答案含全部七项，`status` 为 `completed`，`nextStep` 为 `result`。

```json
{
  "answers": {
    "sex": "female", "age": 34, "goal": "lose",
    "heightCm": 165, "weightKg": 72.5, "targetWeightKg": 65
  },
  "nextStep": 3,
  "revision": 2,
  "status": "draft"
}
```

### 步骤输入合同

| 步骤 | 字段 | Zod 和算法入口的判据 |
| --- | --- | --- |
| 1 | `sex`、`age` | `female` 或 `male`，18–99 的整数周岁 |
| 2 | `goal`、`heightCm` | `lose` 或 `maintain`，90–243 的整数 cm |
| 2 | `weightKg`、`targetWeightKg` | 各 25–300 kg，最多一位小数。`lose` 要求目标严格更低且未舍入的目标 BMI ≥ 18.5。`maintain` 要求等重。关联错误标在 `targetWeightKg` |
| 3 | `exerciseFrequency` | `never`、`monthly`、`weekly`、`daily` 之一 |
| 每次保存和提交 | `expectedRevision` | 非负安全整数，属于请求元数据，绝不写入答案 |

所有数值都是有限 JSON number。对精度敏感的输入保留原始数字字面量，按十进制值判断，避免超长小数先转为浮点数后误过校验。不得将字符串当数字，先校验精度再换单位，不能先 `toFixed`、截断或钳制范围。每步整组替换，缺项、空串、null、跨步字段和多余元数据都失败且无写入。

### 保存的优先级

| 顺序 | 条件 | 行为 |
| --- | --- | --- |
| 1 | 已完成 | 409 `ASSESSMENT_FROZEN`，同值也不能编辑 |
| 2 | 步骤在首个未完成步骤之后 | 409 `STEP_OUT_OF_ORDER` |
| 3 | 已保存步骤与本次校验后的全部值相同 | 200 返回**当前**进度与版本。允许旧版本重放，无写入 |
| 4 | 值有变化且版本不匹配 | 409 `REVISION_CONFLICT`，不得自动换成新版本重放 |
| 5 | 值有变化、版本匹配且已到 2147483647 | 409 `REVISION_EXHAUSTED`，保持原草稿，无写入 |
| 6 | 其他合法写入 | 只改本步并加一个版本。条件更新未胜出时按最新状态重新判定，不进行第二次盲写 |

G06 的处理规则适用于服务端当前版本。PostgreSQL INTEGER 的最后一次有效递增为 2147483646 → 2147483647。到达上限后，同值重放仍返回当前进度。资料完整时可按当前版本提交和重提，因为提交只会冻结答案。资料不完整时仍可读取，但不能补填或提交。客户端不得自动重试耗尽的变更。

例如 A2 丢了保存回执。重发第 2 步原请求，仍得到版本 2。另一个标签把体重改成 73 后，版本变 3。再次重发旧的 72.5 会得到 409。前端保留本地输入，重读服务器状态，让用户决定是否重新提交修改。A3 回改体重为 73 后版本为 4，下一步仍是 `submit`。

## 提交、读取结果与模拟支付

A3 的 `POST /assessment/submit` 只发送 `{"expectedRevision":3}`。不收答案、计算值、日期、算法版本或订阅标志。缺步返回 409，版本不符返回 409，包括完成后传错版本。字段齐全但持久化输入违反规则返回 422。首次成功和已完成的同版本重放都只返回

```json
{"status":"completed","revision":3}
```

`GET /result` 每次按本人**当前**订阅返回一个精确的对象。以下两例基于 A 在 2026-12-22 UTC 完成。两种 DTO 各用一个严格的 Zod 对象，以 `access` 组成 discriminated union。只显式构造下列键，空值、嵌套隐藏字段、编码后的整份结果也算泄漏。

**免费 · 200**

```json
{"access":"preview","bmi":26.63,"upgradeMessage":"模拟支付后查看建议摄入量和目标日期"}
```

**会员 · 200**

```json
{"access":"full","bmi":26.63,"dailyCalories":1539,"targetDate":"2027-04-06"}
```

两种结果的 `bmi` 都为 number，B 的 25.00 可输出为 25。`dailyCalories` 是正整数，单位 kcal/天。`targetDate` 是有效的 UTC 日历日期字符串 `YYYY-MM-DD`，范围为公元 0001-01-01 到 9999-12-31。提示语只说明能解锁的内容，不透露数值。草稿读取结果返回 409。订阅缺行或查询失败返回 503。订阅降级后即使保持同一 Cookie，也只能读到免费 DTO。

`POST /pay` 仅在用户确认弹窗时发送 `{}`。未完成返回 409。首次开通、已开通重放、并发重试都在确认事务成功后返回同一回执

```json
{"subscription_status":"active"}
```

首次开通和重放都要求本人的同版结果可交付。存量日期越界、结果缺失或会员 DTO 校验失败时返回 503 `SERVICE_UNAVAILABLE`，本次开通不会生效，原状态与首次时间保持不变。越界日期的 `GET /result` 同样返回 503，处理见[存量日期升级](database.md#x10-存量日期升级)。

此回执不包含结果。立即用同一 Cookie 再读 `GET /result`，只有 `access=full` 才显示两项付费指标。关闭弹窗不发写请求。若支付失败或响应丢失，先重读结果，仍为摘要可再次确认，503 时保留重试入口。

### 复现支付和重放

在独立终端设置 `BASE_URL` 为目标 HTTPS 源（末尾无斜杠），将下列命令整体执行。以下请求新建专用虚构会话并保存 Cookie 到仅本次使用的文件。先检查每次状态码，遇到非预期响应停止。不要把 Cookie 文件、请求头或调试输出提交到仓库。

```sh
(
set -eu
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT
curl -fsS -w '\nHTTP %{http_code}\n' -c "$jar" -H 'Content-Type: application/json' -d '{}' "$BASE_URL/sessions"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" -X PUT -H 'Content-Type: application/json' -d '{"sex":"female","age":34,"expectedRevision":0}' "$BASE_URL/assessment/steps/1"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" -X PUT -H 'Content-Type: application/json' -d '{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}' "$BASE_URL/assessment/steps/2"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" "$BASE_URL/assessment"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" -X PUT -H 'Content-Type: application/json' -d '{"exerciseFrequency":"never","expectedRevision":2}' "$BASE_URL/assessment/steps/3"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" -H 'Content-Type: application/json' -d '{"expectedRevision":3}' "$BASE_URL/assessment/submit"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" "$BASE_URL/result"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" -H 'Content-Type: application/json' -d '{}' "$BASE_URL/pay"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" "$BASE_URL/result"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" -H 'Content-Type: application/json' -d '{}' "$BASE_URL/pay"
curl -fsS -w '\nHTTP %{http_code}\n' -b "$jar" "$BASE_URL/result"
curl -sS -w '\nHTTP %{http_code}\n' -H 'Content-Type: application/json' -d '{}' "$BASE_URL/pay"
)
```

期望依次为新建 201，两次保存 200，A2 恢复 200，完成剩余保存与提交，摘要、开通、完整、重复开通、相同完整均 200，末次无凭证 401。公网日期按实际提交日计算。TC-026A 另使用专门创建的已付虚构样本，在空客户端将交付的 `sessionId` 作为 Cookie 直接请求 `GET /result`。核对样本生成日，另建新用户对比，再去掉 Cookie 验证 401。

## 错误合同与界面动作

错误均为扁平对象。`code` 用于分支，`message` 面向人，字段错误额外带 `field`。例为

```json
{"code":"INVALID_FIELD","message":"目标体重须低于当前体重","field":"targetWeightKg"}
```

| HTTP | 稳定 code | 触发条件与前端处理 |
| --- | --- | --- |
| 400 | `INVALID_JSON` | 缺少必需正文、媒体类型或 UTF-8 编码不合规、JSON 语法错误 |
| 401 | `SESSION_REQUIRED` | 无有效凭证，清除屏幕上的个人数据，允许显式重新开始 |
| 403 | `ORIGIN_REJECTED` | 写请求来源不受信任，终止操作 |
| 404 | `NOT_FOUND` | 未定义路径、步骤或额外 ID，不发起自动补写 |
| 405 | `METHOD_NOT_ALLOWED` | 已知路径不支持该方法，检查 `Allow` |
| 409 | `STEP_OUT_OF_ORDER`、`ASSESSMENT_INCOMPLETE` | 跳步，或提交时有缺步。重读进度 |
| 409 | `REVISION_CONFLICT`、`ASSESSMENT_FROZEN` | 版本冲突或已完成编辑。重读、核对，已完成则转结果 |
| 409 | `REVISION_EXHAUSTED` | 版本已达上限，保留草稿，停止重试改动 |
| 409 | `ASSESSMENT_NOT_COMPLETED` | 未提交先查结果或支付，恢复到当前步骤 |
| 413 | `PAYLOAD_TOO_LARGE` | 正文超过 16 KiB，缩小后再提交 |
| 422 | `INVALID_FIELD`、`UNKNOWN_FIELD` | 字段缺失、类型、范围、精度、关联规则或额外键。返回具体 `field`，根对象错误用 `body` |
| 503 | `SERVICE_UNAVAILABLE` | 会话、订阅、结果关系异常或依赖失败。保留输入，隐藏未核实的权益，用读接口核实后再重试 |

保存或提交超时后读 `GET /assessment`，对照本步全组值、进度、版本和状态。只凭版本增加无法确认本次写入。读取仍失败就显示「待确认」，保留输入。失败响应不带 SQL、堆栈、原始输入、凭证或任何计算值。TC-021B 应同时断言 HTTP、稳定 code、非空 message 和适用的 field。
