import { test, before, after } from 'node:test'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { connect, reset, db, Mismatch, Blocked, check } from './support.mjs'
import { single, calculation, unit } from './cases.mjs'

const plan = await readFile(new URL('../../docs/independent-matrix.md', import.meta.url), 'utf8')
const cases = plan
  .split('\n')
  .filter((x) => /^\| [A-Z]\d{3} /.test(x))
  .map((line) => {
    const cells = line
      .slice(2, -2)
      .split(' | ')
      .map((s) => s.replace(/^\x60|\x60$/g, ''))
    check(cells.length === 10 && cells.every(Boolean), '矩阵缺列')
    const [id, req, method, pre, input, op, status, response, expected, why] = cells
    return {
      id,
      group: id[0],
      req,
      method,
      pre,
      input,
      op,
      http: status,
      status: Number(status),
      response,
      db: expected,
      why,
    }
  })
const counts = { H: 120, V: 178, S: 52, K: 13, U: 38, C: 7, F: 13, E: 11, D: 17, B: 7, Q: 11 }
const ids = new Set(cases.map((c) => c.id))
for (const [g, n] of Object.entries(counts))
  for (let i = 1; i <= n; i++) {
    check(ids.has(g + String(i).padStart(3, '0')), '测试矩阵缺少编号')
  }
check(
  ids.size === 467 && cases.length === 467 && new Set(cases.flatMap((c) => c.req.split(' '))).size === 33,
  '矩阵重复或缺少需求',
)
const runners = { H: single, V: single, S: single, K: calculation, U: unit }
const filter = process.env.CASE_IDS?.split(',')
  .map((x) => x.trim())
  .filter(Boolean)
const selected = cases.filter(
  (c) => c.group !== 'Q' && (!filter || filter.some((f) => c.id === f || c.group === f)),
)
check(
  selected.length > 0 && (!filter || filter.every((f) => selected.some((c) => [c.id, c.group].includes(f)))),
  '未识别的用例编号',
)
const results = []
const path = 'test-results/independent' + (filter ? '-partial' : '') + '.json'
before(async () => {
  await mkdir('test-results', { recursive: true })
  await writeFile(path, JSON.stringify({ status: 'running' }))
  await connect()
})
after(async () => {
  await db.end()
  const counts = Object.fromEntries(
    ['通过', '失败', '阻塞', '环境错误'].map((s) => [s, results.filter((x) => x.outcome === s).length]),
  )
  console.log(JSON.stringify(counts))
  const complete = selected.length === results.length
  await writeFile(path, JSON.stringify({ complete, filter: filter ?? null, counts, results }, null, 2) + '\n')
  check(complete, '有用例未执行')
  if (!filter) {
    const template = await readFile(new URL('./report.html', import.meta.url), 'utf8')
    const index = new Map(results.map((r) => [r.id, r]))
    const rows = cases.map((c) => ({ ...c, ...(index.get(c.id) ?? { outcome: '待核验' }) }))
    const data = JSON.stringify(rows).replaceAll('<', '\\u003c')
    await writeFile(
      'test-results/independent.html',
      template.replace('/*CASES*/[]', () => data),
    )
  }
  process.send?.({ finished: results.length, ok: counts.通过 === results.length })
})
for (const c of selected)
  test(c.id, { timeout: 45000 }, async () => {
    const record = { id: c.id, req: c.req, outcome: '通过' }
    try {
      if (c.group !== 'U') await reset()
      const handler =
        runners[c.group] ??
        (
          await import(
            './' +
              { C: 'concurrent', E: 'journey', F: 'faults', D: 'database', B: 'browser' }[c.group] +
              '.mjs'
          )
        ).run
      await handler(c)
    } catch (e) {
      const known = e instanceof Blocked || e instanceof Mismatch
      record.outcome = e instanceof Blocked ? '阻塞' : e instanceof Mismatch ? '失败' : '环境错误'
      const loc = e.stack?.match(/\/independent\/([\w.-]+:\d+):\d+/)?.[1]
      record.reason = known
        ? e.message
        : [e.name, /^[A-Z_0-9]{4,30}$/.test(e.code) ? e.code : '', loc].filter(Boolean).join(' ')
      throw new Error(c.id + ' ' + record.outcome + ' ' + record.reason)
    } finally {
      results.push(record)
    }
  })
