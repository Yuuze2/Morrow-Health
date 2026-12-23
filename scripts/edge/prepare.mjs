import { mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

const work = resolve('tmp/hosting/tools')
mkdirSync(work, { recursive: true })
mkdirSync('tmp/hosting/worker', { recursive: true })
const copy = (from, to = from) => copyFileSync('scripts/edge/' + from, resolve(work, to))
copy('tools.json', 'package.json')
copy('tools-lock.yaml', 'pnpm-lock.yaml')
for (const name of ['entry', 'database', 'next', 'build', 'front', 'frontbuild']) copy(name + '.mjs')
const schema = readFileSync('prisma/schema.prisma', 'utf8')
const provider = 'provider = "prisma-client-js"'
if (!schema.includes(provider)) throw Error('请核对 Prisma generator')
writeFileSync(
  resolve(work, '../schema.prisma'),
  schema.replace(provider, provider + '\n  engineType = "client"\n  output = "./tools/generated"'),
)
const run = (cmd, args) => execFileSync(cmd, args, { cwd: work, stdio: 'inherit' })
run('pnpm', ['install', '--ignore-workspace', '--ignore-scripts', '--frozen-lockfile'])
execFileSync(
  resolve('node_modules/.bin/prisma'),
  ['generate', '--schema', resolve(work, '../schema.prisma')],
  { stdio: 'inherit', env: { ...process.env, PRISMA_GENERATE_SKIP_AUTOINSTALL: 'true' } },
)
run(process.execPath, ['build.mjs'])
run(process.execPath, ['frontbuild.mjs'])
