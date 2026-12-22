import { expect, test, type Page } from '@playwright/test'
import { A } from '../support/cases'

async function review(page: Page) {
  const api = page.context().request
  expect((await api.post('/sessions', { data: {} })).status()).toBe(201)
  for (const [i, input] of A.entries()) {
    const res = await api.put('/assessment/steps/' + (i + 1), { data: { ...input, expectedRevision: i } })
    expect(res.status()).toBe(200)
  }
  await page.goto('/')
  const submit = page.getByRole('button', { name: '确认提交' })
  await expect(submit).toBeVisible()
  return submit
}

test('TC-033A/B 另一标签已修改，先核对最新摘要，再显式提交', async ({ page }) => {
  const submit = await review(page)
  const res = await page.context().request.put('/assessment/steps/2', {
    data: { ...A[1], weightKg: 73, expectedRevision: 3 },
  })
  expect(res.status()).toBe(200)
  await submit.click()
  const notice = page.getByRole('main').getByRole('alert')
  await expect(notice).toBeVisible()
  await expect(notice).toContainText('重新核对')
  await expect(page.getByText('73 kg', { exact: true })).toBeVisible()
  expect((await page.context().request.get('/result')).status()).toBe(409)
  await submit.click()
  await expect(page.getByText(/26\.81/)).toBeVisible()
  await expect(page.getByRole('button', { name: /修改/ })).toHaveCount(0)
})

test('TC-020B/032A 提交和开通均丢回执，读回后恢复，丢失会话时清除结果', async ({ page, context }) => {
  const submit = await review(page)
  for (const path of ['/assessment/submit', '/pay']) {
    await page.route('**' + path, async route => {
      expect((await route.fetch()).status()).toBe(200)
      await route.abort()
    }, { times: 1 })
  }
  await submit.click()
  await expect(page.getByText(/26\.63/)).toBeVisible()
  await expect(page.getByText(/1539/)).toHaveCount(0)
  await page.getByRole('button', { name: /解锁/ }).click()
  await page.getByRole('button', { name: /确认.*支付/ }).click()
  await expect(page.getByText(/1539/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/1539/)).toBeVisible()
  await context.clearCookies()
  await page.reload()
  await expect(page.getByRole('button', { name: '开始测评' })).toBeVisible()
  await expect(page.getByText(/1539|26\.63/)).toHaveCount(0)
})
