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
