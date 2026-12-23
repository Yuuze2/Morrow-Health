import { test, before, beforeEach, after } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { evaluate } from '../support/health-adapter.mjs'
import {
  A, B, db, connect, reset, query, setup, prepare, body, save, submit, pay, progress,
  result, completed, paid, receipt, raw, verify, request, snapshot, unchanged, userRows,
  summary, full, writes, activated, generated, changed, state, session,
} from '../independent/support.mjs'

const v3 = { expectedRevision: 3 }
before(async () => {
  await connect()
  await query('GRANT INSERT ON writes TO assessment_runtime')
  const [server] = await query('SELECT version(),current_user, current_schema()')
  console.log(server)
})
beforeEach(reset)
after(() => db.end())

test('X01 全部身高与体重刻度，按 PostgreSQL numeric 独立计算三项输出', async () => {
  let count = 0
  const instant = new Date('2028-02-28T23:59:59.999Z')
  // 按需求原式运算。每个 (cm, 0.1kg) 组合取一组确定的年龄、性别、频率和目标。
  for (let cm = 90; cm <= 243; cm += 7) {
    const rows = await query(`
      WITH inputs AS (
        SELECT h, i/10.0 AS w, 18+(i+h)%82 AS age, (h+i)%2=1 AS male, (i/2+h)%4+1 AS f,
               greatest(25,ceil(18.5*(h/100.0)^2*10)/10) AS floor_kg
        FROM generate_series($1::int,$2::int) h, generate_series(250,3000) i
      ), cases AS (
        SELECT *, CASE WHEN w>floor_kg AND mod(w*10,3)<>0 THEN floor_kg ELSE w END AS t
        FROM inputs
      )
      SELECT h, w::float8, t::float8, age,male,f,
        round(w/((h/100.0)*(h/100.0)),2)::float8 AS bmi,
        round((10*w+6.25*h-5*age+CASE WHEN male THEN 5 ELSE -161 END)
          *(ARRAY[1.2,1.3,1.5,1.7])[f]*(CASE WHEN w=t THEN 1 ELSE 0.9 END))::int AS kcal,
        (date '2028-02-28' + ceil((w-t)*14)::int)::text AS target
      FROM cases`, [cm, cm + 6])
    for (const r of rows) {
      const answers = {
        heightCm: r.h, age: r.age, sex: r.male ? 'male' : 'female',
        weightKg: r.w, targetWeightKg: r.t, goal: r.t === r.w ? 'maintain' : 'lose',
        exerciseFrequency: ['never', 'monthly', 'weekly', 'daily'][r.f - 1],
      }
      assert.deepEqual(evaluate(answers, instant),
        { bmi: r.bmi, dailyCalories: r.kcal, targetDate: r.target }, JSON.stringify(answers))
      count++
    }
  }
  assert.equal(count, 154 * 2751)
  console.log('X01', count, '组')
})

test('X02 逐厘米核对目标 BMI 临界值两侧', async () => {
  const rows = await query(`SELECT h, i/10.0 AS target, i/10.0 >= 18.5*(h/100.0)*(h/100.0) AS ok
    FROM generate_series(90,243) h,
      LATERAL (SELECT greatest(250,ceil(18.5*(h/100.0)*(h/100.0)*10))::int AS edge) x,
      LATERAL generate_series(edge-1,edge) i`)
  assert.equal(rows.length, 308)
  for (const { h, target, ok } of rows) {
    const actual = evaluate({ ...A, heightCm: h, weightKg: 300, targetWeightKg: Number(target) }, new Date(0))
    if (ok && Number(target) >= 25) assert.ok(actual.dailyCalories > 0)
    else assert.deepEqual(actual, { field: 'targetWeightKg' })
  }
})

test('X03 HTTP 输入原文，精度、指数、极端值和非数，拒绝后仍能保存合法等值', async () => {
  const a = await setup('A1')
  const input = s => JSON.stringify(body(2)).replace('72.5', s)
  for (const literal of ['1e-9999', '-1e9999', '1e9999', '24.9999999999999999999',
    '300.00000000000000001', '72.5' + '0'.repeat(250) + '1', 'null', '"72.5"', '-0']) {
    await request(save(2), a.token, input(literal), 422, 'INVALID_FIELD weightKg')
  }
  for (const literal of ['NaN', '-Infinity', '1e', '072.5']) {
    await request(save(2), a.token, input(literal), 400, 'INVALID_JSON')
  }
  await unchanged(a.before)
  for (const literal of ['7250e-2', '0.07250e3', '72.50']) {
    await request(save(2), a.token, input(literal), 200, receipt(2))
  }
  await changed(a, state(2))
  assert.deepEqual(await writes(), ['assessments UPDATE'])
})

// 等待者必须直接或间接被本连接阻塞，排除同库其他锁。释放前允许额外读以检查事务可见性。
async function contend(a, table, ops, inspect) {
  const jobs = []
  await query('BEGIN')
  try {
    await query('SELECT 1 FROM ' + table + ' WHERE user_id=$1 FOR UPDATE', [a.id])
    for (const [op, data] of ops) {
      const job = raw(op, a.token, data)
      jobs.push(job)
      const deadline = Date.now() + 3500
      for (;;) {
        await query('SELECT pg_stat_clear_snapshot()')
        const [{ waiting }] = await query(`WITH RECURSIVE blocked(pid) AS (
          SELECT pg_backend_pid() UNION
          SELECT a.pid FROM pg_stat_activity a JOIN blocked b ON b.pid=ANY(pg_blocking_pids(a.pid))
          WHERE a.datname=current_database() AND a.usename='assessment_runtime'
        ) SELECT count(*)::int - 1 AS waiting FROM blocked`)
        if (waiting >= jobs.length) break
        assert.ok(Date.now() < deadline, '未观测到预期锁等待')
        await delay(10)
      }
    }
    await inspect?.()
  } finally {
    await query('ROLLBACK')
    await Promise.allSettled(jobs)
  }
  return Promise.all(jobs)
}

test('X04 同一测评三方竞争，提交、编辑、再提交', async () => {
  const a = await setup('A3')
  const [first, edit, replay] = await contend(a, 'assessments', [
    [submit, v3], [save(2), body(2, { ...A, weightKg: 73 }, 3)], [submit, v3],
  ], async () => {
    await request(pay, a.token, {}, 409, 'ASSESSMENT_NOT_COMPLETED')
    await request(result, a.token, undefined, 409, 'ASSESSMENT_NOT_COMPLETED')
  })
  verify(first, 200, completed())
  verify(edit, 409, 'ASSESSMENT_FROZEN')
  verify(replay, 200, completed())
  const s = await generated(a, first)
  assert.equal(s[2][0].tx, s[3][0].tx)
  assert.deepEqual(await writes(), ['assessment_results INSERT', 'assessments UPDATE'])
})

test('X05 同一测评三方竞争，先编辑再两次旧版提交', async () => {
  const a = await setup('A3')
  const d = { ...A, weightKg: 73 }
  const [edit, ...stale] = await contend(a, 'assessments', [
    [save(2), body(2, d, 3)], [submit, v3], [submit, v3],
  ])
  verify(edit, 200, receipt(4, 'submit'))
  for (const r of stale) verify(r, 409, 'REVISION_CONFLICT')
  const draft = await changed(a, state(3, d, 4))
  const r = await request(submit, a.token, { expectedRevision: 4 }, 200, completed(4))
  const s = await generated(a, r, [26.81, 1545, 112], draft)
  assert.equal(s[2][0].tx, s[3][0].tx)
  assert.deepEqual(await writes(), ['assessment_results INSERT', 'assessments UPDATE', 'assessments UPDATE'])
})

// 订阅状态变化可能令按行文本排序的快照重排。按稳定主键比较，保留所有字段及 xmin。
async function checkActivation(user, before, window) {
  const actual = await snapshot()
  const expected = structuredClone(before)
  const old = userRows(expected, user.id)[4]
  const sub = userRows(actual, user.id)[4]
  assert.equal(old.status, 'inactive')
  assert.notEqual(old.tx, sub.tx)
  const time = Date.parse(sub.first_activated_at)
  assert.ok(time >= window.start - 1000 && time <= window.end + 1000)
  Object.assign(old, {status: 'active', tx: sub.tx, first_activated_at: old.first_activated_at ?? sub.first_activated_at})
  const ordered = s => [...s.slice(0,4), s[4].toSorted((x,y) => x.user_id.localeCompare(y.user_id))]
  assert.deepEqual(ordered(actual), ordered(expected))
  return actual
}

test('X06 两套真实提交并存，四路支付、重放、降级与跨 Session 读写', async () => {
  const a = await prepare('A3')
  const b = await prepare('B3', B)
  for (const u of [a, b]) await request(submit, u.token, v3, 200, completed())
  const before = await snapshot()
  const saved = u => userRows(before, u.id)[3]
  assert.equal(before[3].length, 2)
  for (const [u, name] of [[a, 'A'], [b, 'B']]) {
    await request(result, u.token, undefined, 200, summary(name))
    await request(session, u.token, {}, 200, {})
  }
  await query('DELETE FROM writes')
  const responses = await contend(a, 'subscriptions', Array(4).fill([pay, {}]), async () => {
    await request(result, a.token, undefined, 200, summary())
    await request(result, b.token, undefined, 200, summary('B'))
  })
  for (const r of responses) verify(r, 200, paid)
  const active = await checkActivation(a, before, {start: responses[0].start, end: Math.max(...responses.map(r => r.end))})
  await Promise.all(Array.from({length: 12}, () => request(pay, a.token, {}, 200, paid)))
  await request(result, a.token, undefined, 200, full('A', saved(a).generated_at))
  await request(result, b.token, undefined, 200, summary('B'), {Cookie:'isMember=true'})
  await request(pay, b.token, { userId: a.id }, 422, 'UNKNOWN_FIELD userId')
  await request(progress + '?userId=' + b.id, a.token, undefined, 422, 'UNKNOWN_FIELD userId')
  await unchanged(active)
  assert.deepEqual(await writes(), ['subscriptions UPDATE'])
  await query("UPDATE subscriptions SET status='inactive' WHERE user_id=$1", [a.id])
  await request(result, a.token, undefined, 200, summary())
  const downgraded = await snapshot()
  const charge = await request(pay, b.token, {}, 200, paid)
  await checkActivation(b, downgraded, charge)
  await request(result, b.token, undefined, 200, full('B', saved(b).generated_at))
  await request(result, a.token, undefined, 200, summary())
})

// PostgreSQL 序列不随事务回滚。只让首个到达 COMMIT 的写请求失败。
for (const paying of [false, true]) {
  test(paying ? 'X08 首次支付回滚，排队支付接手' : 'X07 首次提交回滚，排队提交接手', async () => {
    const a = await setup(paying ? '免费' : 'A3')
    const table = paying ? 'subscriptions' : 'assessment_results'
    const event = paying ? 'UPDATE' : 'INSERT'
    const op = paying ? [pay, {}] : [submit, v3]
    await query(`CREATE SEQUENCE fail_once;
      GRANT USAGE ON SEQUENCE fail_once TO assessment_runtime;
      CREATE FUNCTION reject_first() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF nextval('fail_once')=1 THEN RAISE EXCEPTION 'test rollback'; END IF;
          RETURN NULL;
        END $$;
      CREATE CONSTRAINT TRIGGER reject_first AFTER ${event} ON ${table}
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_first()`)
    try {
      const pair = await contend(a, paying ? table : 'assessments', [op, op])
      assert.deepEqual(pair.map(r => r.status).sort(), [200, 503])
      verify(pair.find(r => r.status === 503), 503, 'SERVICE_UNAVAILABLE')
      const success = pair.find(r => r.status === 200)
      verify(success, 200, paying ? paid : completed())
      const s = paying ? await activated(a, a.before, success) : await generated(a, success)
      assert.equal((await query('SELECT last_value FROM fail_once'))[0].last_value, '2')
      await request(op[0], a.token, op[1], 200, paying ? paid : completed())
      await unchanged(s)
      assert.deepEqual(await writes(), paying ? ['subscriptions UPDATE'] : ['assessment_results INSERT', 'assessments UPDATE'])
    } finally {
      await query('DROP TRIGGER reject_first ON ' + table + '; DROP FUNCTION reject_first(); DROP SEQUENCE fail_once')
    }
  })
}

test('X09 非会员结果和付费结果字段白名单，撤销后拒绝重放', async () => {
  const a = await setup('A3')
  const first = await request(submit, a.token, v3, 200, completed())
  const s = await generated(a, first)
  await request(result, a.token, undefined, 200, summary())
  const activation = await request(pay, a.token, {}, 200, paid)
  await activated(a, s, activation)
  await request(result, a.token, undefined, 200, full('A', s[3][0].generated_at))
  await query('UPDATE sessions SET revoked_at=clock_timestamp() WHERE user_id=$1', [a.id])
  const revoked = await snapshot()
  for (const [op, input] of [[result], [progress], [submit, v3], [pay, {}], [save(1), body(1)]]) {
    await request(op, a.token, input, 401, 'SESSION_REQUIRED')
  }
  await unchanged(revoked)
})

test('X10 已存在结果若无法交付会员 DTO，不应开通', async () => {
  const a = await setup('A3')
  await request(submit, a.token, v3, 200, completed())
  try {
    await query("UPDATE assessment_results SET target_date=date '10000-01-01'")
  } catch (error) {
    // 如果后续迁移在写入时就拒绝了这个日期，异常数据无法进入支付流程。
    if (error.code !== '23514' || error.table !== 'assessment_results') throw error
    console.log('X10 数据库约束已拒绝五位年份', error.constraint)
    return
  }
  const before = await snapshot()
  const preview = await raw(result, a.token)
  const payment = await raw(pay, a.token, {})
  const after = await snapshot()
  const read = await raw(result, a.token)
  const replay = await raw(pay, a.token, {})
  await unchanged(after)
  assert.deepEqual(after.slice(0,4), before.slice(0,4))
  if (preview.status === 200) verify(preview, 200, summary())
  else verify(preview, 503, 'SERVICE_UNAVAILABLE')
  console.log('X10', preview.status, payment.status, after[4][0].status,
    '首次时间已写入', Boolean(after[4][0].first_activated_at), read.status, JSON.parse(read.text).code, replay.status)
  verify(payment, 503, 'SERVICE_UNAVAILABLE')
  verify(replay, 503, 'SERVICE_UNAVAILABLE')
  await unchanged(before)
})

test('X11 合法 JSON 中深层未知键应为 422', async () => {
  const a = await setup('A0')
  const input = JSON.stringify(body(1)).slice(0,-1) + ',"extra":' + '['.repeat(3500) + '0' + ']'.repeat(3500) + '}'
  assert.ok(Array.isArray(JSON.parse(input).extra))
  const r = await raw(save(1), a.token, input)
  await unchanged(a.before)
  console.log('X11', input.length, r.status, r.text)
  verify(r, 422, 'UNKNOWN_FIELD extra')
})

test('X12 G06 建议判据，版本耗尽不得损坏草稿或提示临时故障', async () => {
  const a = await setup('A3')
  await query('UPDATE assessments SET revision=2147483647 WHERE user_id=$1', [a.id])
  const before = await snapshot()
  const r = await raw(save(1), a.token, body(1, { ...A, age: 35 }, 2147483647))
  console.log('X12', r.status, r.text)
  if (r.status === 200) {
    verify(r, 200, receipt(2147483648, 'submit'))
    await changed(a, state(3, { ...A, age: 35 }, 2147483648), before)
  } else {
    await unchanged(before)
    if (r.status === 503) {
      await query('BEGIN')
      try {
        await assert.rejects(query('UPDATE assessments SET revision=revision+1 WHERE user_id=$1', [a.id]),
          {code: '22003'})
        console.log('X12 PostgreSQL 对照操作 SQLSTATE 22003')
      } finally {
        await query('ROLLBACK')
      }
    }
    assert.ok(r.status >= 400 && r.status < 500, '版本耗尽不应映射为临时服务故障')
  }
})

test('X13 测试自检，双用户只激活原快照第二行，原断言应准确判定', async () => {
  const a = await setup('免费+B免费')
  const chosen = a.before[4][1].user_id === a.id ? a : a.b
  const r = await request(pay, chosen.token, {}, 200, paid)
  const s = await checkActivation(chosen, a.before, r)
  assert.deepEqual(await writes(), ['subscriptions UPDATE'])
  console.log('X13 按主键比较通过，开通用户下标', 1, '→', s[4].findIndex(x => x.user_id === chosen.id))
  await activated(chosen, a.before, r)
})

test('X14 本地未授权角色无表权限，运行角色不可修改或删除结果', async () => {
  const rights = await query(`SELECT relname,
    has_table_privilege('assessment_anonymous',oid,'SELECT,INSERT,UPDATE,DELETE') AS anonymous,
    has_table_privilege('assessment_runtime',oid,'UPDATE,DELETE') AS mutable
    FROM pg_class WHERE relnamespace=current_schema()::regnamespace
    AND relname IN ('app_users','sessions','assessments','assessment_results','subscriptions')`)
  assert.equal(rights.length, 5)
  assert.ok(rights.every(r => !r.anonymous))
  assert.equal(rights.find(r => r.relname === 'assessment_results').mutable, false)
})

// 用延迟触发器停在写入之后、提交完成之前，独立查询检查是否有脏读或提前成功。
for (const paying of [false, true]) {
  test(paying ? 'X16 支付未提交只读到摘要' : 'X15 提交未完成不能提前支付或读到结果', async () => {
    const a = await setup(paying ? '免费' : 'A3')
    const table = paying ? 'subscriptions' : 'assessment_results'
    const event = paying ? 'UPDATE' : 'INSERT'
    await query(`CREATE FUNCTION pause_commit() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN PERFORM pg_advisory_xact_lock(1601); RETURN NULL; END $$;
      CREATE CONSTRAINT TRIGGER pause_commit AFTER ${event} ON ${table}
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION pause_commit()`)
    await query('SELECT pg_advisory_lock(1601)')
    let done = false
    const pending = raw(paying ? pay : submit, a.token, paying ? {} : v3).finally(() => {done = true})
    try {
      const deadline = Date.now() + 3500
      while (!(await query(`SELECT 1 FROM pg_locks WHERE locktype='advisory' AND NOT granted
        AND objid=1601 AND pg_backend_pid()=ANY(pg_blocking_pids(pid))`)).length) {
        assert.ok(!done && Date.now() < deadline, '未到达延迟触发器')
        await delay(10)
      }
      await unchanged(a.before)
      await request(progress, a.token, undefined, 200, a.view)
      if (paying) await request(result, a.token, undefined, 200, summary())
      else {
        await request(result, a.token, undefined, 409, 'ASSESSMENT_NOT_COMPLETED')
        await request(pay, a.token, {}, 409, 'ASSESSMENT_NOT_COMPLETED')
      }
      assert.equal(done, false)
    } finally {
      await query('SELECT pg_advisory_unlock(1601)')
      await Promise.allSettled([pending])
      await query('DROP TRIGGER pause_commit ON ' + table + '; DROP FUNCTION pause_commit()')
    }
    const r = await pending
    verify(r, 200, paying ? paid : completed())
    if (paying) await activated(a, a.before, r)
    else await generated(a, r)
    await request(result, a.token, undefined, 200, paying ? full() : summary())
  })
}
