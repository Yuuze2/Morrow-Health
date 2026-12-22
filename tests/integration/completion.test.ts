import { afterAll, expect, test } from 'vitest'
import { db, fixture, snapshot } from '../support/db'
import { A } from '../support/cases'

afterAll(() => db.end())

async function api(cookie: string, path: string, status: number, data?: object, method = data ? 'POST' : 'GET') {
  const res = await fetch(process.env.APP_ORIGIN + path, {
    method, headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(data), signal: AbortSignal.timeout(12000),
  })
  expect(res.status).toBe(status)
  expect(res.headers.get('cache-control')).toContain('no-store')
  const dto = await res.json()
  if (status >= 400) {
    expect(dto).toStrictEqual({
      code: expect.any(String), message: expect.stringMatching(/\S/),
      ...(status === 422 ? { field: expect.any(String) } : {}),
    })
    expect(dto.message).not.toMatch(/prisma|sql|injected|1539|72\.5|sessionId=/i)
  }
  return dto
}

async function draft(steps = 3) {
  const user = await fixture()
  for (let i = 0; i < steps; i++) {
    await api(user.cookie, '/assessment/steps/' + (i + 1), 200, { ...A[i], expectedRevision: i }, 'PUT')
  }
  return user
}

const submit = (cookie: string, status = 200, expectedRevision = 3) =>
  api(cookie, '/assessment/submit', status, { expectedRevision })
const completed = { status: 'completed', revision: 3 }

test('TC-009A/013A 同版并发提交，状态和唯一结果具有相同事务号；重试不更新', async () => {
  const { cookie, id } = await draft()
  expect(await Promise.all([submit(cookie), submit(cookie)])).toStrictEqual([completed, completed])
  const frozen = await snapshot(id)
  expect(frozen).toMatchObject({
    ...completed, result: { algorithm_version: 'health-v1', source_revision: 3, bmi: 26.63, daily_calories: 1539 },
    subscription: { status: 'inactive', first_activated_at: null },
  })
  expect(frozen.result.assessment_id).toBe(frozen.id)
  const date = new Date(frozen.result.generated_at)
  date.setUTCDate(date.getUTCDate() + 105)
  expect(frozen.result.target_date).toBe(date.toISOString().slice(0, 10))
  const rows = await db.query('SELECT xmin::text AS tx FROM assessment_results WHERE assessment_id=$1', [frozen.id])
  expect(rows.rows).toStrictEqual([{ tx: frozen.row_version }])
  expect(await submit(cookie)).toStrictEqual(completed)
  expect((await submit(cookie, 409, 2)).code).toBe('REVISION_CONFLICT')
  expect((await api(cookie, '/assessment/steps/1', 409, { ...A[0], expectedRevision: 3 }, 'PUT')).code)
    .toBe('ASSESSMENT_FROZEN')
  expect(await snapshot(id)).toEqual(frozen)
})

test('TC-009B/C 缺步、历史脏值和伪造结果均不生成记录', async () => {
  const partial = await draft(2)
  const before = await snapshot(partial.id)
  expect((await submit(partial.cookie, 409, 2)).code).toBe('ASSESSMENT_INCOMPLETE')
  expect(await snapshot(partial.id)).toEqual(before)
  const { cookie, id } = await draft()
  await db.query('UPDATE assessments SET target_weight_100g=750 WHERE user_id=$1', [id])
  const dirty = await snapshot(id)
  expect(await submit(cookie, 422)).toMatchObject({ code: 'INVALID_FIELD', field: 'targetWeightKg' })
  expect(await api(cookie, '/assessment/submit', 422, { expectedRevision: 3, bmi: 1 }))
    .toMatchObject({ code: 'UNKNOWN_FIELD', field: 'bmi' })
  expect(await snapshot(id)).toEqual(dirty)
})

test('TC-013B 结果插入故障回滚冻结，原版本可再次提交', async () => {
  const { cookie, id } = await draft()
  const before = await snapshot(id)
  await db.query(`CREATE FUNCTION fail_result() RETURNS trigger LANGUAGE plpgsql AS
    $$ BEGIN RAISE EXCEPTION 'injected'; END $$;
    CREATE TRIGGER fail_result BEFORE INSERT ON assessment_results FOR EACH ROW EXECUTE FUNCTION fail_result()`)
  try {
    expect((await submit(cookie, 503)).code).toBe('SERVICE_UNAVAILABLE')
    expect(await snapshot(id)).toEqual(before)
  } finally {
    await db.query('DROP TRIGGER fail_result ON assessment_results; DROP FUNCTION fail_result()')
  }
  expect(await submit(cookie)).toStrictEqual(completed)
})

const preview = { access: 'preview', bmi: 26.63, upgradeMessage: '模拟支付后查看建议摄入量和目标日期' }
const result = (cookie: string, status = 200) => api(cookie, '/result', status)

test('TC-015B/016A/B 每次按本人当前权限读取已落库的历史结果', async () => {
  const { id, cookie } = await draft()
  expect((await result(cookie, 409)).code).toBe('ASSESSMENT_NOT_COMPLETED')
  await submit(cookie)
  const row = await snapshot(id)
  // 模拟历史版本的输出不同于今天重新运行 health-v1 的值。
  await db.query(`UPDATE assessment_results SET algorithm_version='historical', daily_calories=1801,
    target_date='2035-10-06', generated_at='2035-01-01T23:59:59Z' WHERE assessment_id=$1`, [row.id])
  const original = await snapshot(id)
  expect(await result(cookie + '; isMember=true')).toStrictEqual(preview)
  expect((await api(cookie, '/result?isMember=true', 422)).field).toBe('isMember')
  expect(await snapshot(id)).toEqual(original)
  await db.query("UPDATE subscriptions SET status='active', first_activated_at=now() WHERE user_id=$1", [id])
  expect(await result(cookie)).toStrictEqual({ access: 'full', bmi: 26.63, dailyCalories: 1801, targetDate: '2035-10-06' })
  await db.query("UPDATE subscriptions SET status='inactive' WHERE user_id=$1", [id])
  expect(await result(cookie)).toStrictEqual(preview)
  expect((await snapshot(id)).result).toEqual(original.result)
  await db.query('DELETE FROM subscriptions WHERE user_id=$1', [id])
  expect((await result(cookie, 503)).code).toBe('SERVICE_UNAVAILABLE')
})

test('TC-017A/B 已开通与未开通用户访问相同地址，页面、预取和错误不含私有数据', async () => {
  const member = await draft()
  const free = await draft()
  await submit(member.cookie)
  await submit(free.cookie)
  await db.query("UPDATE subscriptions SET status='active',first_activated_at=now() WHERE user_id=$1", [member.id])
  const full = await result(member.cookie)
  expect(full).toMatchObject({ access: 'full', dailyCalories: 1539 })
  expect(await result(free.cookie)).toStrictEqual(preview)
  expect((await result('', 401)).code).toBe('SESSION_REQUIRED')
  for (const { cookie } of [member, free]) {
    for (const prefetch of [false, true]) {
      const headers = new Headers({ cookie })
      if (prefetch) {
        headers.set('RSC', '1')
        headers.set('Next-Router-Prefetch', '1')
      }
      const page = await fetch(process.env.APP_ORIGIN + '/', { headers })
      expect(page.status).toBe(200)
      const text = await page.text()
      expect(text).not.toContain(cookie.slice('sessionId='.length))
      expect(text).not.toMatch(/dailyCalories|targetDate|predictionCurve|postgresql:\/\//)
      expect(text).not.toContain(full.targetDate)
    }
  }
})

const pay = (cookie: string, status = 200) => api(cookie, '/pay', status, {})
const paid = { subscription_status: 'active' }

test('TC-019A 并发支付只激活一次，重放不写行，降级再开保留首次时间', async () => {
  const { cookie, id } = await draft()
  expect((await pay(cookie, 409)).code).toBe('ASSESSMENT_NOT_COMPLETED')
  await submit(cookie)
  const before = await snapshot(id)
  expect(await Promise.all([pay(cookie), pay(cookie)])).toStrictEqual([paid, paid])
  const active = await snapshot(id)
  const version = async () => (await db.query('SELECT xmin::text AS tx FROM subscriptions WHERE user_id=$1', [id])).rows
  const tx = await version()
  expect(active.subscription.first_activated_at).toBeTruthy()
  expect(active).toEqual({ ...before, subscription: { ...before.subscription, status: 'active',
    first_activated_at: active.subscription.first_activated_at } })
  expect(await pay(cookie)).toStrictEqual(paid)
  expect(await version()).toEqual(tx)
  await db.query("UPDATE subscriptions SET status='inactive' WHERE user_id=$1", [id])
  expect(await result(cookie)).toStrictEqual(preview)
  expect(await pay(cookie)).toStrictEqual(paid)
  expect(await snapshot(id)).toEqual(active)
  expect(await result(cookie)).toStrictEqual({
    access: 'full', bmi: before.result.bmi, dailyCalories: before.result.daily_calories, targetDate: before.result.target_date,
  })
})

test('TC-019B 事务提交前支付失败，回读仍为摘要，重试仅改变订阅', async () => {
  const { cookie, id } = await draft()
  await submit(cookie)
  const before = await snapshot(id)
  await db.query(`CREATE FUNCTION fail_pay() RETURNS trigger LANGUAGE plpgsql AS
    $$ BEGIN RAISE EXCEPTION 'injected'; END $$;
    CREATE CONSTRAINT TRIGGER fail_pay AFTER UPDATE ON subscriptions
    DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fail_pay()`)
  try {
    expect((await pay(cookie, 503)).code).toBe('SERVICE_UNAVAILABLE')
    expect(await result(cookie)).toStrictEqual(preview)
    expect(await snapshot(id)).toEqual(before)
  } finally {
    await db.query('DROP TRIGGER fail_pay ON subscriptions; DROP FUNCTION fail_pay()')
  }
  expect(await pay(cookie)).toStrictEqual(paid)
  expect((await result(cookie)).access).toBe('full')
  expect((await snapshot(id)).result).toEqual(before.result)
})
