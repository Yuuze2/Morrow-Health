import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  A,
  Blocked,
  check,
  equal,
  state,
  save,
  receipt,
  body,
  completed,
  summary,
  full,
  paid,
  submit,
  progress,
  verifyCookie,
  request,
  raw,
  verify,
  setup,
  snapshot,
  unchanged,
  created,
  changed,
  activated,
  generated,
  writes,
} from './support.mjs'

function expected(c, a) {
  if (c.status >= 400) return c.response
  if (c.response.startsWith('{}')) return {}
  if (c.response.startsWith('进度')) return a.view
  const m = c.response.match(/^保存\((\d+),(\d+|submit)\)$/)
  if (m) return receipt(Number(m[1]), Number(m[2]) || m[2])
  if (c.response === '完成(3)') return completed()
  if (c.response === '摘要(A)') return summary()
  if (c.response === '完整(A)') return full()
  if (c.response === '已开通') return paid
  throw new Error('未识别的响应')
}
export async function single(c) {
  const a = await setup(c.pre)
  const data = c.input.replace('$B', a.b?.id)
  const op = c.op.replace('$B', a.b?.id)
  let r
  try {
    r = await request(op, a.token, data, c.status, expected(c, a))
  } finally {
    if (c.db === '快照不变') {
      await unchanged(a.before)
      equal(await writes(), [], '出现多余写入')
    }
  }
  if (c.status === 201) {
    check(r.headers.getSetCookie().length === 1, '新会话 Cookie 数量不符')
    const token = verifyCookie(r.headers.get('set-cookie'))
    check(token !== a.token, '复用无效凭证')
    await created(a.before, token)
  } else if (c.status === 200 && op.startsWith('PUT ')) {
    const fields = JSON.parse(data)
    delete fields.expectedRevision
    const view = state(
      Math.max(Number(op.at(-1)), Number(c.pre[1])),
      { ...a.view.answers, ...fields },
      a.view.revision + Number(c.db !== '快照不变'),
    )
    await changed(a, view)
    equal(await writes(), c.db === '快照不变' ? [] : ['assessments UPDATE'], '保存写次数')
  } else if (c.status === 200 && op === 'POST /sessions') {
    if (r.headers.has('set-cookie'))
      check(verifyCookie(r.headers.get('set-cookie')) === a.token, '重入错误更换凭证')
    await request(progress, a.token, undefined, 200, a.view)
    await unchanged(a.before)
  } else if (c.db === '快照不变') return
  else if (op === submit) {
    await generated(a, r)
    await request(progress, a.token, undefined, 200, state(3, A, 3, true))
  } else if (op === 'POST /pay') await activated(a, a.before, r)
  else throw new Error('缺少数据库断言')
}
export async function calculation(c) {
  const input = { ...A, ...JSON.parse(c.input) }
  const m = c.db.match(/v3 \/ ([\d.]+) \/ (\d+) \/ UTC\+(\d+)/)
  const a = await setup('A0')
  for (let n = 1; n <= 3; n++) {
    await request(save(n), a.token, body(n, input), 200, receipt(n))
    a.before = await changed(a, state(n, input))
  }
  const r = await raw(submit, a.token, { expectedRevision: 3 })
  if (r.status === 404) throw new Blocked('提交返回 404，无法观察计算及落库')
  verify(r, 200, completed())
  const s = await generated(a, r, m.slice(1).map(Number))
  await request(progress, a.token, undefined, 200, state(3, input, 3, true))
  await unchanged(s)
}
export async function unit(c) {
  const adapter = process.env.HEALTH_TEST_ADAPTER
  if (!adapter) throw new Blocked('算法入口未绑定 HEALTH_TEST_ADAPTER')
  const { evaluate } = await import(pathToFileURL(resolve(adapter)))
  const input = { ...A, ...JSON.parse(c.input) }
  for (const k of Object.keys(input)) {
    if (input[k] === '缺失') delete input[k]
    else if (['Infinity', 'NaN'].includes(input[k])) input[k] = Number(input[k])
  }
  const run = () => evaluate({ ...input }, new Date(c.pre.split('，')[1]))
  if (c.response.startsWith('字段错误')) {
    equal(await run(), { field: c.response.split(' ')[1].split('，')[0] }, '期望字段错误且无结果')
  } else {
    const [bmi, kcal, targetDate] = c.response.split(' / ')
    const answer = { bmi: Number(bmi), dailyCalories: Number(kcal), targetDate }
    equal(await run(), answer, '算法固定样本不符')
    equal(await run(), answer, '相同输入不稳定')
  }
}
export async function noEffect(a, op, data, status, dto) {
  const s = await snapshot()
  try {
    return await request(op, a.token, data, status, dto)
  } finally {
    await unchanged(s)
  }
}
