import { afterAll, beforeAll, expect, test } from 'vitest'
import {
  activated, B, completed, db, generated, paid, pay, prepare, request, samples, snapshot, submit, userRows,
} from '../independent/support.mjs'

// 使用独立测试的原始观察器。集成套件共用临时 schema，不能清空已有测试的数据。
beforeAll(async () => {
  await db.connect()
  await db.query("SELECT set_config('search_path', $1, false)", [process.env.TEST_SCHEMA])
  await db.query("SET TIME ZONE 'UTC'")
})
afterAll(() => db.end())

async function account(state: '免费' | 'B免费' | 'A3' | 'B3') {
  const user = await prepare(state, state.startsWith('B') ? B : undefined)
  if (!('id' in user)) throw new Error('未创建测试账户')
  return user
}

test('X13 正常支付通过，真实跨账户开通及仅改变另一行 xmin 均应被识别', async () => {
  const a = await account('免费')
  const b = await account('B免费')
  const before = await snapshot()
  const position = (id: string) => before[4].findIndex((s: { user_id: string }) => s.user_id === id)
  const [target, other] = position(a.id) > position(b.id) ? [a, b] : [b, a]
  const response = await request(pay, target.token, {}, 200, paid)
  const valid = await activated(target, before, response)
  expect(valid[4][position(target.id)].user_id).toBe(target.id)
  expect(userRows(valid, other.id)).toStrictEqual(userRows(before, other.id))

  for (const change of ["status='active', first_activated_at=clock_timestamp()", 'status=status']) {
    await db.query('BEGIN')
    try {
      const write = await db.query('UPDATE subscriptions SET ' + change + ' WHERE user_id=$1', [other.id])
      expect(write.rowCount).toBe(1)
      const bad = userRows(await snapshot(), other.id)[4]
      const good = userRows(valid, other.id)[4]
      expect(bad.tx).not.toBe(good.tx)
      if (change === 'status=status') expect(bad).toStrictEqual({ ...good, tx: bad.tx })
      else expect(bad.status).toBe('active')
      await expect(activated(target, before, response)).rejects.toThrow('支付改变了结果、首次时间或其他账户')
    } finally {
      await db.query('ROLLBACK')
    }
    expect(await activated(target, before, response)).toStrictEqual(valid)
  }
})

test('X13 两人按测评主键逆序提交时，结果断言仍逐字段核对', async () => {
  const a = await account('A3')
  const b = await account('B3')
  const start = await snapshot()
  const ids = [a, b].map(u => userRows(start, u.id)[2].id)
  for (const user of ids[0] < ids[1] ? [b, a] : [a, b]) {
    const before = await snapshot()
    const response = await request(submit, user.token, { expectedRevision: 3 }, 200, completed())
    await generated(user, response, user === a ? samples.A : samples.B, before)
  }
})
