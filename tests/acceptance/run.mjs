// 用 pnpm exec node tests/acceptance/run.mjs 在本机独立运行。
// 仅连接本轮新容器。复用独立套件的隔离检查、夹具与断言，不改动原测试入口。
import { execFileSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim()
const secret = () => randomBytes(24).toString('hex')
const container = docker('run', '--rm', '-d', '--tmpfs', '/var/lib/postgresql/data',
  '-e', 'POSTGRES_DB=assessment_test', '-e', 'POSTGRES_PASSWORD=' + secret(),
  '-p', '127.0.0.1::5432', 'postgres:16-alpine')
let app
try {
  const psql = (...args) => docker('exec', container, 'psql', '-U', 'postgres', '-d',
    'assessment_test', '-v', 'ON_ERROR_STOP=1', ...args)
  for (let i = 0; i < 80; i++) {
    if (docker('exec', container, 'sh', '-c', 'pg_isready -h 127.0.0.1 -U postgres || true')
      .includes('accepting connections')) break
    await delay(250)
  }
  const password = secret()
  psql('-c', "CREATE ROLE assessment_test LOGIN PASSWORD '" + password +
    "'; GRANT CREATE ON DATABASE assessment_test TO assessment_test")
  const address = docker('port', container, '5432/tcp')
  if (!/^127\.0\.0\.1:\d+$/.test(address)) throw new Error('数据库未绑定本机回环地址')
  const schema = 'test_' + randomBytes(12).toString('hex')
  const url = 'postgresql://assessment_test:' + password + '@' + address + '/assessment_test?schema=' + schema
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  try {
    await client.query('CREATE SCHEMA ' + schema)
  } finally {
    await client.end()
  }
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = String(socket.address().port)
  socket.close()
  const env = {
    ...process.env, DATABASE_URL: url, MIGRATION_DATABASE_URL: url, TEST_SCHEMA: schema,
    APP_ORIGIN: 'http://127.0.0.1:' + port, SESSION_TTL_SECONDS: '604800', NEXT_TELEMETRY_DISABLED: '1',
  }
  const options = { env, stdio: 'inherit' }
  execFileSync('prisma', ['generate'], options)
  execFileSync('prisma', ['migrate', 'deploy'], options)
  // 按 README 分开应用与迁移角色。Next.js 进程不持有迁移凭证。
  const runtime = new URL(url)
  runtime.username = 'assessment_runtime'
  runtime.password = secret()
  psql('-c', `CREATE ROLE assessment_runtime LOGIN PASSWORD '${runtime.password}';
    CREATE ROLE assessment_anonymous NOLOGIN;
    SET search_path TO ${schema};
    GRANT USAGE ON SCHEMA ${schema} TO assessment_runtime;
    GRANT SELECT, INSERT ON app_users,sessions,assessments,assessment_results,subscriptions TO assessment_runtime;
    GRANT UPDATE ON assessments TO assessment_runtime;
    GRANT UPDATE(status,first_activated_at) ON subscriptions TO assessment_runtime`)
  const runtimeOptions = { ...options, env: { ...env, DATABASE_URL: runtime.href, MIGRATION_DATABASE_URL: runtime.href } }
  execFileSync('next', ['build', '--webpack'], runtimeOptions)
  app = spawn('next', ['start', '-H', '127.0.0.1', '-p', port], runtimeOptions)
  const deadline = Date.now() + 60000
  while (!(await fetch(env.APP_ORIGIN, {signal: AbortSignal.timeout(5000)}).catch(() => null))?.ok) {
    if (app.exitCode !== null || Date.now() > deadline) throw new Error('启动失败')
    await delay(150)
  }
  const suite = spawn(process.execPath, ['--test', '--test-isolation=none', '--experimental-test-coverage',
    '--test-coverage-include=src/server/health/*.ts', '--test-coverage-include=tests/support/health-adapter.mjs',
    'tests/acceptance/checks.mjs'], options)
  const [code] = await once(suite, 'exit')
  process.exitCode = code ?? 1
} finally {
  if (app && app.exitCode === null && app.kill('SIGTERM')) await once(app, 'exit')
  docker('stop', '-t', '1', container)
}
