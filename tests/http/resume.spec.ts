import { test, expect, request } from '@playwright/test'
import { A, basic, body, activity, next } from '../support/cases'

const baseURL = process.env.APP_ORIGIN
async function start(n: number) {
  const api = await request.newContext({ baseURL })
  const res = await api.post('/sessions', { data: {} })
  expect(res.status()).toBe(201)
  expect(await res.json()).toEqual({})
  const [cookie, ...attributes] = res.headers()['set-cookie'].split(/;\s*/)
  for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=604800']) {
    expect(attributes.map(s => s.toLowerCase())).toContain(attribute.toLowerCase())
  }
  for (let i = 0; i < n; i++) {
    const saved = await api.put('/assessment/steps/' + (i + 1), {
      headers: { cookie }, data: { ...A[i], expectedRevision: i },
    })
    expect(saved.status()).toBe(200)
  }
  await api.dispose()
  return cookie
}
async function reopen(cookie: string) {
  const api = await request.newContext({ baseURL, extraHTTPHeaders: { cookie } })
  try {
    const response = await api.get('/assessment')
    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toContain('no-store')
    return await response.json()
  } finally {
    await api.dispose()
  }
}
for (const n of [1, 2, 3]) {
  test('TC-006A 仅携 Cookie 恢复 A' + n, async () => {
    const cookie = await start(n)
    expect(await reopen(cookie)).toEqual({ answers: Object.assign({}, ...A.slice(0, n)), revision: n, nextStep: next[n], status: 'draft' })
  })
}
test('TC-006B 本地修改、重载、保存后重新进入', async () => {
  const cookie = await start(3)
  const local = await reopen(cookie)
  local.answers.weightKg = 73
  expect((await reopen(cookie)).answers.weightKg).toBe(72.5)
  const api = await request.newContext({ baseURL, extraHTTPHeaders: { cookie } })
  const result = await api.put('/assessment/steps/2', { data: { ...body, weightKg: local.answers.weightKg, expectedRevision: 3 } })
  expect(result.status()).toBe(200)
  await api.dispose()
  expect(await reopen(cookie)).toEqual({ answers: { ...basic, ...body, ...activity, weightKg: 73 }, revision: 4, nextStep: 'submit', status: 'draft' })
})
test('TC-001A/C 两个客户端隔离，有效凭证重入不重置草稿', async () => {
  const cookie = await start(2)
  const other = await start(0)
  expect(cookie !== other).toBe(true)
  const api = await request.newContext({ baseURL, extraHTTPHeaders: { cookie } })
  expect((await api.post('/sessions', { data: {} })).status()).toBe(200)
  await api.dispose()
  expect((await reopen(cookie)).revision).toBe(2)
  expect(await reopen(other)).toEqual({ answers: {}, nextStep: 1, revision: 0, status: 'draft' })
})
