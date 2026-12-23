import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'

const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', NO_COLOR: '1' }
delete env.CASE_IDS
delete env.HEALTH_TEST_ADAPTER
if (process.platform === 'darwin' && existsSync('/Applications/Google Chrome.app')) env.CHROME_CHANNEL ??= 'chrome'

for (const args of [
  ['typecheck'], ['lint'], ['test:docker'], ['test:independent'],
  ['exec', 'node', 'tests/acceptance/run.mjs'], ['test:docker', 'browser'], ['build'],
]) {
  console.log('\n▶ pnpm ' + args.join(' '))
  const acceptance = args[0] === 'exec'
  const run = spawnSync('pnpm', args, { env, encoding: 'utf8', stdio: ['ignore', acceptance ? 'pipe' : 'inherit', 'inherit'] })
  if (acceptance) process.stdout.write(run.stdout ?? '')
  if (run.error) throw run.error
  if (run.status !== 0) process.exit(run.status ?? 1)
  if (acceptance && (!/\bpass 16\b/.test(run.stdout) || !/\bskipped 0\b/.test(run.stdout))) {
    throw new Error('X01–X16 补测缺失或跳过')
  }
  if (args[0] === 'test:independent') {
    const report = JSON.parse(readFileSync('test-results/independent.json', 'utf8'))
    if (!report.complete || report.filter || report.counts.通过 !== 456) throw new Error('独立矩阵不完整')
    console.log('independent 456/456')
  }
}
