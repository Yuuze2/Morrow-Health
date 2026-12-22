# PostgreSQL 数据模型与事务

[架构](architecture.md) · [API](api.md) · [取舍](decisions.md) · [Mermaid 源文件](er.mmd) · [查看大图](er.png)

## 实体关系

按一个匿名用户对应一份测评设计。三步七个答案与版本在 `assessments` 同一行。一次会话创建在单个事务中插入用户、Session、空草稿和未开通订阅。提交才有结果。以样本 A 为例，A2 有前两组答案且版本为 2，A3 有三组且版本为 3。提交后结果的联合键为该测评 ID 和 3。支付只改 `subscriptions`。

```mermaid
erDiagram
    app_users ||--o{ sessions : "签发"
    app_users ||--o| assessments : "拥有"
    app_users ||--o| subscriptions : "当前权益"
    assessments ||--o| assessment_results : "按提交版本冻结"

    app_users {
        uuid id PK
        timestamptz created_at
    }
    sessions {
        bytea token_hash PK
        uuid user_id FK
        timestamptz created_at
        timestamptz expires_at
        timestamptz revoked_at "可空"
    }
    assessments {
        uuid id PK "U1 与 revision 联合唯一"
        uuid user_id FK, UK
        AssessmentStatus status
        int revision "U1 与 id 联合唯一"
        Sex sex "第1步"
        smallint age "第1步"
        Goal goal "第2步"
        smallint height_cm "第2步"
        smallint weight_100g "第2步"
        smallint target_weight_100g "第2步"
        ExerciseFrequency exercise_frequency "第3步"
        timestamptz created_at
    }
    assessment_results {
        uuid assessment_id PK, FK "联合键第1列"
        int source_revision PK, FK "联合键第2列"
        varchar algorithm_version
        numeric bmi "5位含2位小数"
        int daily_calories
        date target_date
        timestamptz generated_at
    }
    subscriptions {
        uuid user_id PK, FK
        SubscriptionStatus status
        timestamptz first_activated_at "可空"
    }
```

图按物理约束标基数。每条 Session、测评和订阅必须归属一个用户。表内注明多列 PK、FK 时，按一组联合键理解。用户侧可有 0 到多条 Session，最多一份测评、最多一份订阅。建号事务保证正常业务用户有一份测评、一份订阅和初始 Session。每份测评有 0 或 1 份结果，提交事务保证完成后恰有一份。U1 只表示一组联合唯一键，`revision` 可在不同用户间重复。

## 字段字典

下表列名为数据库名，Prisma 使用 `@map` 和 `@@map` 映射 camelCase 与表名。除显式标注可空的字段外均 `NOT NULL`。所有时间点为 `timestamptz(3)` ↔ `DateTime @db.Timestamptz(3)`，日期为 `date` ↔ `DateTime @db.Date`。UUID 用 `String @db.Uuid`，普通整数用 `Int`，小整数用 `Int @db.SmallInt`。实体新 ID 由服务端随机生成，外键从可信记录复制。

### 用户与 Session

| 表与字段 | 类型与默认 | 键和规则 |
| --- | --- | --- |
| `app_users.id` | uuid | PK，匿名用户的内部标识 |
| `app_users.created_at` | timestamptz(3)，默认 now() | 建号时间 |
| `sessions.token_hash` | bytea，Prisma Bytes | PK，服务端对不透明 token 求 SHA-256，固定 32 字节，仅存摘要 |
| `sessions.user_id` | uuid | FK → `app_users.id`，从此列确定本人 |
| `sessions.created_at` | timestamptz(3)，默认 now() | 签发时间 |
| `sessions.expires_at` | timestamptz(3) | 大于签发时间，认证时要求严格晚于当前时间 |
| `sessions.revoked_at` | timestamptz(3)，可空 | 非空即失效，不早于签发时间 |

### 测评与答案

| `assessments` 字段 | 类型与默认 | 键和规则 |
| --- | --- | --- |
| `id` | uuid | PK，另与 `revision` 构成 U1 |
| `user_id` | uuid | FK → `app_users.id`，UNIQUE |
| `status` | AssessmentStatus，默认 `draft` | `draft`、`completed` |
| `revision` | integer，默认 0 | 非负。仅答案发生变化时加一 |
| `sex` | Sex，可空 | `female`、`male` |
| `age` | smallint，可空 | 18–99 周岁 |
| `goal` | Goal，可空 | `lose`、`maintain` |
| `height_cm` | smallint，可空 | 90–243 cm |
| `weight_100g`、`target_weight_100g` | smallint，各可空 | 250–3000，每单位 0.1 kg。72.5 kg 存 725 |
| `exercise_frequency` | ExerciseFrequency，可空 | `never`、`monthly`、`weekly`、`daily` |
| `created_at` | timestamptz(3)，默认 now() | 创建草稿时间 |

枚举为 PostgreSQL 原生 enum，Prisma 成员与表中字符串一致。数值先过严格类型、范围和小数精度校验，再做无损单位转换。读取时 kg 字段除以 10 返回 number。避免依赖数据库写入时的类型舍入，特别是 72.55 不能变成 72.6。[PostgreSQL 数值类型](https://www.postgresql.org/docs/current/datatype-numeric.html)

### 结果与订阅

| 表与字段 | 类型与默认 | 键和规则 |
| --- | --- | --- |
| `assessment_results.assessment_id` | uuid | 与下一列组成联合 PK 和联合 FK |
| `assessment_results.source_revision` | integer | 与上一列共同引用 `assessments(id, revision)`，至少为 3 |
| `assessment_results.algorithm_version` | varchar(32)，Prisma String | 必填、去空格非空，示例 `health-v1`，由算法注册表提供 |
| `assessment_results.bmi` | numeric(5,2)，Prisma Decimal | 正有限值，允许 370.37。投影时显式转 number，避免 Decimal 变成字符串 |
| `assessment_results.daily_calories` | integer | 正整数 kcal/天 |
| `assessment_results.target_date` | date | 公元 0001-01-01 至 9999-12-31，不早于生成时间对应的 UTC 日期 |
| `assessment_results.generated_at` | timestamptz(3) | 首次成功提交选定的同一业务时刻，重放不改 |
| `subscriptions.user_id` | uuid | PK 兼 FK → `app_users.id`，每个用户最多一行当前权益 |
| `subscriptions.status` | SubscriptionStatus，默认 `inactive` | `inactive`、`active`。API 支付回执将该字段映射为 `subscription_status` |
| `subscriptions.first_activated_at` | timestamptz(3)，可空 | 初始为空，active 必有值，测试降级允许保留原时间 |

## 键、索引与约束归属

| 设计 | 读写用途与取舍 |
| --- | --- |
| `app_users(id)`、`sessions(token_hash)` 主键 | 主键 B-tree 支持用户点查与凭证命中。命中单行后验过期、撤销，无需把时间列加进认证索引 |
| `sessions(user_id)` 普通索引 | 按用户回查 Session 和检查父记录引用。后续真有按期清理再评估 `expires_at` 索引 |
| `assessments(id)` 主键、`assessments(user_id)` 唯一 | 前者标识测评，后者同时限一人一份并定位本人。CAS 命中一行再比状态与版本，免建低选择性的状态索引 |
| U1 `UNIQUE(id, revision)` | 提供联合 FK 的被引用键。Prisma 用 `@@unique([id, revision])`。代价是每次版本变更维护一棵额外索引 |
| `assessment_results(assessment_id, source_revision)` 联合主键 | Prisma 用 `@@id([assessmentId, sourceRevision])`，同序两列为一条 `@relation` 的外键。父行仅有一个当前版本，旧版和虚构版本均无法关联。左前缀已支持按测评查结果 |
| `subscriptions(user_id)` 主键 | 既限制单行又支持取权限、条件开通，无需重复建 UNIQUE 或 status 索引 |

所有 FK 采用数据库级 `ON DELETE RESTRICT` 与 `ON UPDATE RESTRICT`，Prisma 显式设置引用动作。尤其要阻止已有结果的来源版本跟随父行变更。父行不存在、错版结果触发 FK 违规，同版第二份结果或同用户第二份权益触发唯一违规。结果归属只经测评关联，省去另一份可能不一致的 `user_id`。[PostgreSQL 约束与索引](https://www.postgresql.org/docs/current/ddl-constraints.html)

### 迁移中增加的 CHECK

| 命名建议 | 约束含义 |
| --- | --- |
| `session_validity` | `octet_length(token_hash) = 32`，到期及撤销时间满足字段字典 |
| `answer_bounds` | 已填的年龄、身高和两项体重满足各自闭区间 |
| `step_groups` | `num_nonnulls(sex, age) IN (0, 2)`，`num_nonnulls(goal, height_cm, weight_100g, target_weight_100g) IN (0, 4)`。第 3 步只有一个字段 |
| `step_prefix` | `goal IS NULL OR sex IS NOT NULL` 且 `exercise_frequency IS NULL OR goal IS NOT NULL`，两条分别加括号 |
| `revision_consistency` | 空草稿必须为 0。已有答案时版本至少为已填组数，回改允许更大。已填组数可用 `num_nonnulls(sex, goal, exercise_frequency)` |
| `completion_valid` | completed 要求第 3 步非空（结合前缀和整组约束即七项齐全），减重时目标更低，维持时二者相等 |
| `result_values` | 来源版本 ≥ 3，`btrim(algorithm_version) <> ''`，`bmi > 0 AND bmi < 1000`，`daily_calories > 0`，`isfinite(target_date)` 且 `target_date >= (generated_at AT TIME ZONE 'UTC')::date` |
| `result_target_date_iso` | `target_date` 在公元 0001-01-01 至 9999-12-31 之间，保证四位年份可无歧义表示 |
| `subscription_active_time` | `status <> 'active' OR first_activated_at IS NOT NULL`。首次时间不覆盖由条件更新保证 |

**TC-009C 的准备方式。** 先正常保存 A3。仅在隔离库由夹具把草稿目标改为 750（75 kg），保留其他字段和版本。此时结构完整、单值合法。目标方向约束在 completed 时生效，草稿可模拟历史脏值。提交前重新校验应先返回 422，字段为 `targetWeightKg`，草稿保持原样。不能通过移除外键、关闭约束或伪造提交响应通过测试。目标 BMI 阈值归版本化规则，保存和提交都校验。

**跨表不变量。** FK 保证结果能找到对应版本，不能保证每份 completed 一定有结果、每位用户都有订阅、结果只在完成时插入。后面三条分别由提交、建号、提交事务负责。应用角色只给结果表 SELECT 和 INSERT。普通客户端无数据库角色。测评冻结与合法状态迁移由受控写入口执行。缺失关系按 503 处理，并记录脱敏的一致性告警。

## 写入协议与事务边界

使用 Prisma 短交互事务，明确 `ReadCommitted`。每条写路径都以本事务的 `tx` 操作。PostgreSQL 中更新同一行时，后到的更新会等待，先行事务提交后会在新行上重验条件。下一条查询能看到新提交的状态。因此用一条带条件的写入决定胜负，检查影响行数，零行时用**新的语句**按本人范围重新读。只读校验失败立即结束，不在事务里等待用户、HTTP 或其他服务。[PostgreSQL 隔离级别](https://www.postgresql.org/docs/current/transaction-iso.html) · [Prisma 事务](https://www.prisma.io/docs/orm/prisma-client/queries/transactions)

| 操作 | 事务内读取、条件写与提交 | 零行或重复时 |
| --- | --- | --- |
| 建号 | 查已有凭证。无有效凭证时一次写四张表，全部成功后再发 Cookie。凭证摘要碰撞则整笔回滚并重新生成 | 有效 Session 返回原身份。无凭证的独立建号请求没有共同身份，客户端合并首次并发点击 |
| 保存 | 查本人测评，按 [API 优先级](api.md#保存的优先级) 校验。以 `id + user_id + status=draft + revision=expectedRevision` 同时为条件执行 `updateMany`，只写该步及 `revision += 1`。取写后值推导 nextStep | 已完成 409。仍为草稿且该步全组值相同则 200 返回最新进度。其他冲突 409，不再写 |
| 提交 | 查本人当前行，版本不符则冲突，已完成同版则核对结果并直接返回。草稿检查完整性，选择算法版本并对七项做全量校验。以同一条件把 draft 改成 completed，版本不变。胜方采用本次校验所用的算法版本，取一次时钟，计算并校验三项输出，插入整行结果后一起提交 | 重读若 completed 且同版本且对应结果存在，只回完成回执。版本改变 409。已完成缺结果 503 |
| 模拟开通 | 在事务中复用结果查询核对本人 completed、同版结果、日期范围和订阅。已能读到 full 时直接返回。其余按本人 `user_id` 和 `status=inactive` 条件更新为 active，首次时间取 `COALESCE(first_activated_at, 本次时刻)`。用事务内参数化语句表达该原子更新 | 无论条件更新影响一行还是零行，事务内用新语句核验 full DTO，成功才提交。关联或输出异常返回 503，回滚本次写入 |

**事务失败与重放。** 计算参数不合法返回 422，未知算法配置、写入失败或依赖不可用返回 503。先抛出使事务回滚，再在事务外映射 HTTP。若提交阶段连接丢失，不能断言数据库已回滚，先按 API 的读回路径核实。不要把所有唯一违规直接解释为成功。发生预期重复键时须退出失败事务，用新事务按本人、状态、版本及完整结果核对，其他完整性异常记为 503。

### 三个并发例子

| 同时到达的请求 | 首个提交者 | 另一个请求和最终状态 |
| --- | --- | --- |
| A2，用版本 2 分别改 73、74 | 改 73 影响 1 行，版本变 3 | 改 74 影响 0 行，重读发现不同值，409。若双方均改 73，第二个返回 200，版本仍为 3 |
| A3，版本 3 提交与修改 | 提交先完成，版本仍是 3 | 编辑因 `status=draft` 不成立而失败。若编辑先赢，提交因版本升到 4 而失败，没有结果。重提 4 只生成 D |
| A免费，两次支付 | 第一次将 inactive 改为 active | 第二次条件重验后影响 0 行，确认 active 后 200。若第一次回滚，第二次可成为唯一成功写入者 |

### 结果读取的一致性

`GET /result` 以一次参数化查询从本人测评出发，按用户左连订阅、按联合键左连结果。取回状态与记录存在性，只有 active 时用 `CASE` 投影两列付费值，免费分支的内部空列永不进入 DTO。查询只针对已认证的 `user_id`。在同一语句快照中判断权限和数据，防止先查权限、再查全量结果之间出现状态变化。未完成优先返回 409。已完成缺结果或缺订阅返回 503。新请求总读主库，不复用上次权限。

## 迁移与校验顺序

1. 建立 Prisma enum、模型、关联、唯一键、索引及约束名称，使用数据库外键。开发库执行 `prisma migrate dev --create-only`，审查联合键列序、引用动作和类型，在 SQL 迁移补齐上述 CHECK。将 schema 和迁移一起提交。[Prisma 自定义迁移](https://www.prisma.io/docs/orm/prisma-migrate/workflows/unsupported-database-features)
2. 空测试库使用测试专用连接执行 `prisma migrate deploy`，应用启动前完成 `prisma generate`。通过 `pg_constraint`、`pg_indexes` 与列目录核对主外键、枚举、可空性、精度及索引，逐条对照 ER 图。演示库单独部署同一迁移，测试夹具不随部署执行。
3. TC-022A 走 A会员、B免费并重启。TC-022B 分别验证孤儿、同版重复、第二份订阅。补测不存在的来源版本、部分第 2 步、跳过第 1 步、active 无开通时间。除目标违规外其他字段均合法。分别检查 SQLSTATE 23503、23505 或 23514 和约束名，随后回滚并回查原记录。


## X10 存量日期升级

[增量迁移](../prisma/migrations/202612230001_result_date_contract/migration.sql) 先用 `NOT VALID` 拦截新增和修改的越界行，再尝试校验存量。干净库直接完成。存在越界行时保留原值和新写保护，发出警告。应用对该结果的读取、首次开通和重放返回 503，保留原订阅与首次时间。缺少可信依据时不猜测日期，也不自动降级或补写权益。

在目标 schema 中由维护角色查询约束状态及需要核查的联合键。只在依据原始业务记录校正并确认越界行数为零后执行末条验证语句。

```sql
SELECT convalidated FROM pg_constraint
WHERE conrelid = 'assessment_results'::regclass AND conname = 'result_target_date_iso';

SELECT assessment_id, source_revision FROM assessment_results
WHERE target_date NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31';

ALTER TABLE assessment_results VALIDATE CONSTRAINT result_target_date_iso;
```
