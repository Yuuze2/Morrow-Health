import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, test, expect, type Page } from '@playwright/test'

const save = (page: Page) => page.getByRole('button', { name: '保存并继续' }).click()
async function first(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '开始测评' }).click()
  await page.getByLabel('女', { exact: true }).check()
  await page.getByLabel('年龄').fill('34')
  await save(page)
  await expect(page.getByLabel('身高')).toBeVisible()
}
async function second(page: Page) {
  await page.getByLabel('减重', { exact: true }).check()
  await page.getByLabel('身高').fill('165')
  await page.getByLabel('当前体重').fill('72.5')
  await page.getByLabel('目标体重').fill('65')
}

test('TC-006A 手机宽度下清空表单缓存，完全退出浏览器后恢复第二步体重', async ({ baseURL }) => {
  const profile = await mkdtemp(join(tmpdir(), 'assessment-browser-'))
  const launch = () => chromium.launchPersistentContext(profile, {
    baseURL, channel: process.env.CHROME_CHANNEL, viewport: { width: 390, height: 844 },
  })
  try {
    const initial = await launch()
    try {
      const page = await initial.newPage()
      await first(page)
      await second(page)
      await save(page)
      await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
      await page.evaluate(() => {
        localStorage.clear()
        sessionStorage.clear()
      })
    } finally {
      await initial.close()
    }
    const reopened = await launch()
    try {
      const page = await reopened.newPage()
      await page.goto('/')
      await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
      await page.getByRole('button', { name: '返回' }).click()
      await expect(page.getByLabel('当前体重')).toHaveValue('72.5')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    } finally {
      await reopened.close()
    }
  } finally {
    await rm(profile, { recursive: true, force: true })
  }
})
test('TC-006A/B 关闭重开、回改、未保存不推进', async ({ page, context }) => {
  await first(page)
  await second(page)
  await save(page)
  await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
  const reopened = await context.newPage()
  await page.close()
  await reopened.goto('/')
  await reopened.getByLabel('从不', { exact: true }).check()
  await save(reopened)
  const edit = reopened.getByRole('button', { name: '修改身体与目标' })
  await edit.click()
  await expect(reopened.getByLabel('当前体重')).toHaveValue('72.5')
  await reopened.getByLabel('当前体重').fill('73')
  await reopened.reload()
  await edit.click()
  await expect(reopened.getByLabel('当前体重')).toHaveValue('72.5')
  await reopened.getByLabel('当前体重').fill('73')
  await save(reopened)
  await expect(reopened.getByText('73 kg', { exact: true })).toBeVisible()
})
test('TC-020B 断网后核对、保留输入、明确重试', async ({ page, context }) => {
  await first(page)
  await second(page)
  await page.getByLabel('目标体重').fill('42')
  await save(page)
  await expect(page.getByLabel('目标体重')).toHaveAttribute('aria-invalid', 'true')
  await page.getByLabel('目标体重').fill('65')
  await context.setOffline(true)
  await save(page)
  await expect(page.getByText(/待确认/)).toBeVisible()
  await expect(page.getByLabel('当前体重')).toHaveValue('72.5')
  await context.setOffline(false)
  await page.getByRole('button', { name: '重新核对' }).click()
  await save(page)
  await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
})
test('TC-005A 保存成功但响应丢失，读回完整内容后推进', async ({ page }) => {
  await first(page)
  await second(page)
  await page.route('**/assessment/steps/2', async route => {
    await route.fetch()
    await route.abort()
  })
  await save(page)
  await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
})
test('TC-008A 双页不同编辑，比较后才允许显式重试', async ({ page, context }) => {
  await first(page)
  await second(page)
  const other = await context.newPage()
  await other.goto('/')
  await second(other)
  await other.getByLabel('当前体重').fill('73')
  await save(other)
  await expect(other.getByLabel('从不', { exact: true })).toBeVisible()
  await save(page)
  await expect(page.getByText(/版本冲突/)).toBeVisible()
  await expect(page.getByLabel('当前体重')).toHaveValue('72.5')
  await expect(page.getByText(/73 kg/)).toBeVisible()
  await page.getByRole('button', { name: '确认保存我的修改' }).click()
  await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
})
test('TC-006A 恢复故障只能重试，不新建或覆盖测评', async ({ page }) => {
  await first(page)
  await page.route('**/assessment', route => route.fulfill({ status: 503, json: { code: 'SERVICE_UNAVAILABLE', message: '稍后重试' } }))
  await page.reload()
  await expect(page.getByRole('button', { name: '重试恢复' })).toBeVisible()
  await expect(page.getByRole('button', { name: '开始测评' })).toHaveCount(0)
  await page.unroute('**/assessment')
  await page.getByRole('button', { name: '重试恢复' }).click()
  await expect(page.getByLabel('身高')).toBeVisible()
})
test('TC-005B 回执丢失后另一个标签已回改，不能只看版本推进', async ({ page, context }) => {
  await first(page)
  await second(page)
  await page.route('**/assessment/steps/2', async route => {
    const response = await route.fetch()
    expect(response.status()).toBe(200)
    const changed = await context.request.put('/assessment/steps/2', {
      data: { goal: 'lose', heightCm: 165, weightKg: 72.5, targetWeightKg: 64, expectedRevision: 2 },
    })
    expect(changed.status()).toBe(200)
    await route.abort()
  })
  await save(page)
  await expect(page.getByText(/版本冲突/)).toBeVisible()
  await expect(page.getByText('64 kg', { exact: true })).toBeVisible()
  await expect(page.getByLabel('目标体重')).toHaveValue('65')
  await page.getByRole('button', { name: '使用已保存的值' }).click()
  await expect(page.getByLabel('从不', { exact: true })).toBeVisible()
})
