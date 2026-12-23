import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import pg from 'pg'
import { mkdir, readFile } from 'node:fs/promises'

const stage = process.argv[2] ?? 'all'
if (!['all', 'integration', 'http', 'browser', 'independent'].includes(stage)) throw new Error('未知测试层')
const url = new URL(process.env.TEST_DATABASE_URL ?? 'about:blank')
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' ||
    !/^\/[a-z0-9_]+_test$/.test(url.pathname) || url.username !== 'assessment_test' || url.search || url.hash) {
  throw new Error('需要 TEST_DATABASE_URL 指向本机专用的 _test 库及 assessment_test 角色')
}
for (const key of ['DATABASE_URL', 'MIGRATION_DATABASE_URL']) {
  if (!process.env[key]) continue
  const other = new URL(process.env[key])
  if (['127.0.0.1','localhost','[::1]'].includes(other.hostname) &&
      (other.port || '5432') === (url.port || '5432') && other.pathname === url.pathname) {
    throw new Error('禁止测试库与应用库共用目标')
  }
}
const db = new pg.Client({ connectionString: url.href })
const schema = 'test_' + randomBytes(12).toString('hex')
url.searchParams.set('schema', schema)
const env = {
  ...process.env, DATABASE_URL: url.href, MIGRATION_DATABASE_URL: url.href,
  TEST_SCHEMA: schema, SESSION_TTL_SECONDS: '604800', NEXT_TELEMETRY_DISABLED: '1',
}
delete env.TEST_DATABASE_URL
function launch(command, ...args) {
  return spawn(command, args, { env, stdio: 'inherit' })
}
async function run(command, ...args) {
  const [code] = await once(launch(command, ...args), 'exit')
  if (code !== 0) throw new Error(command + ' 执行失败')
}
// 检查真实运行结果。防止删除用例、跳过或独立过滤后仍把缩小的套件当全量。
async function verifySuite(name, minimum, playwright = false) {
  await mkdir('test-results', { recursive: true })
  const path = 'test-results/' + name + '.json'
  if (playwright) {
    env.SUITE_REPORT = path
    await run('playwright', 'test', 'tests/' + name)
    delete env.SUITE_REPORT
  } else {
    await run('vitest', 'run', 'tests/' + name, '--reporter=default', '--reporter=json', '--outputFile.json=' + path)
  }
  const report = JSON.parse(await readFile(path, 'utf8'))
  const passed = playwright ? report.stats.expected : report.numPassedTests
  const total = playwright
    ? passed + report.stats.skipped + report.stats.flaky + report.stats.unexpected
    : report.numTotalTests
  if (!Number.isSafeInteger(passed) || passed < minimum || passed !== total) {
    throw new Error(name + ' 存在未通过或缺失用例')
  }
  console.log(name + ' ' + passed + '/' + total)
}

async function port() {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  return String(port)
}
let created = false
let app
try {
  await db.connect()
  const { rows: [target] } = await db.query(`SELECT current_database() AS name, current_user AS role,
    rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls AS privileged
    FROM pg_roles WHERE rolname=current_user`)
  if (target.name !== url.pathname.slice(1) || target.role !== url.username || target.privileged) throw new Error('测试连接不符合隔离要求')
  await db.query('CREATE SCHEMA ' + schema)
  created = true
  await db.query('SET search_path TO ' + schema)
  await run('prisma', 'generate')
  await run('prisma', 'migrate', 'deploy')
  const { rows: [scope] } = await db.query('SELECT current_schema() AS name, count(*) FROM _prisma_migrations WHERE finished_at IS NOT NULL')
  if (scope.name !== schema || !Number(scope.count)) throw new Error('迁移 schema 错误')
  if (stage === 'all') await verifySuite('unit', 237)
  const endpoint = await port()
  env.APP_ORIGIN = 'http://127.0.0.1:' + endpoint
  await run('next', 'build', '--webpack')
  async function startApp() {
    app = launch('next', 'start', '-H', '127.0.0.1', '-p', endpoint)
    const deadline = Date.now() + 90000
    while (true) {
      if (app.exitCode !== null || Date.now() >= deadline) throw new Error('Next.js 启动失败')
      const res = await fetch(env.APP_ORIGIN, { signal: AbortSignal.timeout(30000) }).catch(() => null)
      if (res?.ok) break
      if (res) throw new Error('入口返回 ' + res.status)
      await delay(200)
    }
  }
  await startApp()
  if (stage === 'independent') {
    env.HEALTH_TEST_ADAPTER ??= fileURLToPath(new URL('../tests/support/health-adapter.mjs', import.meta.url))
    const suite = spawn(process.execPath, ['--test', '--test-isolation=none', '--test-reporter=dot',
      'tests/independent/contract.test.mjs'], { env, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] })
    let verified = false
    suite.on('message', async message => {
      if (message?.finished > 0) verified = message.ok && (env.CASE_IDS || message.finished === 456)
      if (message !== 'restart') return
      try {
        app.kill('SIGTERM')
        await once(app, 'exit')
        await startApp()
        if (suite.connected) suite.send('ready')
      } catch {
        if (suite.connected) suite.send('failed')
      }
    })
    const [code] = await once(suite, 'exit')
    process.exitCode = verified && code === 0 ? 0 : 1
  }
  if (stage === 'all' || stage === 'integration') await verifySuite('integration', 175)
  if (stage === 'all' || stage === 'http') await verifySuite('http', 13, true)
  if (stage === 'browser') await verifySuite('browser', 10, true)
} finally {
  if (app && app.exitCode === null && app.signalCode === null) {
    app.kill('SIGTERM')
    await once(app, 'exit')
  }
  if (created) await db.query('DROP SCHEMA ' + schema + ' CASCADE')
  await db.end()
}
