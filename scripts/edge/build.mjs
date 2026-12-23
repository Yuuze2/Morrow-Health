// 在独立工具目录打包正式 Route Handlers。只替换数据库驱动和运行时入口。
import { homedir } from 'node:os'
import { build } from 'esbuild'
import { resolve } from 'node:path'
import fs from 'node:fs'
const src = resolve('../../../src')
const result = await build({
  entryPoints: ['entry.mjs'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'es2022',
  minify: true,
  write: false,
  nodePaths: [resolve('../../../node_modules')],
  alias: {
    '@/server/infrastructure/prisma': resolve('database.mjs'),
    '@': src,
    '@prisma/client': resolve('generated/wasm.js'),
    'next/server': resolve('next.mjs'),
  },
  define: { 'process.env.NODE_ENV': '"production"' },
  banner: { js: 'import process from "node:process"; import {Buffer} from "node:buffer";' },
  plugins: [
    {
      name: 'edge',
      setup(b) {
        b.onResolve({ filter: /infrastructure\/prisma$/ }, () => ({ path: resolve('database.mjs') }))
        b.onResolve({ filter: /^server-only$/ }, () => ({ path: 'empty', namespace: 'shim' }))
        b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: '' }))
        b.onResolve({ filter: /^@prisma\/adapter-pg$/ }, () => ({
          path: 'npm:@prisma/adapter-pg@6.19.3',
          external: true,
        }))
        b.onLoad({ filter: /\.wasm$/ }, ({ path }) => ({
          contents:
            "export default new WebAssembly.Module(Buffer.from('" +
            fs.readFileSync(path).toString('base64') +
            "','base64'))",
        }))
      },
    },
  ],
})
const js = result.outputFiles[0].text.replaceAll(resolve('..'), '/build')
if (js.includes(homedir()) || js.includes('postgresql://')) throw Error('unexpected literal')
fs.mkdirSync('supabase/functions/morrow', { recursive: true })
fs.writeFileSync('supabase/functions/morrow/index.ts', js)
console.log('Edge bytes', js.length)
