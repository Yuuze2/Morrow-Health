import { createHash, randomBytes } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import pg from 'pg'

export class Mismatch extends Error {}
export class Blocked extends Error {}
export function check(condition, note) {
  if (!condition) throw new Mismatch(note)
}
export function equal(actual, expected, label) {
  check(isDeepStrictEqual(actual, expected), label)
}

export const base = process.env.APP_ORIGIN
const schema = process.env.TEST_SCHEMA
const url = new URL(process.env.DATABASE_URL)
if (
  !/^test_[a-f0-9]{24}$/.test(schema) ||
  schema !== url.searchParams.get('schema') ||
  url.hostname !== '127.0.0.1' ||
  !/^\/\w+_test$/.test(url.pathname) ||
  url.username !== 'assessment_test' ||
  url.protocol !== 'postgresql:' ||
  !/^http:\/\/127\.0\.0\.1:\d+$/.test(base)
)
  throw new Error('禁止在非隔离环境运行')

export const db = new pg.Client({ connectionString: url.href })
export const query = async (sql, args) => (await db.query(sql, args)).rows
// Order only by immutable primary keys. Keep every column and xmin in the comparison.
const primaryKeys = {
  app_users: 'x.id',
  sessions: 'x.token_hash',
  assessments: 'x.id',
  assessment_results: 'x.assessment_id, x.source_revision',
  subscriptions: 'x.user_id',
}
export const tables = Object.keys(primaryKeys)
export async function connect() {
  await db.connect()
  await query('SET search_path TO ' + schema)
  await query("SET TIME ZONE 'UTC'")
  await query("SET lock_timeout='4s'")
  const [env] = await query('SELECT current_database() AS db,current_user AS role,current_schema() AS scope')
  equal(env, { db: url.pathname.slice(1), role: url.username, scope: schema }, '数据库隔离失败')
  const [counts] = await query(
    'SELECT count(*)::int AS n FROM pg_tables WHERE schemaname=$1 AND tablename=ANY($2)',
    [schema, tables],
  )
  check(counts.n === 5, '迁移后表数量异常')
  check(
    (await snapshot()).every((rows) => rows.length === 0),
    '测试初始 schema 非空',
  )
  await query('CREATE TABLE writes (relation text, operation text)')
  await query(
    'CREATE FUNCTION record_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO writes VALUES(TG_TABLE_NAME, TG_OP); RETURN NULL; END $$',
  )
  for (const table of tables)
    await query(
      'CREATE TRIGGER record_write AFTER INSERT OR UPDATE ON ' +
        table +
        ' FOR EACH ROW EXECUTE FUNCTION record_write()',
    )
  await query(
    "CREATE FUNCTION abort_write() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'controlled rollback'; END $$",
  )
}
export async function reset() {
  // Only the verified, newly created schema from this test process.
  for (const t of ['assessment_results', 'subscriptions', 'assessments', 'sessions', 'app_users', 'writes']) {
    await query('DELETE FROM ' + schema + '.' + t)
  }
}
export async function writes() {
  return (await query('SELECT relation,operation FROM writes ORDER BY relation')).map(
    (x) => x.relation + ' ' + x.operation,
  )
}
export async function snapshot() {
  // All five relations in one statement, including MVCC versions of unchanged rows.
  const expressions = tables.map(
    (t) =>
      "(SELECT coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('tx',x.xmin::text) ORDER BY " +
      primaryKeys[t] +
      "),'[]') FROM " +
      t +
      ' x)',
  )
  return (await query('SELECT jsonb_build_array(' + expressions.join(',') + ') AS data'))[0].data
}
export const A = {
  sex: 'female',
  age: 34,
  goal: 'lose',
  heightCm: 165,
  weightKg: 72.5,
  targetWeightKg: 65,
  exerciseFrequency: 'never',
}
export const B = {
  sex: 'male',
  age: 40,
  goal: 'maintain',
  heightCm: 180,
  weightKg: 81,
  targetWeightKg: 81,
  exerciseFrequency: 'weekly',
}
export const samples = { A: [26.63, 1539, 105], B: [25, 2610, 0], D: [26.81, 1545, 112] }
export const frozen = '2026-12-22T12:00:00.000Z'
export const day = (time, n) => new Date(Date.parse(time) + 86400000 * n).toISOString().slice(0, 10)
export const stepKeys = [
  ['sex', 'age'],
  ['goal', 'heightCm', 'weightKg', 'targetWeightKg'],
  ['exerciseFrequency'],
]
export const pick = (a, keys) => Object.fromEntries(keys.map((k) => [k, a[k]]))
export const body = (n, a = A, v = n - 1) => ({ ...pick(a, stepKeys[n - 1]), expectedRevision: v })
export const save = (n) => 'PUT /assessment/steps/' + n
export const session = 'POST /sessions',
  progress = 'GET /assessment',
  submit = 'POST /assessment/submit',
  result = 'GET /result',
  pay = 'POST /pay'
export const receipt = (revision, nextStep = [1, 2, 3, 'submit'][revision]) => ({ nextStep, revision })
export const paid = { subscription_status: 'active' }
export const completed = (revision = 3) => ({ status: 'completed', revision })
export const summary = (who = 'A') => ({ access: 'preview', bmi: samples[who][0] })
export function full(who = 'A', time = frozen) {
  const [bmi, dailyCalories, n] = samples[who]
  return { access: 'full', bmi, dailyCalories, targetDate: day(time, n) }
}
export function state(n, answers = A, revision = n, done = false) {
  return {
    answers: pick(answers, stepKeys.slice(0, n).flat()),
    nextStep: done ? 'result' : receipt(n).nextStep,
    revision,
    status: done ? 'completed' : 'draft',
  }
}
export const digest = (token) => createHash('sha256').update(token).digest()
export function verifyCookie(raw) {
  const match = raw?.match(/^sessionId=([A-Za-z0-9_-]{43});/)
  check(match && Buffer.from(match[1], 'base64url').length === 32, 'Cookie 名称或格式')
  const flags = raw.toLowerCase().split(/;\s*/).slice(1)
  for (const flag of ['secure', 'httponly', 'samesite=lax', 'path=/', 'max-age=604800'])
    check(flags.includes(flag), 'Cookie ' + flag)
  check(!flags.some((x) => x.startsWith('domain=')), 'Cookie 跨域')
  return match[1]
}
export async function raw(op, token, data, extra = {}) {
  const [method, path, header] = op.split(' ')
  const headers = { ...extra }
  if (token) headers.Cookie = 'sessionId=' + token + (extra.Cookie ? '; ' + extra.Cookie : '')
  if (header) {
    const [key, value] = header.split('=')
    headers[key] = value
  }
  const content =
    data === undefined || ['—', '空正文', '仅原 Cookie'].includes(data)
      ? undefined
      : typeof data === 'string'
        ? data
        : JSON.stringify(data)
  if (content !== undefined) headers['Content-Type'] = 'application/json'
  const start = Date.now()
  const res = await fetch(base + path, {
    method,
    headers,
    body: content,
    redirect: 'manual',
    signal: AbortSignal.timeout(12000),
  })
  const text = await res.text()
  return { status: res.status, headers: res.headers, text, token, op, start, end: Date.now() }
}
export function verify(r, status, expected) {
  const name = r.op
    .split('?')[0]
    .split(' ')
    .slice(0, 2)
    .join(' ')
    .replace(/[0-9a-f-]{36}/g, '{id}')
  check(r.status === status, name + ' 期望 ' + status + ' 实际 ' + r.status)
  check(/\bno-store\b/i.test(r.headers.get('cache-control') ?? ''), name + ' 缺少 no-store')
  if (status === 403) check(r.headers.get('access-control-allow-credentials') !== 'true', '跨站授权')
  if (status === 405)
    check(r.headers.get('allow')?.split(/,\s*/).includes(expected.split('Allow=')[1]), name + ' Allow')
  if (name.startsWith('HEAD ')) return equal(r.text, '', 'HEAD 响应正文')
  check(/^application\/json\b/i.test(r.headers.get('content-type') ?? ''), name + ' 非 JSON 类型')
  check(!r.token || !r.text.includes(r.token), '正文泄露凭证')
  let obj
  try {
    obj = JSON.parse(r.text)
  } catch {
    throw new Mismatch(name + ' JSON 无法解析')
  }
  if (status >= 400) {
    const [code, field] = expected.split(' ')
    check(obj && typeof obj.message === 'string' && obj.message.trim().length > 0, name + ' 错误消息缺失')
    check(
      !/stack|postgres|prisma|select\s+.+from|sessionId=|at \w+\s*\(|1539|2027-04-06|72\.5/i.test(
        obj.message,
      ),
      '错误信息包含内部数据',
    )
    equal(
      obj,
      { code, message: obj.message, ...(status === 422 ? { field } : {}) },
      name + ' 错误 DTO 期望 ' + expected,
    )
    if (status === 503) check(!r.headers.get('set-cookie'), '回滚后仍签发凭证')
  } else if (expected.access === 'preview') {
    const msg = obj?.upgradeMessage
    check(
      typeof msg === 'string' &&
        /模拟支付/.test(msg) &&
        /摄入|热量/.test(msg) &&
        /日期/.test(msg) &&
        !/[\d]|[A-Za-z0-9+/]{20}/.test(msg),
      '摘要提示缺失或泄露',
    )
    equal(obj, { ...expected, upgradeMessage: msg }, name + ' 摘要字段或值')
  } else equal(obj, expected, name + ' 成功 DTO 字段或值')
  return obj
}
export async function request(op, token, data, status, expected, headers) {
  const r = await raw(op, token, data, headers)
  verify(r, status, expected)
  return r
}
export async function owner(token) {
  const [record] = await query(
    'SELECT user_id,extract(epoch FROM expires_at-created_at)::int AS ttl FROM sessions WHERE token_hash=$1',
    [digest(token)],
  )
  check(record && Math.abs(record.ttl - 604800) <= 1, '会话摘要或 TTL 不一致')
  return record.user_id
}
export function userRows(s, id) {
  const [users, sessions, tests, results, subscriptions] = s
  const assessment = tests.find((x) => x.user_id === id)
  return [
    users.find((x) => x.id === id),
    sessions.find((x) => x.user_id === id),
    assessment,
    results.find((x) => x.assessment_id === assessment?.id),
    subscriptions.find((x) => x.user_id === id),
  ]
}
export function assertDraft(row, view) {
  const a = view.answers
  equal(
    pick(row, [
      'status',
      'revision',
      'sex',
      'age',
      'goal',
      'height_cm',
      'weight_100g',
      'target_weight_100g',
      'exercise_frequency',
    ]),
    {
      status: view.status,
      revision: view.revision,
      sex: a.sex ?? null,
      age: a.age ?? null,
      goal: a.goal ?? null,
      height_cm: a.heightCm ?? null,
      weight_100g: a.weightKg == null ? null : a.weightKg * 10,
      target_weight_100g: a.targetWeightKg == null ? null : a.targetWeightKg * 10,
      exercise_frequency: a.exerciseFrequency ?? null,
    },
    '测评落库值、版本或状态不符',
  )
}
export async function newUser() {
  const r = await request(session, null, {}, 201, {})
  const token = verifyCookie(r.headers.get('set-cookie'))
  return { id: await owner(token), token, view: state(0) }
}
export async function prepare(pre, answers = A) {
  if (pre === '无凭证' || pre === '全新浏览器') return {}
  if (pre === '伪造') return { token: randomBytes(32).toString('base64url') }
  const a = await newUser()
  if (['过期', '撤销'].includes(pre)) {
    await query(
      pre === '过期'
        ? "UPDATE sessions SET created_at=now()-interval '8 days',expires_at=now()-interval '1 day' WHERE user_id=$1"
        : 'UPDATE sessions SET revoked_at=now() WHERE user_id=$1',
      [a.id],
    )
    return a
  }
  const done = ['会员', '免费', 'B免费'].includes(pre)
  const n = done ? 3 : Number(pre[1])
  check(Number.isInteger(n) && n >= 0 && n <= 3, '未知前置状态')
  for (let i = 1; i <= n; i++) await request(save(i), a.token, body(i, answers), 200, receipt(i))
  a.view = state(n, answers, n, done)
  if (done) {
    const [bmi, kcal, days] = answers === B ? samples.B : samples.A
    const [row] = await query("UPDATE assessments SET status='completed' WHERE user_id=$1 RETURNING id", [
      a.id,
    ])
    await query(
      "INSERT INTO assessment_results (assessment_id,source_revision,algorithm_version,bmi,daily_calories,target_date,generated_at) VALUES($1,3,'health-v1',$2,$3,$4,$5)",
      [row.id, bmi, kcal, day(frozen, days), frozen],
    )
    if (pre === '会员')
      await query("UPDATE subscriptions SET status='active',first_activated_at=$2 WHERE user_id=$1", [
        a.id,
        frozen,
      ])
  }
  assertDraft(userRows(await snapshot(), a.id)[2], a.view)
  return a
}
export async function setup(pre) {
  const [first, second] = pre.split('+')
  const a = await prepare(first)
  if (second) a.b = await prepare(second, B)
  await query('DELETE FROM writes')
  a.before = await snapshot()
  return a
}
export async function unchanged(s) {
  equal(await snapshot(), s, '应保持原状的数据库快照发生变化')
}
export async function created(before, token) {
  const id = await owner(token)
  const after = await snapshot()
  const rows = userRows(after, id)
  check(rows[0] && rows[1] && rows[2] && !rows[3] && rows[4], '新账户关系缺失或提前计算')
  assertDraft(rows[2], state(0))
  check(rows[4].status === 'inactive' && rows[4].first_activated_at === null, '新账户已开通')
  equal(
    after.map((list, i) => list.filter((item) => item !== rows[i])),
    before,
    '建号影响原用户',
  )
  await request(progress, token, undefined, 200, state(0))
}
export async function changed(a, view, before = a.before) {
  const actual = await snapshot()
  const row = userRows(actual, a.id)[2]
  assertDraft(row, view)
  const expected = structuredClone(before)
  Object.assign(
    userRows(expected, a.id)[2],
    pick(row, [
      'sex',
      'age',
      'goal',
      'height_cm',
      'weight_100g',
      'target_weight_100g',
      'exercise_frequency',
      'revision',
      'tx',
    ]),
  )
  equal(actual, expected, '保存改动了额外数据')
  await request(progress, a.token, undefined, 200, view)
  await unchanged(actual)
  return actual
}
export async function activated(a, before = a.before, window) {
  const after = await snapshot()
  const sub = userRows(after, a.id)[4]
  check(
    sub.status === 'active' && Number.isFinite(Date.parse(sub.first_activated_at)),
    '未激活或首次时间为空',
  )
  if (window)
    check(
      Date.parse(sub.first_activated_at) >= window.start - 1000 &&
        Date.parse(sub.first_activated_at) <= window.end + 1000,
      '开通时间不在请求内',
    )
  const expected = structuredClone(before)
  const old = userRows(expected, a.id)[4]
  old.status = 'active'
  old.first_activated_at ??= sub.first_activated_at
  old.tx = sub.tx
  equal(after, expected, '支付改变了结果、首次时间或其他账户')
  return after
}
export async function generated(a, window, values = samples.A, before = a.before) {
  const s = await snapshot()
  const [, , record, r] = userRows(s, a.id)
  check(r && record.status === 'completed', '未原子生成结果')
  const [bmi, kcal, days] = values
  const when = Date.parse(r.generated_at)
  check(when >= window.start - 1000 && when <= window.end + 1000, '生成时刻与提交时间不符')
  const expected = structuredClone(before)
  const draft = userRows(expected, a.id)[2]
  draft.status = 'completed'
  draft.tx = record.tx
  expected[3].push({
    tx: r.tx,
    assessment_id: draft.id,
    source_revision: draft.revision,
    algorithm_version: 'health-v1',
    bmi,
    daily_calories: kcal,
    target_date: day(r.generated_at, days),
    generated_at: r.generated_at,
  })
  // New results may precede existing UUIDs in the database snapshot.
  expected[3].sort((a, b) =>
    a.assessment_id === b.assessment_id
      ? a.source_revision - b.source_revision
      : a.assessment_id < b.assessment_id ? -1 : 1,
  )
  equal(s, expected, '结果值、版本或提交副作用不符')
  return s
}
