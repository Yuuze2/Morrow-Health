import { setTimeout as sleep } from 'node:timers/promises'
import {
  A,
  Blocked,
  check,
  equal,
  setup,
  query,
  newUser,
  state,
  snapshot,
  assertDraft,
  userRows,
  request,
  raw,
  verify,
  progress,
  save,
  body,
  submit,
  completed,
  pay,
  paid,
  receipt,
  changed,
  activated,
  generated,
  writes,
  unchanged,
} from './support.mjs'
import { noEffect } from './cases.mjs'

// Queue each independent connection behind our row lock. A request that
// finishes early cannot demonstrate contention, even when the DTO is correct.
async function race(a, table, operations) {
  const pending = []
  await query('BEGIN')
  try {
    await query('SELECT 1 FROM ' + table + ' WHERE user_id=$1 FOR UPDATE', [a.id])
    for (const [op, input] of operations) {
      let early
      const job = raw(op, a.token, input).then((r) => {
        early = r
        return r
      })
      pending.push(job)
      job.catch(() => {
        early = { status: '网络异常' }
      })
      const limit = Date.now() + 6000
      while (true) {
        if (early) throw new Blocked(op + ' 未进入竞争，提前返回 ' + early.status)
        // Refresh the statistics view after a new pool connection appears.
        await query('SELECT pg_stat_clear_snapshot()')
        const [row] = await query(
          'SELECT count(DISTINCT pid)::int AS waiting FROM pg_locks WHERE NOT granted AND pid<>pg_backend_pid() AND pid IN (SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND usename=current_user)',
        )
        if (row.waiting >= pending.length) break
        if (Date.now() > limit) throw new Blocked('未观察到两个独立等待者')
        await sleep(12)
      }
    }
  } finally {
    await query('ROLLBACK')
    await Promise.allSettled(pending)
  }
  return Promise.all(pending)
}
export async function run(c) {
  const a = await setup(c.pre)
  if (c.id === 'C007') {
    const [x, y] = await Promise.all([newUser(), newUser()])
    check(x.id !== y.id && x.token !== y.token, '独立建号复用凭证或用户')
    const s = await snapshot()
    equal(
      s.map((r) => r.length),
      [2, 2, 2, 0, 2],
      '建号关系数',
    )
    for (const u of [x, y]) {
      const rows = userRows(s, u.id)
      assertDraft(rows[2], state(0))
      check(rows[4].status === 'inactive' && !rows[4].first_activated_at, '意外开通')
      await request(progress, u.token, undefined, 200, state(0))
    }
    return unchanged(s)
  }
  const d = { ...A, weightKg: 73 }
  if (['C001', 'C002'].includes(c.id)) {
    const same = c.id === 'C002'
    const inputs = same
      ? [d, d]
      : [
          { ...d, targetWeightKg: 64 },
          { ...A, weightKg: 74, targetWeightKg: 63 },
        ]
    const responses = await race(
      a,
      'assessments',
      inputs.map((x) => [save(2), body(2, x, 2)]),
    )
    const win = responses.findIndex((r) => r.status === 200)
    check(win !== -1, '无成功写入')
    verify(responses[win], 200, receipt(3, 3))
    verify(responses[1 - win], same ? 200 : 409, same ? receipt(3, 3) : 'REVISION_CONFLICT')
    const before = await changed(a, state(2, inputs[win], 3))
    equal(await writes(), ['assessments UPDATE'], '竞争写入次数')
    if (!same) {
      const other = inputs[1 - win]
      await noEffect(a, save(2), body(2, other, 2), 409, 'REVISION_CONFLICT')
      await request(save(2), a.token, body(2, other, 3), 200, receipt(4, 3))
      await changed(a, state(2, other, 4), before)
    }
    return
  }
  const submitOp = [submit, { expectedRevision: 3 }]
  const editOp = [save(2), body(2, d, 3)]
  if (c.id === 'C003' || c.id === 'C004') {
    const submitFirst = c.id === 'C003'
    const [first, second] = await race(
      a,
      'assessments',
      submitFirst ? [submitOp, editOp] : [editOp, submitOp],
    )
    if (submitFirst) {
      verify(first, 200, completed())
      verify(second, 409, 'ASSESSMENT_FROZEN')
      await generated(a, first)
    } else {
      verify(first, 200, receipt(4, 'submit'))
      verify(second, 409, 'REVISION_CONFLICT')
      const s = await changed(a, state(3, d, 4))
      const r = await request(submit, a.token, { expectedRevision: 4 }, 200, completed(4))
      await generated(a, r, [26.81, 1545, 112], s)
    }
    return
  }
  const paying = c.id === 'C006'
  const op = paying ? [pay, {}] : submitOp
  const dto = paying ? paid : completed()
  const [one, two] = await race(a, paying ? 'subscriptions' : 'assessments', [op, op])
  for (const r of [one, two]) verify(r, 200, dto)
  const window = { start: Math.min(one.start, two.start), end: Math.max(one.end, two.end) }
  if (paying) await activated(a, a.before, window)
  else await generated(a, window)
  await noEffect(a, op[0], op[1], 200, dto)
  equal(
    await writes(),
    paying ? ['subscriptions UPDATE'] : ['assessment_results INSERT', 'assessments UPDATE'],
    '并发重放写次数',
  )
}
