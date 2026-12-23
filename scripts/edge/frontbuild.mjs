import fs from 'node:fs'
import { extname } from 'node:path'
const build = '../../../.next'
const assets = {}
const add = (uri, path, mime) => (assets[uri] = [mime, fs.readFileSync(path, 'base64')])
add('/', build + '/server/app/index.html', 'text/html; charset=utf-8')
add('/icon.svg', build + '/server/app/icon.svg.body', 'image/svg+xml')
for (const n of ['morning.webp', 'shore.webp']) add('/' + n, '../../../public/' + n, 'image/webp')
for (const f of fs.readdirSync(build + '/static', { recursive: true })) {
  const mime = { '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2' }[
    extname(f)
  ]
  if (mime) add('/_next/static/' + f, build + '/static/' + f, mime)
}
const out = fs.readFileSync('front.mjs', 'utf8').replace('__NEXT_ASSETS__', JSON.stringify(assets))
fs.writeFileSync('../worker/index.js', out)
console.log(Object.keys(assets).length, out.length)
