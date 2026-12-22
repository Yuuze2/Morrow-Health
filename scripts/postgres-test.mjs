import { execFileSync, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim()
const password = randomBytes(24).toString('hex')
const container = docker('run', '-d', '--rm', '-p', '127.0.0.1::5432', '--tmpfs', '/var/lib/postgresql/data',
  '-e', 'POSTGRES_DB=assessment_test', '-e', 'POSTGRES_PASSWORD=' + randomBytes(24).toString('hex'), 'postgres:16-alpine')
try {
  for (let i = 0; i < 60; i++) {
    if (spawnSync('docker', ['exec', container, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'], { stdio: 'ignore' }).status === 0) break
    await delay(250)
  }
  docker('exec', container, 'psql', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'assessment_test', '-c',
    "CREATE ROLE assessment_test LOGIN PASSWORD '" + password + "'; GRANT CREATE ON DATABASE assessment_test TO assessment_test")
  const address = docker('port', container, '5432/tcp')
  const env = { ...process.env, TEST_DATABASE_URL: 'postgresql://assessment_test:' + password + '@' + address + '/assessment_test' }
  process.exitCode = spawnSync('pnpm', ['test', ...process.argv.slice(2)], { env, stdio: 'inherit' }).status ?? 1
} finally {
  docker('stop', '-t', '1', container)
}
