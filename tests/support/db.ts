import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { Pool } from 'pg'

const schema = process.env.TEST_SCHEMA
const url = new URL(process.env.DATABASE_URL ?? '')
if (!schema || !/^test_[a-f0-9]{24}$/.test(schema) || url.searchParams.get('schema') !== schema
  || !url.pathname.endsWith('_test') || url.hostname !== '127.0.0.1' || url.username !== 'assessment_test') {
  throw new Error('只能在测试启动器创建的本机隔离库中执行')
}
url.search = ''
export const db = new Pool({ connectionString: url.href, options: '-c search_path=' + schema })

export async function fixture(state: 'valid' | 'expired' | 'revoked' = 'valid') {
  const id = randomUUID()
  const token = randomBytes(32).toString('base64url')
  const hash = createHash('sha256').update(token).digest()
  await db.query('INSERT INTO app_users(id) VALUES ($1)', [id])
  await db.query(`INSERT INTO sessions(token_hash,user_id,created_at,expires_at,revoked_at)
    VALUES ($1,$2,now()-interval '2 days',
      now()+ CASE WHEN $3 THEN interval '-1 day' ELSE interval '1 day' END,
      CASE WHEN $4 THEN now() END)`, [hash, id, state === 'expired', state === 'revoked'])
  await db.query('INSERT INTO assessments(id,user_id) VALUES ($1,$2)', [randomUUID(), id])
  await db.query('INSERT INTO subscriptions(user_id) VALUES ($1)', [id])
  return { id, cookie: 'sessionId=' + token }
}

export async function snapshot(id: string) {
  const { rows } = await db.query(`SELECT a.*, a.xmin::text AS row_version,
    to_jsonb(s) AS subscription, to_jsonb(r) AS result
    FROM assessments a LEFT JOIN subscriptions s USING (user_id)
    LEFT JOIN assessment_results r ON r.assessment_id=a.id WHERE a.user_id=$1`, [id])
  if (rows.length !== 1) throw new Error('测评关系不唯一')
  return rows[0]
}

// 仅在测试库模拟另一个模块的原子冻结动作，不提供提交接口。
export const freeze = `WITH frozen AS (
  UPDATE assessments SET status='completed' WHERE user_id=$1 AND status='draft' AND revision=3
  RETURNING id,revision)
  INSERT INTO assessment_results(assessment_id,source_revision,algorithm_version,bmi,daily_calories,target_date,generated_at)
  SELECT id,revision,'health-v1',26.63,1539,'2027-04-06','2026-12-22T12:00:00Z' FROM frozen`
