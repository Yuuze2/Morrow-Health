import { test, expect } from '@playwright/test'

for (const [method, path] of [
  ['POST', '/sessions/other'], ['GET', '/assessment/other'], ['POST', '/assessment/submit/other'],
  ['GET', '/result/other'], ['POST', '/pay/other'], ['OPTIONS', '/result/other/extra'], ['HEAD', '/pay/other'],
]) {
  test('TC-014B/021B 路由先于身份与输入校验 ' + method + ' ' + path, async ({ request }) => {
    const res = await request.fetch(path, { method, data: method === 'POST' ? '{' : undefined })
    expect(res.status()).toBe(404)
    expect(res.headers()['cache-control']).toContain('no-store')
    expect(res.headers()['content-type']).toContain('application/json')
    if (method === 'HEAD') expect(await res.text()).toBe('')
    else expect(await res.json()).toEqual({ code: 'NOT_FOUND', message: expect.stringMatching(/\S/) })
  })
}
