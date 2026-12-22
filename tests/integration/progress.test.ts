import { setTimeout as delay } from 'node:timers/promises'
import { afterAll, expect, test } from 'vitest'
import { db, fixture, freeze, snapshot } from '../support/db'
import { A, B, body, basic, next, valid, invalid, activity } from '../support/cases'

afterAll(() => db.end())
const url = process.env.APP_ORIGIN + '/assessment'
function request(cookie: string, path = '', method = 'GET', payload?: unknown, headers = {}) {
  return fetch(url + path, {
    method, headers: { cookie, 'Content-Type': 'application/json', ...headers },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  })
}
function put(cookie: string, step: number, data: unknown) {
  return request(cookie, '/steps/' + step, 'PUT', data)
}
async function check(res: Response, status: number) {
  expect(res.status).toBe(status)
  expect(res.headers.get('cache-control')).toContain('no-store')
  expect(res.headers.get('content-type')).toContain('application/json')
  return res.json()
}
async function error(res: Response, status: number, code: string, field?: string) {
  const json = await check(res, status)
  expect(json).toStrictEqual({ code, message: expect.stringMatching(/\S/), ...(field === undefined ? {} : { field }) })
  expect(json.message).not.toMatch(/SELECT |UPDATE |postgres|prisma|sessionId=|stack|injected/i)
}
async function read(cookie: string) {
  return check(await request(cookie), 200)
}
async function prepare(n: number, values: typeof A | typeof B = A) {
  const user = await fixture()
  for (let i = 0; i < n; i++) {
    const res = await put(user.cookie, i + 1, { ...values[i], expectedRevision: i })
    expect(await check(res, 200)).toStrictEqual({ revision: i + 1, nextStep: next[i + 1] })
  }
  return user
}

test('TC-005A 从真实空草稿恢复', async () => {
  const { id, cookie } = await fixture()
  expect(await snapshot(id)).toMatchObject({ status: 'draft', revision: 0, age: null })
  expect(await read(cookie)).toStrictEqual({ answers: {}, status: 'draft', revision: 0, nextStep: 1 })
})

for (const [i, values] of [A, B].entries()) {
  test('TC-002A/005A 每步独立读回 ' + i, async () => {
    const { cookie, id } = await fixture()
    for (let step = 1; step <= 3; step++) {
      const res = await put(cookie, step, { ...values[step - 1], expectedRevision: step - 1 })
      expect(await check(res, 200)).toStrictEqual({ nextStep: next[step], revision: step })
      expect(await read(cookie)).toStrictEqual({ answers: Object.assign({}, ...values.slice(0, step)),
        status: 'draft', nextStep: next[step], revision: step })
      expect(await snapshot(id)).toMatchObject({
        revision: step, status: 'draft', ...values[0], result: null,
        goal: step >= 2 ? values[1].goal : null, height_cm: step >= 2 ? values[1].heightCm : null,
        weight_100g: step >= 2 ? values[1].weightKg * 10 : null,
        target_weight_100g: step >= 2 ? values[1].targetWeightKg * 10 : null,
        exercise_frequency: step >= 3 ? values[2].exerciseFrequency : null,
        subscription: { status: 'inactive', first_activated_at: null },
      })
    }
  })
}

test.each(invalid)('$label 第 $step 步 $field', async ({ step, input, field, code }) => {
  const { cookie, id } = await prepare(step - 1)
  const before = await snapshot(id)
  await error(await put(cookie, step, input), 422, code, field)
  expect(await snapshot(id)).toEqual(before)
  expect(await read(cookie)).toMatchObject({ nextStep: step, revision: step - 1 })
})
test.each(valid)('TC-003A/004A/002A 端点与枚举 %#', async ({ step, input }) => {
  const { cookie } = await prepare(step - 1)
  await check(await put(cookie, step, { ...input, expectedRevision: step - 1 }), 200)
  expect((await read(cookie)).answers).toMatchObject(input)
})

test.each(['', '{', '{"age":NaN}', '{"age":Infinity}'])('TC-003D 坏 JSON %#', async raw => {
  const { cookie, id } = await fixture()
  const before = await snapshot(id)
  await error(await put(cookie, 1, raw), 400, 'INVALID_JSON')
  expect(await snapshot(id)).toEqual(before)
})
test.each(['null', '[]', '1', 'true'])('TC-021B 非对象 %#', async raw => {
  const { cookie } = await fixture()
  await error(await put(cookie, 1, raw), 422, 'INVALID_FIELD', 'body')
})
test.each(['1e309','"1e309"','72.50000000000000001','72500000000000000001e-18'])('TC-003D 原始数字 %#', async token => {
  const { cookie, id } = await prepare(1)
  const before = await snapshot(id)
  const raw = JSON.stringify({ ...body, expectedRevision: 1 }).replace('72.5', token)
  await error(await put(cookie, 2, raw), 422, 'INVALID_FIELD', 'weightKg')
  expect(await snapshot(id)).toEqual(before)
})
test('TC-003D 精确指数与版本下溢', async () => {
  const { cookie } = await fixture()
  await error(await put(cookie, 1, '{"sex":"female","age":34,"expectedRevision":1e-400}'), 422, 'INVALID_FIELD', 'expectedRevision')
  await check(await put(cookie, 1, { ...basic, expectedRevision: 0 }), 200)
  await check(await put(cookie, 2, JSON.stringify({ ...body, expectedRevision: 1 }).replace('72.5','7250e-2')), 200)
  expect((await read(cookie)).answers.weightKg).toBe(72.5)
})

test('TC-005B 数据库提交前失败回滚，原请求可恢复', async () => {
  const { cookie, id } = await prepare(1)
  const before = await snapshot(id)
  await db.query(`CREATE FUNCTION fail_save() RETURNS trigger LANGUAGE plpgsql AS
    $$ BEGIN RAISE EXCEPTION 'injected'; END $$;
    CREATE CONSTRAINT TRIGGER fail_save AFTER UPDATE ON assessments
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fail_save()`)
  const input = { ...body, expectedRevision: 1 }
  try {
    await error(await put(cookie, 2, input), 503, 'SERVICE_UNAVAILABLE')
    expect(await snapshot(id)).toEqual(before)
    expect(await read(cookie)).toStrictEqual({ answers: basic, nextStep: 2, revision: 1, status: 'draft' })
  } finally {
    await db.query('DROP TRIGGER fail_save ON assessments; DROP FUNCTION fail_save()')
  }
  expect(await check(await put(cookie, 2, input), 200)).toEqual({ revision: 2, nextStep: 3 })
  expect(await snapshot(id)).toMatchObject({ revision: 2, weight_100g: 725 })
})

test('TC-007A 跳步和无效路径优先级', async () => {
  for (const n of [0, 1]) {
    const { cookie, id } = await prepare(n)
    const before = await snapshot(id)
    await error(await put(cookie, n + 2, { ...A[n + 1], expectedRevision: n }), 409, 'STEP_OUT_OF_ORDER')
    for (const path of ['/steps/0','/steps/4','/steps/01','/steps/2/other','/other']) {
      await error(await request('', path, 'PUT', '{'), 404, 'NOT_FOUND')
    }
    expect(await snapshot(id)).toEqual(before)
  }
})
test('TC-007B 同值重放返回最新进度且无 UPDATE，后来的修改不被覆盖', async () => {
  const { cookie, id } = await prepare(1)
  const input = { ...body, expectedRevision: 1 }
  await put(cookie, 2, input)
  const before = await snapshot(id)
  for (const version of [1, 2]) {
    expect(await check(await put(cookie, 2, { ...body, expectedRevision: version }), 200)).toEqual({ revision: 2, nextStep: 3 })
    expect(await snapshot(id)).toEqual(before)
  }
  await check(await put(cookie, 3, { ...activity, expectedRevision: 2 }), 200)
  expect(await check(await put(cookie, 2, input), 200)).toEqual({ revision: 3, nextStep: 'submit' })
  await check(await put(cookie, 2, { ...body, weightKg: 73, expectedRevision: 3 }), 200)
  const changed = await snapshot(id)
  await error(await put(cookie, 2, input), 409, 'REVISION_CONFLICT')
  expect(await snapshot(id)).toEqual(changed)
  expect(await read(cookie)).toEqual({ answers: { ...basic, ...body, weightKg: 73, ...activity }, nextStep: 'submit', status: 'draft', revision: 4 })
})

test.each([1, 2, 3])('TC-007C 第 %i 步收到最大安全整数版本时返回冲突，草稿不变', async step => {
  const { id, cookie } = await prepare(step - 1)
  const before = await snapshot(id)
  const res = await put(cookie, step, { ...A[step - 1], expectedRevision: Number.MAX_SAFE_INTEGER })
  await error(res, 409, 'REVISION_CONFLICT')
  expect(await snapshot(id)).toEqual(before)
})

// 持有目标行锁，直至观察到指定数量的真实 UPDATE 已阻塞。
async function blockedWrites(id: string, requests: (() => Promise<Response>)[], completeFirst = false) {
  const lock = await db.connect()
  try {
    await lock.query('BEGIN')
    await lock.query('SELECT id FROM assessments WHERE user_id=$1 FOR UPDATE', [id])
    const pending = Promise.all(requests.map(send => send()))
    const deadline = Date.now() + 3500
    while (true) {
      const waiters = await db.query(`SELECT pid FROM pg_stat_activity
        WHERE datname=current_database() AND wait_event_type='Lock'
        AND query LIKE 'UPDATE %' AND position($1 in query)>0`, [process.env.TEST_SCHEMA])
      if (waiters.rowCount === requests.length) break
      if (Date.now() > deadline) throw new Error('未观察到全部条件更新等待行锁')
      await delay(15)
    }
    if (completeFirst) expect((await lock.query(freeze, [id])).rowCount).toBe(1)
    await lock.query('COMMIT')
    return await pending
  } finally {
    await lock.query('ROLLBACK')
    lock.release()
  }
}
test.each([false, true])('TC-008A 同版并发，同值=%s', async same => {
  const { id, cookie } = await prepare(2)
  const groups = [{ ...body, weightKg: 73 }, { ...body, weightKg: same ? 73 : 74 }]
  const send = (i: number, revision: number) => put(cookie, 2, { ...groups[i], expectedRevision: revision })
  const responses = await blockedWrites(id, [() => send(0, 2), () => send(1, 2)])
  expect(responses.map(r => r.status).sort()).toEqual(same ? [200, 200] : [200, 409])
  const winner = responses.findIndex(r => r.status === 200)
  const loser = 1 - winner
  expect(await check(responses[winner], 200)).toStrictEqual({ revision: 3, nextStep: 3 })
  expect(await read(cookie)).toStrictEqual({ answers: { ...basic, ...groups[winner] }, revision: 3, nextStep: 3, status: 'draft' })
  const persisted = await snapshot(id)
  expect(persisted).toMatchObject({ revision: 3, weight_100g: groups[winner].weightKg * 10, result: null })
  if (same) {
    expect(await check(responses[loser], 200)).toStrictEqual({ revision: 3, nextStep: 3 })
    return
  }
  await error(responses[loser], 409, 'REVISION_CONFLICT')
  await error(await send(loser, 2), 409, 'REVISION_CONFLICT')
  expect(await snapshot(id)).toEqual(persisted)
  await check(await send(loser, 3), 200)
  expect(await snapshot(id)).toMatchObject({ revision: 4, weight_100g: groups[loser].weightKg * 10 })
})
test('TC-008B 冻结先提交，阻塞中的编辑和同值重试均被拒绝', async () => {
  const { id, cookie } = await prepare(3)
  const [res] = await blockedWrites(id, [() => put(cookie, 2, { ...body, weightKg: 73, expectedRevision: 3 })], true)
  await error(res, 409, 'ASSESSMENT_FROZEN')
  const frozen = await snapshot(id)
  expect(frozen).toMatchObject({ revision: 3, status: 'completed', result: { source_revision: 3 } })
  await error(await put(cookie, 1, { ...basic, expectedRevision: 0 }), 409, 'ASSESSMENT_FROZEN')
  expect(await snapshot(id)).toEqual(frozen)
  expect(await read(cookie)).toStrictEqual({ status: 'completed', answers: { ...basic, ...body, ...activity }, nextStep: 'result', revision: 3 })
})
test('TC-008B 编辑先提交，旧版本不能再冻结', async () => {
  const { id, cookie } = await prepare(3)
  const submit = await db.connect()
  try {
    await submit.query('BEGIN ISOLATION LEVEL READ COMMITTED')
    expect((await submit.query('SELECT revision FROM assessments WHERE user_id=$1', [id])).rows).toEqual([{ revision: 3 }])
    await check(await put(cookie, 2, { ...body, weightKg: 73, expectedRevision: 3 }), 200)
    expect((await submit.query(freeze, [id])).rowCount).toBe(0)
  } finally {
    await submit.query('ROLLBACK')
    submit.release()
  }
  expect(await snapshot(id)).toMatchObject({ status: 'draft', revision: 4, weight_100g: 730, result: null })
})
test('TC-001B/014B 会话、查询参数、跨用户和来源检查', async () => {
  const { cookie, id } = await prepare(2)
  const other = await fixture()
  const before = await snapshot(id)
  const otherBefore = await snapshot(other.id)
  for (const bad of ['', 'sessionId=' + 'x'.repeat(43), (await fixture('expired')).cookie, (await fixture('revoked')).cookie]) {
    await error(await request(bad), 401, 'SESSION_REQUIRED')
    await error(await put(bad, 1, '{'), 401, 'SESSION_REQUIRED')
  }
  for (const key of ['userId','sessionId','order','isMember','unknown']) {
    await error(await request(cookie, '?' + key + '=' + other.id), 422, 'UNKNOWN_FIELD', key)
    await error(await request(cookie, '/steps/1?' + key + '=' + other.id, 'PUT', {}), 422, 'UNKNOWN_FIELD', key)
  }
  for (const headers of [{ origin: 'null' }, { origin: 'https://other.invalid' }, { 'sec-fetch-site': 'cross-site' }]) {
    await error(await request(cookie, '/steps/3', 'PUT', { ...activity, expectedRevision: 2 }, headers), 403, 'ORIGIN_REJECTED')
  }
  expect((await read(other.cookie + '; isMember=true')).answers).toEqual({})
  expect(await snapshot(id)).toEqual(before)
  expect(await snapshot(other.id)).toEqual(otherBefore)
})
test('TC-021B 405 和 Allow，错误字段按声明顺序', async () => {
  for (const [path, method, allow] of [['','POST','GET'],['/steps/2','GET','PUT'],['/steps/3','OPTIONS','PUT']]) {
    const res = await request('', path, method)
    await error(res, 405, 'METHOD_NOT_ALLOWED')
    expect(res.headers.get('allow')).toBe(allow)
  }
  const { cookie } = await fixture()
  await error(await put(cookie, 1, { age: -1, sex: null, extra: true }), 422, 'INVALID_FIELD', 'sex')
  await error(await request(cookie, '/steps/1', 'PUT', '{}', { 'content-type': 'text/plain' }), 400, 'INVALID_JSON')
})
test('TC-022B 数据库拒绝不完整组和跳步', async () => {
  const { id } = await fixture()
  await expect(db.query('UPDATE assessments SET age=34 WHERE user_id=$1', [id]))
    .rejects.toMatchObject({ code: '23514', constraint: 'step_groups' })
  await expect(db.query("UPDATE assessments SET exercise_frequency='daily', revision=1 WHERE user_id=$1", [id]))
    .rejects.toMatchObject({ code: '23514', constraint: 'step_prefix' })
})

test('TC-004A/005A 拒绝部分回改后，能整组替换且保留首尾两步', async () => {
  const { id, cookie } = await prepare(3)
  const before = await snapshot(id)
  await error(await put(cookie, 2, { goal: 'maintain', weightKg: 81, expectedRevision: 3 }), 422, 'INVALID_FIELD', 'heightCm')
  await error(await put(cookie, 2, { ...body, targetWeightKg: 42, expectedRevision: 3 }), 422, 'INVALID_FIELD', 'targetWeightKg')
  expect(await snapshot(id)).toEqual(before)
  expect(await check(await put(cookie, 2, { ...B[1], expectedRevision: 3 }), 200)).toEqual({ revision: 4, nextStep: 'submit' })
  expect(await read(cookie)).toStrictEqual({
    status: 'draft', nextStep: 'submit', revision: 4, answers: { ...basic, ...B[1], ...activity },
  })
})

test.each([
  { label: '空正文', payload: undefined },
  { label: '空 JSON 对象', payload: '{}' },
])('TC-001C/017A 已完成的非会员重入会话只收到空对象（$label）', async ({ payload }) => {
  const { id, cookie } = await prepare(3)
  await db.query(freeze, [id])
  const before = await snapshot(id)
  expect(before).toMatchObject({ status: 'completed', subscription: { status: 'inactive' }, result: { source_revision: 3 } })
  const res = await fetch(process.env.APP_ORIGIN + '/sessions', {
    method: 'POST', headers: { cookie, 'Content-Type': 'application/json' }, body: payload,
    signal: AbortSignal.timeout(12000),
  })
  expect(await check(res, 200)).toStrictEqual({})
  expect(await snapshot(id)).toEqual(before)
})

test('TC-014B/017A 已完成用户恢复时不能夹带归属参数或读取其他人的值', async () => {
  const { cookie, id } = await prepare(3)
  const other = await prepare(2, B)
  await db.query(freeze, [id])
  const before = await snapshot(id)
  const theirs = await snapshot(other.id)
  await error(await request(cookie, '?userId=' + other.id), 422, 'UNKNOWN_FIELD', 'userId')
  await error(await put(cookie, 1, { ...basic, expectedRevision: 3, userId: other.id }), 422, 'UNKNOWN_FIELD', 'userId')
  await error(await request(cookie, '/' + other.id), 404, 'NOT_FOUND')
  expect(await read(cookie + '; isMember=true')).toStrictEqual({
    answers: { ...basic, ...body, ...activity }, nextStep: 'result', revision: 3, status: 'completed',
  })
  expect(await snapshot(id)).toEqual(before)
  expect(await snapshot(other.id)).toEqual(theirs)
})
test('TC-021B 记录缺失不隐式新建，返回 503', async () => {
  const { id, cookie } = await fixture()
  await db.query('DELETE FROM assessments WHERE user_id=$1', [id])
  await error(await request(cookie), 503, 'SERVICE_UNAVAILABLE')
  await error(await put(cookie, 1, { ...basic, expectedRevision: 0 }), 503, 'SERVICE_UNAVAILABLE')
  expect((await db.query('SELECT id FROM assessments WHERE user_id=$1', [id])).rowCount).toBe(0)
})
test('TC-021B 完成状态缺少对应版本的结果时不能引导到结果页', async () => {
  const { id, cookie } = await prepare(3)
  await db.query("UPDATE assessments SET status='completed' WHERE user_id=$1", [id])
  await error(await request(cookie), 503, 'SERVICE_UNAVAILABLE')
})
