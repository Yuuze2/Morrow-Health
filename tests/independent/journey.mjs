import { once } from 'node:events'
import {
  A,
  B,
  base,
  Blocked,
  check,
  equal,
  setup,
  snapshot,
  query,
  state,
  changed,
  raw,
  verify,
  activated,
  generated,
  summary,
  full,
  receipt,
  completed,
  paid,
  progress,
  save,
  submit,
  result,
  pay,
  body,
  request,
  unchanged,
  userRows,
  writes,
} from './support.mjs'
import { noEffect } from './cases.mjs'

async function readResult(a, dto, headers) {
  const r = await raw(result, a.token, undefined, headers)
  if (r.status === 404) throw new Blocked(result + ' 返回 404，后续结果无法核对')
  verify(r, 200, dto)
}
async function transition(a, op, data, dto) {
  const r = await raw(op, a.token, data)
  if (r.status === 404) throw new Blocked(op + ' 返回 404，未进入后续流程')
  verify(r, 200, dto)
  return r
}
async function restart() {
  const reply = once(process, 'message', { signal: AbortSignal.timeout(30000) })
  process.send('restart')
  const [msg] = await reply
  check(msg === 'ready', '重启未完成')
}
export async function run(c) {
  const a = await setup(c.pre)
  const version = { expectedRevision: 3 }
  const readProgress = (x, view) => request(progress, x.token, undefined, 200, view)
  switch (c.id) {
    case 'E001': {
      await readProgress(a, state(2))
      await request(save(3), a.token, body(3), 200, receipt(3))
      const draft = await changed(a, state(3))
      const r = await transition(a, submit, version, completed())
      const s = await generated(a, r, undefined, draft)
      const dto = full('A', userRows(s, a.id)[3].generated_at)
      await readResult(a, summary())
      await unchanged(s)
      const payment = await transition(a, pay, {}, paid)
      const active = await activated(a, s, payment)
      await readResult(a, dto)
      await request(pay, a.token, {}, 200, paid)
      await readResult(a, dto)
      await unchanged(active)
      equal((await writes()).filter((x) => x === 'subscriptions UPDATE').length, 1, '重复激活')
      return
    }
    case 'E002':
    case 'E011': {
      if (c.id === 'E011') await restart()
      else {
        await readResult(a, full())
        await readResult(a.b, summary('B'), { Cookie: 'isMember=true' })
      }
      await readProgress(a, state(3, A, 3, true))
      await readProgress(a.b, state(3, B, 3, true))
      await unchanged(a.before)
      await readResult(a, full())
      if (c.id === 'E011') await readResult(a.b, summary('B'))
      return unchanged(a.before)
    }
    case 'E003': {
      await readResult(a, full())
      await query("UPDATE subscriptions SET status='inactive' WHERE user_id=$1", [a.id])
      const s = await snapshot()
      await readResult(a, summary())
      await unchanged(s)
      await transition(a, pay, {}, paid)
      await readResult(a, full())
      return unchanged(await activated(a, s))
    }
    case 'E004': {
      const dropped = await raw(save(2), a.token, body(2))
      const s = await changed(a, state(2))
      await noEffect(a, save(2), body(2), 200, receipt(2))
      verify(dropped, 200, receipt(2))
      equal(await writes(), ['assessments UPDATE'], '丢回执重复写库')
      return unchanged(s)
    }
    case 'E005': {
      const d = { ...A, weightKg: 73 }
      await request(save(2), a.token, body(2, d, 2), 200, receipt(3, 3))
      const s = await changed(a, state(2, d, 3))
      await noEffect(a, save(2), body(2), 409, 'REVISION_CONFLICT')
      await readProgress(a, state(2, d, 3))
      return unchanged(s)
    }
    case 'E006': {
      const lost = await raw(submit, a.token, version)
      if (lost.status === 404) throw new Blocked(submit + ' 返回 404，无法复验提交')
      await readProgress(a, state(3, A, 3, true))
      const s = await generated(a, lost)
      await request(submit, a.token, version, 200, completed())
      await readResult(a, summary())
      verify(lost, 200, completed())
      return unchanged(s)
    }
    case 'E007':
    case 'E008': {
      if (c.id === 'E008') await transition(a, submit, version, completed())
      const r = await raw(pay, a.token, {})
      if (r.status === 404) throw new Blocked(pay + ' 返回 404，无法复验激活')
      await readResult(a, full())
      const s = await activated(a, a.before, r)
      if (c.id === 'E007') await request(pay, a.token, {}, 200, paid)
      await readResult(a, full())
      verify(r, 200, paid)
      equal(await writes(), ['subscriptions UPDATE'], '非预期开通副作用')
      return unchanged(s)
    }
    case 'E009': {
      for (const headers of [{}, { RSC: '1', 'Next-Router-Prefetch': '1' }]) {
        const r = await fetch(base + '/', { headers: { ...headers, Cookie: 'sessionId=' + a.token } })
        const text = await r.text()
        check(r.status === 200 && text.length > 0, '页面或预取不可读')
        check(
          !text.includes(a.token) && !/dailyCalories|targetDate|1539|2027-04-06|postgresql:\/\//i.test(text),
          '首屏或预取含付费值或凭证',
        )
      }
      await readResult(a, summary())
      return unchanged(a.before)
    }
    case 'E010':
      await noEffect(a, save(2), body(2, { ...A, targetWeightKg: 75 }), 422, 'INVALID_FIELD targetWeightKg')
      await request(save(2), a.token, body(2), 200, receipt(2))
      return changed(a, state(2))
    default:
      throw new Error('未绑定端到端用例')
  }
}
