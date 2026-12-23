import { test, expect, type Page } from '@playwright/test'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const save = (page: Page) => button(page, '保存并继续').click()
const check = (page: Page, label: string) => page.getByLabel(label, { exact: true }).check()
const fill = (page: Page, label: string, value: string) => page.getByLabel(label).fill(value)

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('手机端从首次填写到重入、关闭弹窗、开通与刷新，另一浏览器始终隔离', async ({ page, context, browser, baseURL }) => {
  const writes: string[] = []
  context.on('request', request => {
    const url = new URL(request.url())
    // 公网 CDN 注入的浏览器检查单独记录。应用仍须逐项匹配完整写入序列。
    if (url.origin === baseURL && url.hostname.endsWith('.chatgpt.site') &&
        url.pathname.startsWith('/cdn-cgi/challenge-platform/')) {
      if (request.method() !== 'GET') console.log('Cloudflare browser check', request.method())
      return
    }
    if (request.method() !== 'GET') writes.push(url.pathname)
  })
  await page.goto('/')
  await button(page, '测评说明').click()
  await expect(page.getByRole('dialog')).toContainText('虚构')
  await page.keyboard.press('Escape')
  await button(page, '开始测评').dblclick()
  await check(page, '女')
  await fill(page, '年龄', '17')
  await save(page)
  await expect(page.getByLabel('年龄')).toBeFocused()
  await expect(page.getByLabel('年龄')).toHaveAttribute('aria-invalid', 'true')
  await fill(page, '年龄', '34')
  await button(page, '保存并继续').dblclick()
  await expect(page.getByText('已保存 1 / 3 步')).toBeVisible()
  await check(page, '减重')
  await fill(page, '身高', '165')
  await fill(page, '当前体重', '72.55')
  await fill(page, '目标体重', '65')
  await save(page)
  await expect(page.getByLabel('当前体重')).toHaveAttribute('aria-invalid', 'true')
  await fill(page, '当前体重', '72.5')
  await save(page)
  await expect(page.getByText('已保存 2 / 3 步')).toBeVisible()
  await page.close()

  const resumed = await context.newPage()
  await resumed.goto('/')
  await check(resumed, '从不')
  await save(resumed)
  await expect(resumed.getByText('72.5 kg', { exact: true })).toBeVisible()
  const previewResponse = resumed.waitForResponse(response => response.url().endsWith('/result'))
  await button(resumed, '确认提交').dblclick()
  const preview = { access: 'preview', bmi: 26.63, upgradeMessage: '模拟支付后查看建议摄入量和目标日期' }
  expect(await (await previewResponse).json()).toEqual(preview)
  await expect(resumed.getByText('距离目标还有 7.5 kg')).toBeVisible()
  const unlock = button(resumed, '解锁完整报告')
  await unlock.click()
  const modal = resumed.getByRole('dialog')
  await expect(modal).toContainText('不会真实扣款')
  await button(resumed, '稍后再说').click()
  await expect(modal).toBeHidden()
  expect(writes).toEqual(['/sessions', '/assessment/steps/1', '/assessment/steps/2', '/assessment/steps/3', '/assessment/submit'])
  expect(await (await context.request.get('/result')).json()).toEqual(preview)

  const other = await browser.newContext({ baseURL })
  try {
    const isolated = await other.newPage()
    await isolated.goto('/')
    await button(isolated, '开始测评').click()
    await expect(isolated.getByLabel('年龄')).toHaveValue('')
    expect((await other.request.get('/result')).status()).toBe(409)
    await unlock.click()
    await button(resumed, '确认模拟支付').dblclick()
    await expect(resumed.getByText(/模拟支付成功/)).toBeVisible()
    const full = await (await context.request.get('/result')).json()
    expect(full).toEqual({ access: 'full', bmi: 26.63, dailyCalories: 1539, targetDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) })
    expect(writes.filter(path => path === '/pay')).toHaveLength(1)
    expect(await (await context.request.post('/pay', { data: {} })).json()).toEqual({ subscription_status: 'active' })
    await resumed.reload()
    await expect(resumed.getByText(/1539/)).toBeVisible()
    await expect(resumed.getByText(full.targetDate)).toBeVisible()
    expect(await (await context.request.get('/result')).json()).toEqual(full)
    await isolated.reload()
    await expect(isolated.getByLabel('年龄')).toHaveValue('')
    await expect(isolated.getByText(/26\.63|1539/)).toHaveCount(0)
    expect((await other.request.post('/pay', { data: {} })).status()).toBe(409)
    expect((await other.request.get('/result')).status()).toBe(409)
    expect(await resumed.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  } finally {
    await other.close()
  }
})
