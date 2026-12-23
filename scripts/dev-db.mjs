import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'

if (existsSync('.env') || existsSync('.env.local')) throw new Error('已有开发配置，请直接使用现有数据库，避免覆盖')
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim()
const secret = () => randomBytes(24).toString('hex')
const migrator = secret()
const runtime = secret()
const name = 'morrow-dev'
docker('run', '--name', name, '-d', '-p', '127.0.0.1::5432', '-e', 'POSTGRES_DB=morrow',
  '-e', 'POSTGRES_PASSWORD=' + secret(), 'postgres:16-alpine')
for (let n = 0; n < 90; n++) {
  if (docker('exec', name, 'sh', '-c', 'pg_isready -h 127.0.0.1 -U postgres || true').includes('accepting connections')) break
  await delay(250)
}
const endpoint = docker('port', name, '5432/tcp')
if (!/^127\.0\.0\.1:\d+$/.test(endpoint)) throw new Error('容器未绑定回环地址')
const db = (role, password) => 'postgresql://' + role + ':' + password + '@' + endpoint + '/morrow?schema=morrow'
const connection = db('app_migrator', migrator)
const sql = input => execFileSync('docker', ['exec', '-i', name, 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'morrow'], { input })
sql(`CREATE ROLE app_migrator LOGIN PASSWORD '${migrator}';
  CREATE ROLE app_runtime LOGIN PASSWORD '${runtime}';
  GRANT CREATE ON DATABASE morrow TO app_migrator;
  CREATE SCHEMA morrow AUTHORIZATION app_migrator;`)
execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
  stdio: 'inherit', env: { ...process.env, DATABASE_URL: connection, MIGRATION_DATABASE_URL: connection },
})
sql(`GRANT USAGE ON SCHEMA morrow TO app_runtime;
  SET search_path TO morrow;
  GRANT SELECT, INSERT ON app_users, sessions, assessments, assessment_results, subscriptions TO app_runtime;
  GRANT UPDATE ON assessments TO app_runtime;
  GRANT UPDATE(status, first_activated_at) ON subscriptions TO app_runtime;`)
writeFileSync('.env', [
  'DATABASE_URL=' + db('app_runtime', runtime), 'MIGRATION_DATABASE_URL=' + connection,
  'APP_ORIGIN=http://localhost:3000', 'SESSION_TTL_SECONDS=604800', '',
].join('\n'), { mode: 0o600, flag: 'wx' })
console.log('开发库 morrow-dev 已初始化。执行 pnpm exec prisma generate 和 pnpm dev。')
