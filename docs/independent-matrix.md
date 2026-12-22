# 健康测评独立测试矩阵

[判定规则、样本与未定义行为](independent-test-plan.md) · 每行一个独立编号。输入为原始请求正文或操作所需数据。`—` 表示无正文。每行均继承计划的前置夹具、复读和数据库断言。

## H HTTP 路由、会话与授权边界（120）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| H001 | REQ-001 REQ-017 | 状态 幂等 | 无凭证 | `空正文` | `POST /sessions` | 201 | `{} + 新持久 Cookie` | 仅新增一套 A0，旧用户不变 | 区分显式重建、重入和错误重置 |
| H002 | REQ-001 REQ-017 | 状态 幂等 | 无凭证 | `{}` | `POST /sessions` | 201 | `{} + 新持久 Cookie` | 仅新增一套 A0，旧用户不变 | 区分显式重建、重入和错误重置 |
| H003 | REQ-001 REQ-017 | 状态 幂等 | 伪造 | `{}` | `POST /sessions` | 201 | `{} + 新持久 Cookie` | 仅新增一套 A0，旧用户不变 | 区分显式重建、重入和错误重置 |
| H004 | REQ-001 REQ-017 | 状态 幂等 | 过期 | `{}` | `POST /sessions` | 201 | `{} + 新持久 Cookie` | 仅新增一套 A0，旧用户不变 | 区分显式重建、重入和错误重置 |
| H005 | REQ-001 REQ-017 | 状态 幂等 | 撤销 | `{}` | `POST /sessions` | 201 | `{} + 新持久 Cookie` | 仅新增一套 A0，旧用户不变 | 区分显式重建、重入和错误重置 |
| H006 | REQ-001 REQ-017 | 状态 幂等 | A2 | `{}` | `POST /sessions` | 200 | `{}，原凭证有效` | 快照不变 | 区分显式重建、重入和错误重置 |
| H007 | REQ-001 REQ-017 | 状态 幂等 | 会员 | `{}` | `POST /sessions` | 200 | `{}，原凭证有效` | 快照不变 | 区分显式重建、重入和错误重置 |
| H008 | REQ-005 REQ-006 REQ-017 | 状态 隔离 | A0 | `仅原 Cookie` | `GET /assessment` | 200 | `进度(A0)` | 快照不变 | 丢弃表单缓存后仅恢复已确认步骤，完成转 result |
| H009 | REQ-005 REQ-006 REQ-017 | 状态 隔离 | A1 | `仅原 Cookie` | `GET /assessment` | 200 | `进度(A1)` | 快照不变 | 丢弃表单缓存后仅恢复已确认步骤，完成转 result |
| H010 | REQ-005 REQ-006 REQ-017 | 状态 隔离 | A2 | `仅原 Cookie` | `GET /assessment` | 200 | `进度(A2)` | 快照不变 | 丢弃表单缓存后仅恢复已确认步骤，完成转 result |
| H011 | REQ-005 REQ-006 REQ-017 | 状态 隔离 | A3 | `仅原 Cookie` | `GET /assessment` | 200 | `进度(A3)` | 快照不变 | 丢弃表单缓存后仅恢复已确认步骤，完成转 result |
| H012 | REQ-005 REQ-006 REQ-017 | 状态 隔离 | 免费 | `仅原 Cookie` | `GET /assessment` | 200 | `进度(免费)` | 快照不变 | 丢弃表单缓存后仅恢复已确认步骤，完成转 result |
| H013 | REQ-005 REQ-006 REQ-017 | 状态 隔离 | 会员 | `仅原 Cookie` | `GET /assessment` | 200 | `进度(会员)` | 快照不变 | 丢弃表单缓存后仅恢复已确认步骤，完成转 result |
| H014 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 无凭证 | `—` | `GET /assessment` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H015 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 无凭证 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H016 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 无凭证 | `{"expectedRevision":3}` | `POST /assessment/submit` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H017 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 无凭证 | `—` | `GET /result` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H018 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 无凭证 | `{}` | `POST /pay` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H019 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 过期 | `—` | `GET /assessment` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H020 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 过期 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H021 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 过期 | `{"expectedRevision":3}` | `POST /assessment/submit` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H022 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 过期 | `—` | `GET /result` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H023 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 过期 | `{}` | `POST /pay` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H024 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 撤销 | `—` | `GET /assessment` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H025 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 撤销 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H026 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 撤销 | `{"expectedRevision":3}` | `POST /assessment/submit` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H027 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 撤销 | `—` | `GET /result` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H028 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 撤销 | `{}` | `POST /pay` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H029 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 伪造 | `—` | `GET /assessment` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H030 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 伪造 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H031 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 伪造 | `{"expectedRevision":3}` | `POST /assessment/submit` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H032 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 伪造 | `—` | `GET /result` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H033 | REQ-001 REQ-014 REQ-017 | 隔离 异常 | 伪造 | `{}` | `POST /pay` | 401 | `SESSION_REQUIRED` | 快照不变 | 每个受保护入口独立认证，不隐式建号 |
| H034 | REQ-021 | 异常 | 无凭证 | `—` | `GET /sessions` | 405 | `METHOD_NOT_ALLOWED Allow=POST` | 快照不变 | 路由方法判定先于身份 |
| H035 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /sessions?userId=$B` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H036 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /sessions?order=1` | 422 | `UNKNOWN_FIELD order` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H037 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /sessions?isMember=1` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H038 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /sessions?extra=1` | 422 | `UNKNOWN_FIELD extra` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H039 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{}` | `POST /sessions Origin=null` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H040 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{}` | `POST /sessions Origin=https://untrusted.invalid` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H041 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{}` | `POST /sessions Sec-Fetch-Site=cross-site` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H042 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"userId":"$B"}` | `POST /sessions` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H043 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"subscription_status":"active"}` | `POST /sessions` | 422 | `UNKNOWN_FIELD subscription_status` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H044 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"bmi":20}` | `POST /sessions` | 422 | `UNKNOWN_FIELD bmi` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H045 | REQ-003 REQ-021 | 等价 异常 | A1 | `{` | `POST /sessions` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H046 | REQ-003 REQ-021 | 等价 异常 | A1 | `null` | `POST /sessions` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H047 | REQ-003 REQ-021 | 等价 异常 | A1 | `[]` | `POST /sessions` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H048 | REQ-003 REQ-021 | 等价 异常 | A1 | `true` | `POST /sessions` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H049 | REQ-021 | 异常 | 无凭证 | `{}` | `POST /assessment` | 405 | `METHOD_NOT_ALLOWED Allow=GET` | 快照不变 | 路由方法判定先于身份 |
| H050 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /assessment?userId=$B` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H051 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /assessment?order=1` | 422 | `UNKNOWN_FIELD order` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H052 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /assessment?isMember=1` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H053 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /assessment?extra=1` | 422 | `UNKNOWN_FIELD extra` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H054 | REQ-021 | 异常 | 无凭证 | `—` | `GET /assessment/steps/1` | 405 | `METHOD_NOT_ALLOWED Allow=PUT` | 快照不变 | 路由方法判定先于身份 |
| H055 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1?userId=$B` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H056 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1?order=1` | 422 | `UNKNOWN_FIELD order` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H057 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1?isMember=1` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H058 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1?extra=1` | 422 | `UNKNOWN_FIELD extra` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H059 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1 Origin=null` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H060 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1 Origin=https://untrusted.invalid` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H061 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1 Sec-Fetch-Site=cross-site` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H062 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0,"userId":"$B"}` | `PUT /assessment/steps/1` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H063 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0,"subscription_status":"active"}` | `PUT /assessment/steps/1` | 422 | `UNKNOWN_FIELD subscription_status` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H064 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"sex":"female","age":34,"expectedRevision":0,"bmi":20}` | `PUT /assessment/steps/1` | 422 | `UNKNOWN_FIELD bmi` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H065 | REQ-003 REQ-021 | 等价 异常 | A1 | `{` | `PUT /assessment/steps/1` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H066 | REQ-003 REQ-021 | 等价 异常 | A1 | `null` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H067 | REQ-003 REQ-021 | 等价 异常 | A1 | `[]` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H068 | REQ-003 REQ-021 | 等价 异常 | A1 | `true` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H069 | REQ-003 REQ-021 | 等价 异常 | A1 | `空正文` | `PUT /assessment/steps/1` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H070 | REQ-021 | 异常 | 无凭证 | `—` | `GET /assessment/submit` | 405 | `METHOD_NOT_ALLOWED Allow=POST` | 快照不变 | 路由方法判定先于身份 |
| H071 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3}` | `POST /assessment/submit?userId=$B` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H072 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3}` | `POST /assessment/submit?order=1` | 422 | `UNKNOWN_FIELD order` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H073 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3}` | `POST /assessment/submit?isMember=1` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H074 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3}` | `POST /assessment/submit?extra=1` | 422 | `UNKNOWN_FIELD extra` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H075 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{"expectedRevision":3}` | `POST /assessment/submit Origin=null` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H076 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{"expectedRevision":3}` | `POST /assessment/submit Origin=https://untrusted.invalid` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H077 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{"expectedRevision":3}` | `POST /assessment/submit Sec-Fetch-Site=cross-site` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H078 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3,"userId":"$B"}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H079 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3,"subscription_status":"active"}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD subscription_status` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H080 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"expectedRevision":3,"bmi":20}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD bmi` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H081 | REQ-003 REQ-021 | 等价 异常 | A1 | `{` | `POST /assessment/submit` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H082 | REQ-003 REQ-021 | 等价 异常 | A1 | `null` | `POST /assessment/submit` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H083 | REQ-003 REQ-021 | 等价 异常 | A1 | `[]` | `POST /assessment/submit` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H084 | REQ-003 REQ-021 | 等价 异常 | A1 | `true` | `POST /assessment/submit` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H085 | REQ-003 REQ-021 | 等价 异常 | A1 | `空正文` | `POST /assessment/submit` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H086 | REQ-021 | 异常 | 无凭证 | `{}` | `POST /result` | 405 | `METHOD_NOT_ALLOWED Allow=GET` | 快照不变 | 路由方法判定先于身份 |
| H087 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /result?userId=$B` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H088 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /result?order=1` | 422 | `UNKNOWN_FIELD order` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H089 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /result?isMember=1` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H090 | REQ-014 REQ-021 | 隔离 | A1+B1 | `—` | `GET /result?extra=1` | 422 | `UNKNOWN_FIELD extra` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H091 | REQ-021 REQ-018 | 异常 | 无凭证 | `—` | `GET /pay` | 405 | `METHOD_NOT_ALLOWED Allow=POST` | 快照不变 | 路由方法判定先于身份 |
| H092 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /pay?userId=$B` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H093 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /pay?order=1` | 422 | `UNKNOWN_FIELD order` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H094 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /pay?isMember=1` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H095 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{}` | `POST /pay?extra=1` | 422 | `UNKNOWN_FIELD extra` | 快照不变 | 查询参数不得覆盖归属、授权或混入未知状态 |
| H096 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{}` | `POST /pay Origin=null` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H097 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{}` | `POST /pay Origin=https://untrusted.invalid` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H098 | REQ-014 REQ-021 | 隔离 异常 | A1 | `{}` | `POST /pay Sec-Fetch-Site=cross-site` | 403 | `ORIGIN_REJECTED` | 快照不变 | 拒绝不受信任的浏览器写入 |
| H099 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"userId":"$B"}` | `POST /pay` | 422 | `UNKNOWN_FIELD userId` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H100 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"subscription_status":"active"}` | `POST /pay` | 422 | `UNKNOWN_FIELD subscription_status` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H101 | REQ-014 REQ-021 | 隔离 | A1+B1 | `{"bmi":20}` | `POST /pay` | 422 | `UNKNOWN_FIELD bmi` | 快照不变 | 正文白名单在业务状态检查之前生效 |
| H102 | REQ-003 REQ-021 | 等价 异常 | A1 | `{` | `POST /pay` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H103 | REQ-003 REQ-021 | 等价 异常 | A1 | `null` | `POST /pay` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H104 | REQ-003 REQ-021 | 等价 异常 | A1 | `[]` | `POST /pay` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H105 | REQ-003 REQ-021 | 等价 异常 | A1 | `true` | `POST /pay` | 422 | `INVALID_FIELD body` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H106 | REQ-003 REQ-021 | 等价 异常 | A1 | `空正文` | `POST /pay` | 400 | `INVALID_JSON` | 快照不变 | 分离无法解析的 JSON 与合法非对象 |
| H107 | REQ-007 REQ-014 REQ-021 | 边界 异常 | A0+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/0` | 404 | `NOT_FOUND` | 快照不变 | 只接受精确步骤路径，附加 ID 不参与归属 |
| H108 | REQ-007 REQ-014 REQ-021 | 边界 异常 | A0+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/4` | 404 | `NOT_FOUND` | 快照不变 | 只接受精确步骤路径，附加 ID 不参与归属 |
| H109 | REQ-007 REQ-014 REQ-021 | 边界 异常 | A0+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/01` | 404 | `NOT_FOUND` | 快照不变 | 只接受精确步骤路径，附加 ID 不参与归属 |
| H110 | REQ-007 REQ-014 REQ-021 | 边界 异常 | A0+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/x` | 404 | `NOT_FOUND` | 快照不变 | 只接受精确步骤路径，附加 ID 不参与归属 |
| H111 | REQ-007 REQ-014 REQ-021 | 边界 异常 | A0+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/-1` | 404 | `NOT_FOUND` | 快照不变 | 只接受精确步骤路径，附加 ID 不参与归属 |
| H112 | REQ-007 REQ-014 REQ-021 | 边界 异常 | A0+B1 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1/$B` | 404 | `NOT_FOUND` | 快照不变 | 只接受精确步骤路径，附加 ID 不参与归属 |
| H113 | REQ-014 REQ-021 | 隔离 异常 | A0+B1 | `{}` | `POST /sessions/$B` | 404 | `NOT_FOUND` | 快照不变 | 附加资源标识的路径未定义 |
| H114 | REQ-014 REQ-021 | 隔离 异常 | A0+B1 | `—` | `GET /assessment/$B` | 404 | `NOT_FOUND` | 快照不变 | 附加资源标识的路径未定义 |
| H115 | REQ-014 REQ-021 | 隔离 异常 | A0+B1 | `{"expectedRevision":3}` | `POST /assessment/submit/$B` | 404 | `NOT_FOUND` | 快照不变 | 附加资源标识的路径未定义 |
| H116 | REQ-014 REQ-021 | 隔离 异常 | A0+B1 | `—` | `GET /result/$B` | 404 | `NOT_FOUND` | 快照不变 | 附加资源标识的路径未定义 |
| H117 | REQ-014 REQ-021 | 隔离 异常 | A0+B1 | `{}` | `POST /pay/$B` | 404 | `NOT_FOUND` | 快照不变 | 附加资源标识的路径未定义 |
| H118 | REQ-021 | 异常 | 无凭证 | `—` | `HEAD /pay` | 405 | `无正文 Allow=POST` | 快照不变 | HEAD 错误也只传头 |
| H119 | REQ-001 REQ-021 | 异常 | 无凭证 | `{` | `PUT /assessment/steps/1 Origin=null` | 401 | `SESSION_REQUIRED` | 快照不变 | 无身份时不应暴露输入诊断 |
| H120 | REQ-021 | 异常 | A0 | `{` | `PUT /assessment/steps/1 Origin=null` | 403 | `ORIGIN_REJECTED` | 快照不变 | 来源校验早于语法校验 |

## V 输入分区、数值和关联校验（178）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| V001 | REQ-002 REQ-005 | 状态 | A0 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(1,2)` | 仅替换第1组，版本 1，无结果，未开通 | 逐步保存标准样本，检查原值、单位和版本 |
| V002 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 整步缺字段不能部分写入 |
| V003 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":null,"age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V004 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V005 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":false,"age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V006 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":[],"age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V007 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":{},"age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V008 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"FEMALE","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V009 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":" female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V010 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":0,"age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V011 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"unknown","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD sex` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V012 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 整步缺字段不能部分写入 |
| V013 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":null,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V014 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":"","expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V015 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":false,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V016 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":[],"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V017 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":{},"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V018 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":"34","expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V019 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 整步缺字段不能部分写入 |
| V020 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":null}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V021 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":""}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V022 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":false}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V023 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":[]}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V024 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":{}}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V025 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":"0"}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V026 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":-1}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V027 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":1.5}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V028 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":9007199254740992}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V029 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":0,"goal":"other"}` | `PUT /assessment/steps/1` | 422 | `UNKNOWN_FIELD goal` | 快照不变 | 禁止跨步字段与额外元数据 |
| V030 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":0,"unexpected":true}` | `PUT /assessment/steps/1` | 422 | `UNKNOWN_FIELD unexpected` | 快照不变 | 禁止跨步字段与额外元数据 |
| V031 | REQ-003 REQ-007 | 等价 边界 | A0 | `{"sex":"female","age":34,"expectedRevision":9007199254740991}` | `PUT /assessment/steps/1` | 409 | `REVISION_CONFLICT` | 快照不变 | 安全整数上界合法，进入版本比较 |
| V032 | REQ-002 REQ-005 | 状态 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 逐步保存标准样本，检查原值、单位和版本 |
| V033 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 整步缺字段不能部分写入 |
| V034 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":null,"heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V035 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V036 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":false,"heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V037 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":[],"heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V038 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":{},"heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V039 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"LOSE","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V040 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":" lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V041 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":0,"heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V042 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"unknown","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD goal` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V043 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 整步缺字段不能部分写入 |
| V044 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":null,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V045 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":"","weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V046 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":false,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V047 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":[],"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V048 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":{},"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V049 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":"165","weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V050 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 整步缺字段不能部分写入 |
| V051 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":null,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V052 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":"","targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V053 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":false,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V054 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":[],"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V055 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":{},"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V056 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":"72.5","targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V057 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 整步缺字段不能部分写入 |
| V058 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":null,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V059 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":"","expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V060 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":false,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V061 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":[],"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V062 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":{},"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V063 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":"65","expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V064 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 整步缺字段不能部分写入 |
| V065 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":null}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V066 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":""}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V067 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":false}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V068 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":[]}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V069 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":{}}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V070 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":"1"}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V071 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":-1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V072 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1.5}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V073 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":9007199254740992}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V074 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1,"sex":"other"}` | `PUT /assessment/steps/2` | 422 | `UNKNOWN_FIELD sex` | 快照不变 | 禁止跨步字段与额外元数据 |
| V075 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1,"unexpected":true}` | `PUT /assessment/steps/2` | 422 | `UNKNOWN_FIELD unexpected` | 快照不变 | 禁止跨步字段与额外元数据 |
| V076 | REQ-003 REQ-007 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":9007199254740991}` | `PUT /assessment/steps/2` | 409 | `REVISION_CONFLICT` | 快照不变 | 安全整数上界合法，进入版本比较 |
| V077 | REQ-002 REQ-005 | 状态 | A2 | `{"exerciseFrequency":"never","expectedRevision":2}` | `PUT /assessment/steps/3` | 200 | `保存(3,submit)` | 仅替换第3组，版本 3，无结果，未开通 | 逐步保存标准样本，检查原值、单位和版本 |
| V078 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 整步缺字段不能部分写入 |
| V079 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":null,"expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V080 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"","expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V081 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":false,"expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V082 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":[],"expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V083 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":{},"expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V084 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"NEVER","expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V085 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":" never","expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V086 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":0,"expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V087 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"unknown","expectedRevision":2}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD exerciseFrequency` | 快照不变 | 拒绝空值、类型混淆及宽松枚举 |
| V088 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never"}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 整步缺字段不能部分写入 |
| V089 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":null}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V090 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":""}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V091 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":false}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V092 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":[]}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V093 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":{}}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V094 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":"2"}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V095 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":-1}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V096 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":1.5}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V097 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":9007199254740992}` | `PUT /assessment/steps/3` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 版本必须为非负安全整数 |
| V098 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":2,"weightKg":"other"}` | `PUT /assessment/steps/3` | 422 | `UNKNOWN_FIELD weightKg` | 快照不变 | 禁止跨步字段与额外元数据 |
| V099 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":2,"unexpected":true}` | `PUT /assessment/steps/3` | 422 | `UNKNOWN_FIELD unexpected` | 快照不变 | 禁止跨步字段与额外元数据 |
| V100 | REQ-003 REQ-007 | 等价 边界 | A2 | `{"exerciseFrequency":"never","expectedRevision":9007199254740991}` | `PUT /assessment/steps/3` | 409 | `REVISION_CONFLICT` | 快照不变 | 安全整数上界合法，进入版本比较 |
| V101 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":0,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V102 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":17,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V103 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":18,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(1,2)` | 仅替换第1组，版本 1，无结果，未开通 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V104 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":19,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(1,2)` | 仅替换第1组，版本 1，无结果，未开通 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V105 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":98,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(1,2)` | 仅替换第1组，版本 1，无结果，未开通 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V106 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":99,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(1,2)` | 仅替换第1组，版本 1，无结果，未开通 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V107 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":100,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V108 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"female","age":34.5,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | age 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V109 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":-1,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V110 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":0,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V111 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":89,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V112 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":90,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V113 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":91,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V114 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":242,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V115 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":243,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V116 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":244,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V117 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165.1,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | heightCm 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V118 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":24.9,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V119 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":25,"targetWeightKg":25,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V120 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":25.1,"targetWeightKg":25.1,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V121 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":72.55,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V122 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":299.9,"targetWeightKg":299.9,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V123 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":300,"targetWeightKg":300,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V124 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":300.1,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | weightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V125 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":72.5,"targetWeightKg":24.9,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V126 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":25,"targetWeightKg":25,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V127 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":25.1,"targetWeightKg":25.1,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V128 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":72.5,"targetWeightKg":65.01,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V129 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":299.9,"targetWeightKg":299.9,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V130 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":300,"targetWeightKg":300,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V131 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":72.5,"targetWeightKg":300.1,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | targetWeightKg 的闭区间、相邻点与最小精度，维持等重隔离目标规则 |
| V132 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":NaN,"expectedRevision":0}` | `PUT /assessment/steps/1` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V133 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":Infinity,"expectedRevision":0}` | `PUT /assessment/steps/1` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V134 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":1e309,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V135 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":34.0000000000000000001,"expectedRevision":0}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD age` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V136 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":NaN,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V137 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":Infinity,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V138 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":1e309,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V139 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165.0000000000000000001,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD heightCm` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V140 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":NaN,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V141 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":Infinity,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V142 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":1e309,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V143 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.50000000000000000001,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD weightKg` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V144 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":NaN,"expectedRevision":1}` | `PUT /assessment/steps/2` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V145 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":Infinity,"expectedRevision":1}` | `PUT /assessment/steps/2` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V146 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":1e309,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V147 | REQ-003 REQ-021 | 边界 异常 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65.0000000000000000001,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V148 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":34,"expectedRevision":NaN}` | `PUT /assessment/steps/1` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V149 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":34,"expectedRevision":Infinity}` | `PUT /assessment/steps/1` | 400 | `INVALID_JSON` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V150 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":34,"expectedRevision":1e309}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V151 | REQ-003 REQ-021 | 边界 异常 | A0 | `{"sex":"female","age":34,"expectedRevision":0.0000000000000000001}` | `PUT /assessment/steps/1` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 保留原始数字串，拒绝非有限或被浮点转换掩盖的超精度 |
| V152 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.50,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 十进制数值等价，同一体重不因书写方式改变 |
| V153 | REQ-002 REQ-003 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":725e-1,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 十进制数值等价，同一体重不因书写方式改变 |
| V154 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"monthly","expectedRevision":2}` | `PUT /assessment/steps/3` | 200 | `保存(3,submit)` | 仅替换第3组，版本 3，无结果，未开通 | 覆盖其余合法频率 |
| V155 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"weekly","expectedRevision":2}` | `PUT /assessment/steps/3` | 200 | `保存(3,submit)` | 仅替换第3组，版本 3，无结果，未开通 | 覆盖其余合法频率 |
| V156 | REQ-002 REQ-003 | 等价 边界 | A2 | `{"exerciseFrequency":"daily","expectedRevision":2}` | `PUT /assessment/steps/3` | 200 | `保存(3,submit)` | 仅替换第3组，版本 3，无结果，未开通 | 覆盖其余合法频率 |
| V157 | REQ-002 REQ-003 | 等价 边界 | A0 | `{"sex":"male","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(1,2)` | 仅替换第1组，版本 1，无结果，未开通 | 覆盖另一合法性别 |
| V158 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":72.5,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 减重须严格向下且目标原值 BMI ≥ 18.5 |
| V159 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":72.6,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 减重须严格向下且目标原值 BMI ≥ 18.5 |
| V160 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":72.4,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 减重须严格向下且目标原值 BMI ≥ 18.5 |
| V161 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":200,"weightKg":80,"targetWeightKg":73.9,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 减重须严格向下且目标原值 BMI ≥ 18.5 |
| V162 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":200,"weightKg":80,"targetWeightKg":74,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 减重须严格向下且目标原值 BMI ≥ 18.5 |
| V163 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":200,"weightKg":80,"targetWeightKg":74.1,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 减重须严格向下且目标原值 BMI ≥ 18.5 |
| V164 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"lose","heightCm":125,"weightKg":40,"targetWeightKg":28.9,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 18.496 显示为 18.50 仍须拒绝 |
| V165 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":65,"targetWeightKg":64.9,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 维持只检验等重，不沿用减重 BMI 门槛 |
| V166 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":165,"weightKg":65,"targetWeightKg":65.1,"expectedRevision":1}` | `PUT /assessment/steps/2` | 422 | `INVALID_FIELD targetWeightKg` | 快照不变 | 维持只检验等重，不沿用减重 BMI 门槛 |
| V167 | REQ-002 REQ-004 | 等价 边界 | A1 | `{"goal":"maintain","heightCm":200,"weightKg":70,"targetWeightKg":70,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 仅替换第2组，版本 2，无结果，未开通 | 维持只检验等重，不沿用减重 BMI 门槛 |
| V168 | REQ-003 REQ-009 | 边界 异常 | A3 | `{}` | `POST /assessment/submit` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 提交不能省略或转换版本 |
| V169 | REQ-003 REQ-009 | 边界 异常 | A3 | `{"expectedRevision":null}` | `POST /assessment/submit` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 提交不能省略或转换版本 |
| V170 | REQ-003 REQ-009 | 边界 异常 | A3 | `{"expectedRevision":-1}` | `POST /assessment/submit` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 提交不能省略或转换版本 |
| V171 | REQ-003 REQ-009 | 边界 异常 | A3 | `{"expectedRevision":1.1}` | `POST /assessment/submit` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 提交不能省略或转换版本 |
| V172 | REQ-003 REQ-009 | 边界 异常 | A3 | `{"expectedRevision":"3"}` | `POST /assessment/submit` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 提交不能省略或转换版本 |
| V173 | REQ-003 REQ-009 | 边界 异常 | A3 | `{"expectedRevision":9007199254740992}` | `POST /assessment/submit` | 422 | `INVALID_FIELD expectedRevision` | 快照不变 | 提交不能省略或转换版本 |
| V174 | REQ-009 REQ-014 | 隔离 | A3 | `{"expectedRevision":3,"dailyCalories":1}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD dailyCalories` | 快照不变 | 防止伪造计算、答案或会员状态 |
| V175 | REQ-009 REQ-014 | 隔离 | A3 | `{"expectedRevision":3,"targetDate":1}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD targetDate` | 快照不变 | 防止伪造计算、答案或会员状态 |
| V176 | REQ-009 REQ-014 | 隔离 | A3 | `{"expectedRevision":3,"age":1}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD age` | 快照不变 | 防止伪造计算、答案或会员状态 |
| V177 | REQ-009 REQ-014 | 隔离 | A3 | `{"expectedRevision":3,"algorithmVersion":1}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD algorithmVersion` | 快照不变 | 防止伪造计算、答案或会员状态 |
| V178 | REQ-009 REQ-014 | 隔离 | A3 | `{"expectedRevision":3,"isMember":1}` | `POST /assessment/submit` | 422 | `UNKNOWN_FIELD isMember` | 快照不变 | 防止伪造计算、答案或会员状态 |

## S 保存、冻结与订阅状态（52）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| S001 | REQ-007 | 状态 | A0 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":0}` | `PUT /assessment/steps/2` | 409 | `STEP_OUT_OF_ORDER` | 快照不变 | 首次填写不能跳步 |
| S002 | REQ-007 | 状态 | A0 | `{"exerciseFrequency":"never","expectedRevision":0}` | `PUT /assessment/steps/3` | 409 | `STEP_OUT_OF_ORDER` | 快照不变 | 首次填写不能跳步 |
| S003 | REQ-009 | 状态 | A0 | `{"expectedRevision":0}` | `POST /assessment/submit` | 409 | `ASSESSMENT_INCOMPLETE` | 快照不变 | 缺任一步不能生成结果 |
| S004 | REQ-015 REQ-018 | 状态 隔离 | A0 | `{}` | `POST /pay` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S005 | REQ-015 REQ-018 | 状态 隔离 | A0 | `—` | `GET /result` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S006 | REQ-007 | 状态 | A1 | `{"exerciseFrequency":"never","expectedRevision":1}` | `PUT /assessment/steps/3` | 409 | `STEP_OUT_OF_ORDER` | 快照不变 | 首次填写不能跳步 |
| S007 | REQ-009 | 状态 | A1 | `{"expectedRevision":1}` | `POST /assessment/submit` | 409 | `ASSESSMENT_INCOMPLETE` | 快照不变 | 缺任一步不能生成结果 |
| S008 | REQ-015 REQ-018 | 状态 隔离 | A1 | `{}` | `POST /pay` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S009 | REQ-015 REQ-018 | 状态 隔离 | A1 | `—` | `GET /result` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S010 | REQ-009 | 状态 | A2 | `{"expectedRevision":2}` | `POST /assessment/submit` | 409 | `ASSESSMENT_INCOMPLETE` | 快照不变 | 缺任一步不能生成结果 |
| S011 | REQ-015 REQ-018 | 状态 隔离 | A2 | `{}` | `POST /pay` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S012 | REQ-015 REQ-018 | 状态 隔离 | A2 | `—` | `GET /result` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S013 | REQ-015 REQ-018 | 状态 隔离 | A3 | `{}` | `POST /pay` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S014 | REQ-015 REQ-018 | 状态 隔离 | A3 | `—` | `GET /result` | 409 | `ASSESSMENT_NOT_COMPLETED` | 快照不变 | 三步齐全与提交完成是不同状态 |
| S015 | REQ-005 REQ-007 | 幂等 | A2 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":1}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 快照不变 | 原值旧版重发应返回最新进度且无写入 |
| S016 | REQ-005 REQ-007 | 幂等 | A2 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":2}` | `PUT /assessment/steps/2` | 200 | `保存(2,3)` | 快照不变 | 原值当前版重发应返回最新进度且无写入 |
| S017 | REQ-005 REQ-007 | 幂等 | A3 | `{"sex":"female","age":34,"expectedRevision":0}` | `PUT /assessment/steps/1` | 200 | `保存(3,submit)` | 快照不变 | 后续步骤已保存时重放首步应返回最新进度且无写入 |
| S018 | REQ-005 REQ-007 | 幂等 | A3 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":999}` | `PUT /assessment/steps/2` | 200 | `保存(3,submit)` | 快照不变 | 保存优先级规定先比内容，再判版本应返回最新进度且无写入 |
| S019 | REQ-005 REQ-006 REQ-007 | 状态 | A3 | `{"sex":"male","age":40,"expectedRevision":3}` | `PUT /assessment/steps/1` | 200 | `保存(4,submit)` | 仅替换第1组，版本 4，无结果，未开通 | 回改早期答案不能删除后续步骤 |
| S020 | REQ-007 REQ-008 | 状态 幂等 | A3 | `{"sex":"male","age":40,"expectedRevision":2}` | `PUT /assessment/steps/1` | 409 | `REVISION_CONFLICT` | 快照不变 | 旧请求不能覆盖已保存值 |
| S021 | REQ-007 REQ-013 | 状态 幂等 | 免费 | `{"sex":"male","age":40,"expectedRevision":3}` | `PUT /assessment/steps/1` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S022 | REQ-007 REQ-013 | 状态 幂等 | 免费 | `{"sex":"female","age":34,"expectedRevision":3}` | `PUT /assessment/steps/1` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S023 | REQ-007 REQ-013 | 状态 幂等 | 会员 | `{"sex":"male","age":40,"expectedRevision":3}` | `PUT /assessment/steps/1` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S024 | REQ-007 REQ-013 | 状态 幂等 | 会员 | `{"sex":"female","age":34,"expectedRevision":3}` | `PUT /assessment/steps/1` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S025 | REQ-005 REQ-006 REQ-007 | 状态 | A3 | `{"goal":"lose","heightCm":165,"weightKg":73,"targetWeightKg":65,"expectedRevision":3}` | `PUT /assessment/steps/2` | 200 | `保存(4,submit)` | 仅替换第2组，版本 4，无结果，未开通 | 回改早期答案不能删除后续步骤 |
| S026 | REQ-007 REQ-008 | 状态 幂等 | A3 | `{"goal":"lose","heightCm":165,"weightKg":73,"targetWeightKg":65,"expectedRevision":2}` | `PUT /assessment/steps/2` | 409 | `REVISION_CONFLICT` | 快照不变 | 旧请求不能覆盖已保存值 |
| S027 | REQ-007 REQ-013 | 状态 幂等 | 免费 | `{"goal":"lose","heightCm":165,"weightKg":73,"targetWeightKg":65,"expectedRevision":3}` | `PUT /assessment/steps/2` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S028 | REQ-007 REQ-013 | 状态 幂等 | 免费 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":3}` | `PUT /assessment/steps/2` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S029 | REQ-007 REQ-013 | 状态 幂等 | 会员 | `{"goal":"lose","heightCm":165,"weightKg":73,"targetWeightKg":65,"expectedRevision":3}` | `PUT /assessment/steps/2` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S030 | REQ-007 REQ-013 | 状态 幂等 | 会员 | `{"goal":"lose","heightCm":165,"weightKg":72.5,"targetWeightKg":65,"expectedRevision":3}` | `PUT /assessment/steps/2` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S031 | REQ-005 REQ-006 REQ-007 | 状态 | A3 | `{"exerciseFrequency":"daily","expectedRevision":3}` | `PUT /assessment/steps/3` | 200 | `保存(4,submit)` | 仅替换第3组，版本 4，无结果，未开通 | 回改早期答案不能删除后续步骤 |
| S032 | REQ-007 REQ-008 | 状态 幂等 | A3 | `{"exerciseFrequency":"daily","expectedRevision":2}` | `PUT /assessment/steps/3` | 409 | `REVISION_CONFLICT` | 快照不变 | 旧请求不能覆盖已保存值 |
| S033 | REQ-007 REQ-013 | 状态 幂等 | 免费 | `{"exerciseFrequency":"daily","expectedRevision":3}` | `PUT /assessment/steps/3` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S034 | REQ-007 REQ-013 | 状态 幂等 | 免费 | `{"exerciseFrequency":"never","expectedRevision":3}` | `PUT /assessment/steps/3` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S035 | REQ-007 REQ-013 | 状态 幂等 | 会员 | `{"exerciseFrequency":"daily","expectedRevision":3}` | `PUT /assessment/steps/3` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S036 | REQ-007 REQ-013 | 状态 幂等 | 会员 | `{"exerciseFrequency":"never","expectedRevision":3}` | `PUT /assessment/steps/3` | 409 | `ASSESSMENT_FROZEN` | 快照不变 | 完成冻结优先于同值重放 |
| S037 | REQ-009 REQ-013 | 状态 幂等 | A3 | `{"expectedRevision":2}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S038 | REQ-009 REQ-013 | 状态 幂等 | A3 | `{"expectedRevision":3}` | `POST /assessment/submit` | 200 | `完成(3)` | 免费，版本 3，A 结果仅一行 | 已完成也必须核对来源版本，重提不重算 |
| S039 | REQ-009 REQ-013 | 状态 幂等 | A3 | `{"expectedRevision":4}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S040 | REQ-009 REQ-013 | 状态 幂等 | A3 | `{"expectedRevision":9007199254740991}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S041 | REQ-009 REQ-013 | 状态 幂等 | 免费 | `{"expectedRevision":2}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S042 | REQ-009 REQ-013 | 状态 幂等 | 免费 | `{"expectedRevision":3}` | `POST /assessment/submit` | 200 | `完成(3)` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S043 | REQ-009 REQ-013 | 状态 幂等 | 免费 | `{"expectedRevision":4}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S044 | REQ-009 REQ-013 | 状态 幂等 | 免费 | `{"expectedRevision":9007199254740991}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S045 | REQ-009 REQ-013 | 状态 幂等 | 会员 | `{"expectedRevision":2}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S046 | REQ-009 REQ-013 | 状态 幂等 | 会员 | `{"expectedRevision":3}` | `POST /assessment/submit` | 200 | `完成(3)` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S047 | REQ-009 REQ-013 | 状态 幂等 | 会员 | `{"expectedRevision":4}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S048 | REQ-009 REQ-013 | 状态 幂等 | 会员 | `{"expectedRevision":9007199254740991}` | `POST /assessment/submit` | 409 | `REVISION_CONFLICT` | 快照不变 | 已完成也必须核对来源版本，重提不重算 |
| S049 | REQ-015 REQ-016 REQ-017 | 隔离 | 免费 | `—` | `GET /result` | 200 | `摘要(A)` | 快照不变 | 只允许当前身份对应的精确键集合 |
| S050 | REQ-018 REQ-019 | 幂等 状态 | 免费 | `{}` | `POST /pay` | 200 | `已开通` | 只更新本人订阅和首次时间 | 首次开通与重放返回相同回执 |
| S051 | REQ-015 REQ-016 REQ-017 | 隔离 | 会员 | `—` | `GET /result` | 200 | `完整(A)` | 快照不变 | 只允许当前身份对应的精确键集合 |
| S052 | REQ-018 REQ-019 | 幂等 状态 | 会员 | `{}` | `POST /pay` | 200 | `已开通` | 快照不变 | 首次开通与重放返回相同回执 |

## K 真实提交与独立计算常量（13）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| K001 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.63 / 1539 / UTC+105 天，未开通 | A 校验单位、系数、舍入与自然日偏移 |
| K002 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"sex":"male","age":40,"goal":"maintain","heightCm":180,"weightKg":81,"targetWeightKg":81,"exerciseFrequency":"weekly"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 25 / 2610 / UTC+0 天，未开通 | B 校验单位、系数、舍入与自然日偏移 |
| K003 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"targetWeightKg":72.4}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.63 / 1539 / UTC+2 天，未开通 | C 校验单位、系数、舍入与自然日偏移 |
| K004 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"weightKg":73}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.81 / 1545 / UTC+112 天，未开通 | D 校验单位、系数、舍入与自然日偏移 |
| K005 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"exerciseFrequency":"monthly"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.63 / 1668 / UTC+105 天，未开通 | 月 校验单位、系数、舍入与自然日偏移 |
| K006 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"exerciseFrequency":"weekly"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.63 / 1924 / UTC+105 天，未开通 | 周 校验单位、系数、舍入与自然日偏移 |
| K007 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"exerciseFrequency":"daily"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.63 / 2181 / UTC+105 天，未开通 | 日 校验单位、系数、舍入与自然日偏移 |
| K008 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"sex":"male"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 26.63 / 1719 / UTC+105 天，未开通 | 男 校验单位、系数、舍入与自然日偏移 |
| K009 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"age":99,"heightCm":90,"weightKg":25,"targetWeightKg":25,"goal":"maintain"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 30.86 / 188 / UTC+0 天，未开通 | 低 校验单位、系数、舍入与自然日偏移 |
| K010 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"age":18,"sex":"male","heightCm":243,"weightKg":300,"targetWeightKg":300,"goal":"maintain","exerciseFrequency":"daily"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 50.81 / 7537 / UTC+0 天，未开通 | 高 校验单位、系数、舍入与自然日偏移 |
| K011 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"heightCm":90,"weightKg":300,"targetWeightKg":300,"goal":"maintain"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 370.37 / 3878 / UTC+0 天，未开通 | 极 校验单位、系数、舍入与自然日偏移 |
| K012 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"heightCm":200,"weightKg":74.1,"targetWeightKg":74}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 18.53 / 1793 / UTC+2 天，未开通 | 舍入 校验单位、系数、舍入与自然日偏移 |
| K013 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | A0 | `{"heightCm":160,"weightKg":65,"targetWeightKg":65,"goal":"maintain","exerciseFrequency":"weekly"}` | `A 合并输入后依次保存三步，提交 v3，查库` | 200×4 | `保存(1,2) → 保存(2,3) → 保存(3,submit) → 完成(3)` | 仅一行结果 v3 / 25.39 / 1979 / UTC+0 天，未开通 | 半卡 校验单位、系数、舍入与自然日偏移 |

## U 算法入口单元测试（38）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| U001 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1539 / 2027-04-06` | 纯计算，无数据库操作 | A 校验单位、系数、舍入与自然日偏移 |
| U002 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"sex":"male","age":40,"goal":"maintain","heightCm":180,"weightKg":81,"targetWeightKg":81,"exerciseFrequency":"weekly"}` | `以 A 合并输入调用计算两次` | 不适用 | `25 / 2610 / 2026-12-22` | 纯计算，无数据库操作 | B 校验单位、系数、舍入与自然日偏移 |
| U003 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"targetWeightKg":72.4}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1539 / 2026-12-24` | 纯计算，无数据库操作 | C 校验单位、系数、舍入与自然日偏移 |
| U004 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":73}` | `以 A 合并输入调用计算两次` | 不适用 | `26.81 / 1545 / 2027-04-13` | 纯计算，无数据库操作 | D 校验单位、系数、舍入与自然日偏移 |
| U005 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"exerciseFrequency":"monthly"}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1668 / 2027-04-06` | 纯计算，无数据库操作 | 月 校验单位、系数、舍入与自然日偏移 |
| U006 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"exerciseFrequency":"weekly"}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1924 / 2027-04-06` | 纯计算，无数据库操作 | 周 校验单位、系数、舍入与自然日偏移 |
| U007 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"exerciseFrequency":"daily"}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 2181 / 2027-04-06` | 纯计算，无数据库操作 | 日 校验单位、系数、舍入与自然日偏移 |
| U008 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"sex":"male"}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1719 / 2027-04-06` | 纯计算，无数据库操作 | 男 校验单位、系数、舍入与自然日偏移 |
| U009 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"age":99,"heightCm":90,"weightKg":25,"targetWeightKg":25,"goal":"maintain"}` | `以 A 合并输入调用计算两次` | 不适用 | `30.86 / 188 / 2026-12-22` | 纯计算，无数据库操作 | 低 校验单位、系数、舍入与自然日偏移 |
| U010 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"age":18,"sex":"male","heightCm":243,"weightKg":300,"targetWeightKg":300,"goal":"maintain","exerciseFrequency":"daily"}` | `以 A 合并输入调用计算两次` | 不适用 | `50.81 / 7537 / 2026-12-22` | 纯计算，无数据库操作 | 高 校验单位、系数、舍入与自然日偏移 |
| U011 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":90,"weightKg":300,"targetWeightKg":300,"goal":"maintain"}` | `以 A 合并输入调用计算两次` | 不适用 | `370.37 / 3878 / 2026-12-22` | 纯计算，无数据库操作 | 极 校验单位、系数、舍入与自然日偏移 |
| U012 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":200,"weightKg":74.1,"targetWeightKg":74}` | `以 A 合并输入调用计算两次` | 不适用 | `18.53 / 1793 / 2026-12-24` | 纯计算，无数据库操作 | 舍入 校验单位、系数、舍入与自然日偏移 |
| U013 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":160,"weightKg":65,"targetWeightKg":65,"goal":"maintain","exerciseFrequency":"weekly"}` | `以 A 合并输入调用计算两次` | 不适用 | `25.39 / 1979 / 2026-12-22` | 纯计算，无数据库操作 | 半卡 校验单位、系数、舍入与自然日偏移 |
| U014 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2028-02-28T23:59:59Z | `{"targetWeightKg":72.4}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1539 / 2028-03-01` | 纯计算，无数据库操作 | 闰日 校验单位、系数、舍入与自然日偏移 |
| U015 | REQ-009 REQ-010 REQ-011 REQ-012 REQ-013 | 边界 等价 | 算法适配器，2026-12-31T23:59:59Z | `{"targetWeightKg":72.4}` | `以 A 合并输入调用计算两次` | 不适用 | `26.63 / 1539 / 2027-01-02` | 纯计算，无数据库操作 | 年末 校验单位、系数、舍入与自然日偏移 |
| U016 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"age":"缺失"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 age，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U017 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"age":17}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 age，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U018 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"age":100}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 age，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U019 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"age":18.5}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 age，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U020 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":"缺失"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 heightCm，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U021 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":0}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 heightCm，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U022 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":-1}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 heightCm，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U023 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":89}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 heightCm，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U024 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"heightCm":244}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 heightCm，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U025 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":"缺失"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 weightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U026 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":24.9}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 weightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U027 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":300.1}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 weightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U028 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":72.55}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 weightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U029 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":"NaN"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 weightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U030 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"weightKg":"Infinity"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 weightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U031 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"targetWeightKg":"缺失"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 targetWeightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U032 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"targetWeightKg":75}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 targetWeightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U033 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"targetWeightKg":72.5}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 targetWeightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U034 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"targetWeightKg":42}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 targetWeightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U035 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"targetWeightKg":65.01}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 targetWeightKg，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U036 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"sex":"other"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 sex，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U037 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"exerciseFrequency":"often"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 exerciseFrequency，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |
| U038 | REQ-003 REQ-004 REQ-010 REQ-011 REQ-012 | 异常 边界 | 算法适配器，2026-12-22T12:00:00Z | `{"goal":"other"}` | `以 A 合并输入调用计算` | 不适用 | `字段错误 goal，无任何结果` | 纯计算，无数据库操作 | 绕过 HTTP 后算法仍须自行拒绝非法输入 |

## C 并发与顺序控制（7）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| C001 | REQ-008 REQ-007 | 并发 | A2 | `v2 第二步 (73,64) 与 (74,63)` | `锁行→两写均阻塞→放行→重发败者→显式用 v3 再试` | 200+409 → 409 → 200 | `保存(3,3) + REVISION_CONFLICT，旧败者仍冲突，保存(4,3)` | v3 整组等于胜方，v4 等于重试方，无结果 | 禁止字段拼接与静默覆盖 |
| C002 | REQ-007 REQ-008 | 并发 | A2 | `两个 v2 第二步 73` | `锁行→两写均阻塞→放行→重读` | 200×2 | `均保存(3,3)` | 仅一次 UPDATE，体重 730 | 同值竞争不消耗两版 |
| C003 | REQ-008 REQ-013 | 并发 | A3 | `提交与 D 编辑，均 v3，提交先` | `锁行→依指定顺序排队→两写均阻塞→放行` | 200+409 | `完成(3) + ASSESSMENT_FROZEN` | 仅 A 完成 v3，结果一份 | 版本不变也要冻结编辑 |
| C004 | REQ-008 REQ-009 REQ-013 | 并发 | A3 | `D 编辑与提交，均 v3，编辑先` | `锁行→依次排队→放行→以 v4 重提` | 200+409 → 200 | `保存(4,submit) + REVISION_CONFLICT，完成(4)` | 先 D 草稿 v4 无结果，后仅 D 的 v4 结果 | 过期提交不能固化新答案 |
| C005 | REQ-009 REQ-013 | 并发 | A3 | `两个 v3 提交` | `锁行→两写均阻塞→放行→重提` | 200×3 | `均完成(3)` | A 结果仅一次插入，生成时间不变 | 同版提交不能双算 |
| C006 | REQ-018 REQ-019 | 并发 | 免费 | `两次 POST /pay {}` | `锁行→两写均阻塞→放行→再次支付` | 200×3 | `均已开通` | 订阅只更新一次，首次时间不变，其余不变 | 重复成功不能重复开通 |
| C007 | REQ-001 REQ-014 | 并发 | 无凭证 | `两个独立客户端 {}` | `并发建号，再分别读进度` | 201×2 → 200×2 | `不同 Cookie，均进度(A0)` | 两套独立关系 | 无身份时不能错误共享用户 |

## F 故障注入与存量异常（13）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| F001 | REQ-001 REQ-022 | 异常 | 无凭证 | `POST /sessions {}` | `建号事务提交前强制失败，核对回滚，撤销故障并重试` | 503 → 201 | `SERVICE_UNAVAILABLE，后为{} + 新持久 Cookie` | 首次快照不变，重试仅生成一套 A0 | 检验跨列与跨表回滚，不容半成功 |
| F002 | REQ-005 | 异常 | A1 | `第二步 A v1` | `保存事务提交前强制失败，核对回滚，撤销故障并重试` | 503 → 200 | `SERVICE_UNAVAILABLE，后为保存(2,3)` | 首次快照不变，重试仅生成 A2 | 检验跨列与跨表回滚，不容半成功 |
| F003 | REQ-009 REQ-013 | 异常 | A3 | `提交 v3` | `插入结果后、事务提交前强制失败，核对回滚，撤销故障并重试` | 503 → 200 | `SERVICE_UNAVAILABLE，后为完成(3)` | 首次快照不变，重试仅生成一份免费 A | 检验跨列与跨表回滚，不容半成功 |
| F004 | REQ-018 REQ-019 | 异常 | 免费 | `POST /pay {}` | `开通事务提交前强制失败，核对回滚，撤销故障并重试` | 503 → 200 | `SERVICE_UNAVAILABLE，后为已开通` | 首次快照不变，重试仅生成一次开通 | 检验跨列与跨表回滚，不容半成功 |
| F005 | REQ-004 REQ-009 | 异常 | A3 | `库内目标 750` | `提交 v3` | 422 | `INVALID_FIELD targetWeightKg` | 保留脏草稿，无结果 | 不能信任历史数据 |
| F006 | REQ-004 REQ-009 | 异常 | A3 | `库内目标 420` | `提交 v3` | 422 | `INVALID_FIELD targetWeightKg` | 保留脏草稿，无结果 | 重新核对原始目标 BMI |
| F007 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 免费 | `缺订阅读结果` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |
| F008 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 免费 | `缺订阅开通` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |
| F009 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 免费 | `缺结果读结果` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |
| F010 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 免费 | `缺结果开通` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |
| F011 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 免费 | `缺结果重提 v3` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |
| F012 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 会员 | `订阅查询不可用时读结果` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |
| F013 | REQ-013 REQ-016 REQ-017 REQ-019 | 异常 | 免费 | `会话查询不可用时读进度` | `隔离库移除指定关联或暂时改名表，发请求，恢复表名` | 503 | `SERVICE_UNAVAILABLE` | 故障期间快照不变，无补建或临时开通 | 关系缺失或不可核实时关闭受保护输出 |

## E 多请求、跨用户与重启（11）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| E001 | REQ-006 REQ-009 REQ-015 REQ-016 REQ-018 REQ-019 | 状态 幂等 隔离 | A2 | `A 第三步，v3，{}` | `新客户端恢复→保存→提交→摘要→开通→完整→重放→重读` | 200×8 | `进度(A2)→保存(3,submit)→完成(3)→摘要(A)→已开通→完整(A)→已开通→完整(A)` | 仅一份 A 和一次激活，首次时间、生成时间不变 | 通过真实 HTTP 串起权限闭环 |
| E002 | REQ-014 REQ-015 REQ-016 REQ-017 | 状态 幂等 隔离 | 会员+B免费 | `B 加 isMember=true Cookie` | `交替读 A、B 结果和进度，再读 A` | 200×5 | `完整(A)、摘要(B)、各自完成进度、完整(A)` | 双用户快照不变 | 防止缓存串户与客户端自授权限 |
| E003 | REQ-016 REQ-019 | 状态 幂等 隔离 | 会员 | `数据库降级并保留首次时间` | `查结果→降级→复查→再开通→复查` | 200×4 | `完整(A)→摘要(A)→已开通→完整(A)` | 复用首次时间和原结果 | 权限实时降级，重开不覆盖首次时间 |
| E004 | REQ-005 REQ-006 REQ-007 | 状态 幂等 隔离 | A1 | `第二步 A v1` | `丢弃成功响应→复读整组→原请求重试` | 200×3 | `保存(2,3)→进度(A2)→保存(2,3)` | 一次 UPDATE，v2 | 区分已提交与真实回滚 |
| E005 | REQ-007 REQ-008 | 状态 幂等 隔离 | A2 | `v2 改 73，旧 A v1` | `修改→重放旧值→复读` | 200 → 409 → 200 | `保存(3,3)→REVISION_CONFLICT→D 前两组` | 体重 730，v3，未开通 | 过去成功的请求不应覆盖后来保存的新值 |
| E006 | REQ-009 REQ-012 REQ-013 | 状态 幂等 隔离 | A3 | `v3` | `丢弃提交响应→查进度→重提→读结果` | 200×4 | `完成(3)→进度(免费)→完成(3)→摘要(A)` | 仅一份结果，时间不变 | 丢回执时按状态确认 |
| E007 | REQ-016 REQ-018 REQ-019 | 状态 幂等 隔离 | 免费 | `{}` | `丢弃开通响应→读结果→重放→再读` | 200×4 | `已开通→完整(A)→已开通→完整(A)` | 仅一次更新，首次时间不变 | 超时后按权限确认 |
| E008 | REQ-012 REQ-013 REQ-016 | 状态 幂等 隔离 | 免费 | `固定历史生成日 A` | `重提 v3→开通→读结果两次` | 200×4 | `完成(3)→已开通→完整(A)×2` | 日期仍为 2027-04-06，保留生成时刻 | 跨日读取与支付不能重算 |
| E009 | REQ-017 | 状态 幂等 隔离 | 免费 | `首页、RSC 预取、结果` | `分别请求 /、带 RSC 头的 / 和 /result` | 200×3 | `页面及预取不含付费数据、凭证，结果为摘要(A)` | 快照不变 | 检查 JSON 以外的旁路 |
| E010 | REQ-004 REQ-005 | 状态 幂等 隔离 | A1 | `目标 75 后修正为 65` | `连续保存第二步 v1` | 422 → 200 | `INVALID_FIELD targetWeightKg → 保存(2,3)` | 先不变，后 A2 | 校验失败可原地纠正 |
| E011 | REQ-013 REQ-022 | 状态 幂等 隔离 | 会员+B免费 | `原 Cookie` | `重启应用，分别重新读取进度与结果` | 200×4 | `本人进度与完整(A)、摘要(B)` | 重启前后同一批行及时间 | 排除仅在进程内保存 |

## D 数据库约束（17）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| D001 | REQ-022 REQ-028 | 异常 边界 | A0 | `孤儿订阅` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23503，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D002 | REQ-022 REQ-028 | 异常 边界 | 免费 | `错版结果` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23503，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D003 | REQ-022 REQ-028 | 异常 边界 | 免费 | `重复结果` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23505，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D004 | REQ-022 REQ-028 | 异常 边界 | 免费 | `同用户第二份订阅` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23505，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D005 | REQ-022 REQ-028 | 异常 边界 | 免费 | `同用户第二份测评` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23505，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D006 | REQ-022 REQ-028 | 异常 边界 | A0 | `第 2 步部分为空` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D007 | REQ-022 REQ-028 | 异常 边界 | A0 | `跳步填频率` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D008 | REQ-022 REQ-028 | 异常 边界 | A0 | `开通时间缺失` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D009 | REQ-022 REQ-028 | 异常 边界 | 免费 | `已有关联结果时改父版本` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23503，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D010 | REQ-022 REQ-028 | 异常 边界 | 免费 | `已有用户关联时删用户` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23503，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D011 | REQ-022 REQ-028 | 异常 边界 | A0 | `非法年龄 17` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D012 | REQ-022 REQ-028 | 异常 边界 | A0 | `未填满却置完成` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D013 | REQ-022 REQ-028 | 异常 边界 | A0 | `空草稿版本 1` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D014 | REQ-022 REQ-028 | 异常 边界 | 免费 | `完成后目标倒挂` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D015 | REQ-022 REQ-028 | 异常 边界 | 免费 | `结果热量 0` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D016 | REQ-022 REQ-028 | 异常 边界 | A0 | `过短会话摘要` | `在独立事务仅制造所列违规，取约束名并回滚` | 不适用 | `23514，命中对应约束` | 快照不变 | 排除因其他约束误报成功 |
| D017 | REQ-022 REQ-028 | 异常 边界 | A0 | `五表目录` | `查询列、主外键、唯一键及引用动作` | 不适用 | `联合键、归属、RESTRICT 与 ER 一致` | 快照不变 | 防止图与持久化模型漂移 |

## B 浏览器交互（7）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| B001 | REQ-006 REQ-020 REQ-032 | 状态 异常 | 全新浏览器 | `A 的前两步` | `检查入口用途和虚构提示→开始→保存两步→关闭上下文→只恢复 Cookie` | 201 → 200×2 → 200 | `空对象、两次保存回执、进度(A2)，界面在第 3 步` | A2，体重 725 | 用户可独立恢复，未确认内容不推进 |
| B002 | REQ-005 REQ-006 REQ-020 REQ-032 | 状态 异常 | A0 | `A 第一步` | `拦截保存并断网→验证输入→恢复联网重试` | 首次无响应 → 200 | `保留 34，无虚假成功，重试保存(1,2)` | 先 A0 后 A1 | 网络异常不能丢输入 |
| B003 | REQ-006 REQ-020 REQ-032 | 状态 异常 | A2 | `首次恢复返回 503` | `重入→点击重试` | 503 → 200 | `SERVICE_UNAVAILABLE → 进度(A2)，未发建号` | 快照不变 | 防止空表单覆盖已保存进度 |
| B004 | REQ-015 REQ-016 REQ-018 REQ-020 REQ-032 | 状态 异常 | 免费 | `模拟支付` | `读摘要→打开→关闭→再开→确认→刷新` | 200，全程仅一次支付 | `先摘要(A)，关窗无请求，最终完整(A)` | 只更新一次订阅 | 关窗不买，刷新后仍解锁 |
| B005 | REQ-016 REQ-019 REQ-020 REQ-032 | 状态 异常 | 免费 | `首次支付拦截 503` | `确认→复读→再试→复读` | 503 → 200×3 | `SERVICE_UNAVAILABLE → 摘要(A) → 已开通 → 完整(A)` | 首次仍 inactive，后一次 active | 付费失败时不提前展示结果 |
| B006 | REQ-008 REQ-033 | 状态 异常 | A3 | `第二客户端改 74，界面拟改 73` | `核对七项及单位→回改→制造冲突→检查提交按钮→明确重试` | 200 → 409 → 200 | `保存(4,submit) → REVISION_CONFLICT，禁止旧提交 → 保存(5,submit)` | 冲突时 74，确认后才 73，v5 | 过期摘要不能直接提交 |
| B007 | REQ-004 REQ-020 | 状态 异常 | A1 | `目标 75` | `填第二步并尝试保存` | 前端拦截或 422 | `定位目标体重，若发请求则 INVALID_FIELD targetWeightKg` | 快照不变 | 非法值须能定位和纠正 |

## Q 交付与受控环境核验（11）

| 测试编号 | 需求编号 | 方法 | 前置条件 | 输入数据 | 操作步骤 | 预期 HTTP 状态码 | 预期响应 | 预期数据库状态 | 测试理由 |
|---|---|---|---|---|---|---|---|---|---|
| Q001 | REQ-017 REQ-022 | 交付核验 | 隔离部署 | `普通日志、故障日志、匿名角色` | `检索虚构标记并以匿名身份核查表权限` | 按相应业务调用 | `无原值、完整结果或凭证，匿名无权读取` | 无匿名读写 | 防止 API 之外泄露 |
| Q002 | REQ-021 REQ-023 | 交付核验 | 干净环境 | `锁文件与本机隔离库` | `按 README 安装，检查 Node.js、TypeScript、构建和一键套件，连续两轮，副本故意改坏断言和连接` | 按矩阵 | `正常全通过退出 0，缺测、断库、失败均非零` | 两轮独立空库，清理各自 schema | 防止空跑和假绿 |
| Q003 | REQ-024 | 交付核验 | 已交付演示地址 | `新浏览器和 A` | `从公网执行 B001 和 E001 对应用户旅程，刷新` | 入口 200，建号 201，其余成功 200 | `HTTPS 直接可用，摘要(A)→完整(A)` | 一用户一结果一次激活 | 区分本地成功和部署成功 |
| Q004 | REQ-025 | 交付核验 | README 提供 cURL 或 Postman | `独立新会话 A` | `复制命令，对比支付前、后、重放、去凭证` | 201 → 200… → 401 | `摘要(A)、完整(A)两次，SESSION_REQUIRED` | 原结果和首次时间不变 | 验证交付示例可复制 |
| Q005 | REQ-026 | 交付核验 | 独立评审样本 | `公布样本 Cookie 与新用户` | `空客户端先查样本，再查新完成用户，再去掉 Cookie` | 200 → 200 → 401 | `样本完整、新人摘要、SESSION_REQUIRED` | 样本不变，新人 inactive | 样本有效且隔离 |
| Q006 | REQ-027 | 交付核验 | 交付仓库 | `GitHub URL 和 README` | `新会话访问，再按说明核环境、建库、API、测试理由与未覆盖项` | 仓库 200 | `仓库可访问，路径、示例、错误与命令可复现` | 新测试库可重建 | 评审能独立复现 |
| Q007 | REQ-028 | 交付核验 | 已迁移空库 | `ER、迁移目录和 D017 输出` | `逐一比对图示基数、列、PK、FK、唯一键` | 不适用 | `实际图与目录一致` | 仅查询目录 | 避免只核文件存在 |
| Q008 | REQ-029 | 交付核验 | 复盘可用 | `AI 复盘与验证证据` | `逐项核对建模、类型、迁移、数据、逻辑及否决依据` | 不适用 | `事实可追溯，未否决也明确说明` | 不涉及 | 人工核真实性 |
| Q009 | REQ-030 | 交付核验 | 交付清单 | `文件名、日期、四位收件人和五类材料` | `对照原题核清单与链接，只核验` | 链接 200 | `命名合规、无缺件、截止时区已确认` | 不涉及 | 避免漏件或时间误解 |
| Q010 | REQ-031 | 交付核验 | CI 可见 | `当前提交与故障分支记录` | `核 badge 链接、提交号、套件和失败传播` | 记录 200 | `与当前提交一致，失败任务红灯` | 独立临时库 | 静态徽章不足以佐证 |
| Q011 | REQ-011 REQ-013 | 交付核验 | 可替换算法配置的测试构建 | `未注册版本、无系数、非法输出` | `分别配置后提交 A3，恢复版本后重试` | 503 → 200 | `SERVICE_UNAVAILABLE → 完成(3)` | 先 A3 无结果，再仅一份 A | 禁止静默选默认算法或产生部分值 |
