import { test, expect, request, type APIResponse } from '@playwright/test'
import { A } from '../support/cases'

async function json(res: APIResponse, status = 200) {
  expect(res.status()).toBe(status)
  expect(res.headers()['cache-control']).toContain('no-store')
  return res.json()
}

test('TC-018A/B 从新会话到重入提交、免费摘要、开通、重放和再次重入', async () => {
  const baseURL = process.env.APP_ORIGIN
  const initial = await request.newContext({ baseURL })
  const session = await initial.post('/sessions', { data: {} })
  expect(await json(session, 201)).toEqual({})
  const cookie = session.headers()['set-cookie'].split(';')[0]
  const reopen = () => request.newContext({ baseURL, extraHTTPHeaders: { cookie } })
  try {
    for (let i = 0; i < 2; i++) {
      await json(await initial.put('/assessment/steps/' + (i + 1), {
        headers: { cookie }, data: { ...A[i], expectedRevision: i },
      }))
    }
  } finally {
    await initial.dispose()
  }
  const api = await reopen()
  const today = () => new Date(Date.now() + 105 * 86400000).toISOString().slice(0, 10)
  let full
  try {
    expect(await json(await api.get('/assessment'))).toEqual({
      status: 'draft', revision: 2, nextStep: 3, answers: { ...A[0], ...A[1] },
    })
    await json(await api.put('/assessment/steps/3', { data: { ...A[2], expectedRevision: 2 } }))
    expect((await json(await api.post('/pay', { data: {} }), 409)).code).toBe('ASSESSMENT_NOT_COMPLETED')
    const earliest = today()
    expect(await json(await api.post('/assessment/submit', { data: { expectedRevision: 3 } })))
      .toEqual({ status: 'completed', revision: 3 })
    const latest = today()
    const wrong = await api.get('/pay')
    expect((await json(wrong, 405)).code).toBe('METHOD_NOT_ALLOWED')
    expect(wrong.headers().allow).toBe('POST')
    expect(await json(await api.get('/result'))).toEqual({
      access: 'preview', bmi: 26.63, upgradeMessage: '模拟支付后查看建议摄入量和目标日期',
    })
    const activate = async () => expect(await json(await api.post('/pay', { data: {} })))
      .toEqual({ subscription_status: 'active' })
    await activate()
    full = await json(await api.get('/result'))
    expect(full).toEqual({ access: 'full', bmi: 26.63, dailyCalories: 1539, targetDate: expect.any(String) })
    expect([earliest, latest]).toContain(full.targetDate)
    await activate()
    expect(await json(await api.get('/result'))).toEqual(full)
  } finally {
    await api.dispose()
  }
  const fresh = await reopen()
  try {
    expect(await json(await fresh.get('/result'))).toEqual(full)
    expect(await json(await fresh.post('/sessions', { data: {} }))).toEqual({})
    expect(await json(await fresh.get('/result'))).toEqual(full)
  } finally {
    await fresh.dispose()
  }
})
