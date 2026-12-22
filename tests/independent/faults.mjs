import {
  A,
  Blocked,
  setup,
  query,
  raw,
  verify,
  verifyCookie,
  state,
  created,
  unchanged,
  request,
  session,
  progress,
  receipt,
  save,
  body,
  submit,
  completed,
  result,
  pay,
  paid,
  changed,
  activated,
  generated,
  snapshot,
} from './support.mjs'

async function failure(token, op, data, code, expected) {
  const r = await raw(op, token, data)
  if (r.status === 404) throw new Blocked(op + ' 返回 404，故障场景未触达')
  verify(r, code, expected)
}
export async function run(c) {
  const a = await setup(c.pre)
  const n = Number(c.id.slice(1))
  const submitData = { expectedRevision: 3 }
  if (n <= 4) {
    const [table, event, op, data, status, answer] = [
      ['subscriptions', 'INSERT', session, {}, 201, {}],
      ['assessments', 'UPDATE', save(2), body(2), 200, receipt(2)],
      ['assessment_results', 'INSERT', submit, submitData, 200, completed()],
      ['subscriptions', 'UPDATE', pay, {}, 200, paid],
    ][n - 1]
    await query(
      'CREATE CONSTRAINT TRIGGER deny_commit AFTER ' +
        event +
        ' ON ' +
        table +
        ' DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION abort_write()',
    )
    try {
      await failure(a.token, op, data, 503, 'SERVICE_UNAVAILABLE')
    } finally {
      await query('DROP TRIGGER deny_commit ON ' + table)
      await unchanged(a.before)
    }
    const r = await request(op, a.token, data, status, answer)
    if (n === 1) return created(a.before, verifyCookie(r.headers.get('set-cookie')))
    if (n === 2) return changed(a, state(2, A))
    if (n === 3) return generated(a, r)
    return activated(a, a.before, r)
  }
  if (n === 5 || n === 6) {
    await query('UPDATE assessments SET target_weight_100g=$1 WHERE user_id=$2', [n === 5 ? 750 : 420, a.id])
    const s = await snapshot()
    try {
      await failure(a.token, submit, submitData, 422, 'INVALID_FIELD targetWeightKg')
    } finally {
      await unchanged(s)
    }
    return
  }
  const table = n === 13 ? 'sessions' : n <= 8 || n === 12 ? 'subscriptions' : 'assessment_results'
  const op = [8, 10].includes(n) ? pay : n === 11 ? submit : n === 13 ? progress : result
  if (n < 12) await query('DELETE FROM ' + table)
  const before = await snapshot()
  if (n >= 12) await query('ALTER TABLE ' + table + ' RENAME TO unavailable')
  try {
    await failure(
      a.token,
      op,
      op === submit ? submitData : op === pay ? {} : undefined,
      503,
      'SERVICE_UNAVAILABLE',
    )
  } finally {
    if (n >= 12) await query('ALTER TABLE unavailable RENAME TO ' + table)
    await unchanged(before)
  }
}
