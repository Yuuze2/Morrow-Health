import { randomUUID } from 'node:crypto'
import { setup, query, check, equal, unchanged, tables } from './support.mjs'

const malformed = [
  ["INSERT INTO subscriptions(user_id,status) VALUES ($1,'inactive')", 'subscriptions', 'user_id'],
  [
    'INSERT INTO assessment_results SELECT assessment_id,source_revision+1,algorithm_version,bmi,daily_calories,target_date,generated_at FROM assessment_results',
    'assessment_results',
    'source_revision',
  ],
  [
    'INSERT INTO assessment_results SELECT * FROM assessment_results',
    'assessment_results',
    'source_revision',
  ],
  ['INSERT INTO subscriptions SELECT * FROM subscriptions', 'subscriptions', 'user_id'],
  [
    "INSERT INTO assessments(id,user_id,status,revision) SELECT gen_random_uuid(),user_id,'draft',0 FROM assessments",
    'assessments',
    'user_id',
  ],
  [
    "UPDATE assessments SET sex='female',age=34,revision=2,goal='lose',height_cm=165,weight_100g=725",
    'assessments',
    'target_weight_100g',
  ],
  ["UPDATE assessments SET exercise_frequency='never',revision=1", 'assessments', 'exercise_frequency'],
  ["UPDATE subscriptions SET status='active',first_activated_at=null", 'subscriptions', 'first_activated_at'],
  ['UPDATE assessments SET revision=4', 'assessment_results', 'source_revision'],
  ['DELETE FROM app_users', null, 'user_id'],
  ["UPDATE assessments SET sex='female',age=17,revision=1", 'assessments', 'age'],
  ["UPDATE assessments SET status='completed'", 'assessments', 'completed'],
  ['UPDATE assessments SET revision=1', 'assessments', 'revision'],
  ['UPDATE assessments SET target_weight_100g=750', 'assessments', 'target_weight_100g'],
  ['UPDATE assessment_results SET daily_calories=0', 'assessment_results', 'daily_calories'],
  ["UPDATE sessions SET token_hash=decode('01','hex')", 'sessions', 'token_hash'],
]
// Provide column names for INSERT even when physical column order changes.
const columns =
  '(assessment_id,source_revision,algorithm_version,bmi,daily_calories,target_date,generated_at)'
malformed[1][0] = malformed[1][0].replace(' SELECT', ' ' + columns + ' SELECT')
async function catalog() {
  return query(
    'SELECT conname,conrelid::regclass::text AS rel,contype,confdeltype,confupdtype,pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE connamespace=current_schema()::regnamespace',
  )
}
async function inspect(constraints) {
  const keys = [
    'app_users:id',
    'sessions:token_hash',
    'assessments:id',
    'assessment_results:assessment_id, source_revision',
    'subscriptions:user_id',
  ]
  for (const key of keys) {
    const [t, k] = key.split(':')
    check(
      constraints.some((r) => r.rel === t && r.def === 'PRIMARY KEY (' + k + ')'),
      '主键 ' + key,
    )
  }
  const links = constraints.filter((c) => c.contype === 'f')
  equal(links.length, 4, '外键数量')
  for (const table of tables.slice(1)) {
    const fk = links.find((l) => l.rel === table)
    const expected =
      table === 'assessment_results'
        ? '(assessment_id, source_revision) REFERENCES assessments(id, revision)'
        : '(user_id) REFERENCES app_users(id)'
    check(
      fk?.def.includes(expected) && fk.confdeltype === 'r' && fk.confupdtype === 'r',
      '外键或 RESTRICT ' + table,
    )
  }
  const idx = await query(
    "SELECT indexdef FROM pg_indexes WHERE schemaname=current_schema() AND tablename='assessments'",
  )
  for (const suffix of ['(user_id)', '(id, revision)'])
    check(
      idx.some((i) => i.indexdef.includes('UNIQUE') && i.indexdef.endsWith(suffix)),
      '唯一索引 ' + suffix,
    )
  const columns = await query(
    'SELECT table_name,column_name,is_nullable,data_type,numeric_precision,numeric_scale FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=ANY($1)',
    [tables],
  )
  const required = [
    'id created_at',
    'token_hash user_id created_at expires_at revoked_at',
    'id user_id status revision sex age goal height_cm weight_100g target_weight_100g exercise_frequency created_at',
    'assessment_id source_revision algorithm_version bmi daily_calories target_date generated_at',
    'user_id status first_activated_at',
  ]
  for (const [i, t] of tables.entries())
    for (const name of required[i].split(' ')) {
      const col = columns.find((x) => x.table_name === t && x.column_name === name)
      const nullable = [
        'revoked_at',
        'sex',
        'age',
        'goal',
        'height_cm',
        'weight_100g',
        'target_weight_100g',
        'exercise_frequency',
        'first_activated_at',
      ].includes(name)
      check(col && col.is_nullable === (nullable ? 'YES' : 'NO'), '列与可空性 ' + t + '.' + name)
      if (name === 'bmi')
        check(
          col.data_type === 'numeric' && col.numeric_precision === 5 && col.numeric_scale === 2,
          'BMI 存储精度',
        )
    }
}
export async function run(c) {
  const a = await setup(c.pre)
  const list = await catalog()
  if (c.id === 'D017') {
    await inspect(list)
    return unchanged(a.before)
  }
  const [sql, table, key] = malformed[Number(c.id.slice(1)) - 1]
  let failure
  await query('BEGIN')
  try {
    await query(sql, c.id === 'D001' ? [randomUUID()] : [])
  } catch (e) {
    failure = e
  } finally {
    await query('ROLLBACK')
  }
  await unchanged(a.before)
  const code = c.response.slice(0, 5)
  check(failure?.code === code, '期望 SQLSTATE ' + code + ' 实际 ' + (failure?.code ?? '未被拒绝'))
  const constraint = list.find((x) => x.rel === failure.table && x.conname === failure.constraint)
  // Prisma may materialize the unique key as a stand-alone index.
  if (!constraint && code === '23505') {
    const [idx] = await query(
      'SELECT indexdef FROM pg_indexes WHERE schemaname=current_schema() AND tablename=$1 AND indexname=$2',
      [table, failure.constraint],
    )
    check(idx?.indexdef.includes('UNIQUE') && idx.indexdef.includes(key), '唯一索引不是目标列')
  } else
    check(
      constraint && (!table || constraint.rel === table) && constraint.def.includes(key),
      '触发了非目标约束',
    )
}
