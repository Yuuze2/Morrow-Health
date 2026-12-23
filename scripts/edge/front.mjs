// 构建时仅嵌入 Next.js 首页和公开资源。API 地址和服务密钥由托管环境注入。
const assets = __NEXT_ASSETS__
const unavailable = () =>
  Response.json(
    { code: 'SERVICE_UNAVAILABLE', message: '服务暂不可用，请稍后重试' },
    { status: 503, headers: { 'cache-control': 'no-store' } },
  )
const gateway = {
  async fetch(req, env) {
    const url = new URL(req.url)
    const item = assets[url.pathname]
    if (item && (req.method === 'GET' || req.method === 'HEAD')) {
      const [mime, b64] = item
      const bytes = Uint8Array.from(atob(b64), (v) => v.charCodeAt(0))
      return new Response(req.method === 'HEAD' ? null : bytes, {
        headers: {
          'content-type': mime,
          'cache-control': url.pathname.startsWith('/_next/static/')
            ? 'public,max-age=31536000,immutable'
            : 'no-cache',
          'x-content-type-options': 'nosniff',
          'referrer-policy': 'same-origin',
        },
      })
    }
    if (!env.MORROW_GATE || !env.MORROW_API) return unavailable()
    const path = /^\/(?:assessment(?:\/steps\/[123]|\/submit)?|sessions|pay|result)$/.test(url.pathname)
      ? url.pathname
      : '/unknown'
    const h = new Headers({
      'x-morrow-gate': env.MORROW_GATE,
      'x-morrow-path': path,
      'x-morrow-method': req.method,
      'content-type': 'application/octet-stream',
    })
    for (const key of ['origin', 'sec-fetch-site', 'content-type']) {
      const v = req.headers.get(key)
      if (v !== null) h.set('x-morrow-' + key, v)
    }
    const token = req.headers.get('cookie')?.match(/(?:^|;\s*)sessionId=([a-zA-Z0-9_-]{43})(?=;|$)/)?.[1]
    if (token) h.set('x-morrow-cookie', 'sessionId=' + token)
    try {
      const dest = new URL(env.MORROW_API)
      dest.search = url.search
      const r = await fetch(dest, { method: 'POST', headers: h, redirect: 'error', body: req.body })
      if (!r.headers.get('content-type')?.includes('application/json')) return unavailable()
      const out = new Headers({
        'cache-control': 'no-store',
        'content-type': 'application/json',
        'x-content-type-options': 'nosniff',
      })
      const c = r.headers.get('x-morrow-session')
      if (path === '/sessions' && r.status === 201 && c) out.set('set-cookie', c)
      if (r.headers.has('allow')) out.set('allow', r.headers.get('allow'))
      return new Response(req.method === 'HEAD' ? null : r.body, { status: r.status, headers: out })
    } catch {
      return unavailable()
    }
  },
}

export default gateway
