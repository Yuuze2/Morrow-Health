// 仅接受站点网关请求。使用白名单头恢复原始请求，路由继续独立校验用户和来源。
import { NextRequest } from 'next/server'
import * as sessions from '@/app/(http)/sessions/route'
import * as progress from '@/app/(http)/assessment/route'
import * as steps from '@/app/(http)/assessment/steps/[step]/route'
import * as submit from '@/app/(http)/assessment/submit/route'
import * as result from '@/app/(http)/result/route'
import * as pay from '@/app/(http)/pay/route'
import * as unknown from '@/app/(http)/[...unknown]/route'
import { timingSafeEqual } from 'node:crypto'
const routes = new Map([
  ['/sessions', sessions],
  ['/assessment', progress],
  ['/result', result],
  ['/pay', pay],
  ['/assessment/submit', submit],
])
const gate = Deno.env.get('MORROW_GATE')
const origin = Deno.env.get('APP_ORIGIN')
async function serve(req) {
  const secret = req.headers.get('x-morrow-gate') ?? ''
  if (
    !gate ||
    !/^[a-f0-9]{64}$/.test(secret) ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(gate))
  )
    return new Response(null, { status: 403 })
  const path = req.headers.get('x-morrow-path') ?? ''
  if (!path.startsWith('/') || path.startsWith('//')) return new Response(null, { status: 400 })
  const step = /^\/assessment\/steps\/([^/]+)$/.exec(path)?.[1]
  const route = step ? steps : (routes.get(path) ?? unknown)
  const method = req.headers.get('x-morrow-method')
  if (!['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'OPTIONS', 'DELETE'].includes(method))
    return new Response(null, { status: 405 })
  const headers = new Headers()
  for (const name of ['cookie', 'origin', 'sec-fetch-site', 'content-type']) {
    const value = req.headers.get('x-morrow-' + name)
    if (value !== null) headers.set(name, value)
  }
  const url = origin + path + new URL(req.url).search
  const request = new NextRequest(url, {
    method,
    headers,
    body: ['GET', 'HEAD'].includes(method) ? null : req.body,
    duplex: 'half',
  })
  const response = await route[method](request, { params: Promise.resolve({ step }) })
  const cookie = response.headers.get('set-cookie')
  const out = new Headers({ 'cache-control': 'no-store', 'content-type': 'application/json' })
  if (cookie) out.set('x-morrow-session', cookie)
  if (response.headers.has('allow')) out.set('allow', response.headers.get('allow'))
  return new Response(response.body, { status: response.status, headers: out })
}
Deno.serve({ hostname: '127.0.0.1', port: 8108 }, serve)
