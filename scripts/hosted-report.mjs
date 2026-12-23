import { chromium, expect } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import config from './hosted.config.mjs'
const baseURL = config.use.baseURL
const out = 'test-results/public-screens'
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
try {
  for (const width of [390, 1440]) {
    const ctx = await browser.newContext({
      baseURL,
      viewport: { width, height: width === 390 ? 844 : 900 },
      isMobile: width === 390,
      hasTouch: width === 390,
      reducedMotion: 'reduce',
    })
    let p = await ctx.newPage()
    ctx.setDefaultTimeout(65000)
    let calls = 0
    ctx.on('response', (response) => {
      const path = new URL(response.url()).pathname
      if (/^\/(assessment|sessions|pay|result)(\/|$)/.test(path)) console.log(response.status(), path)
    })
    const hook = () =>
      p.on('request', (r) => {
        if (new URL(r.url()).pathname === '/pay') calls++
      })
    const snap = async (name) => {
      await p.evaluate(() => document.fonts.ready)
      await p.waitForLoadState('networkidle')
      await p.screenshot({ path: out + '/' + name + '-' + width + '.png', fullPage: true })
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const check = (name) => p.getByLabel(name, { exact: true }).check()
    const fill = (name, n) => p.getByLabel(name).fill(n)
    const save = () => click('保存并继续')
    hook()
    await p.goto('/', { waitUntil: 'domcontentloaded' })
    await p.getByRole('button', { name: '开始测评' }).waitFor()
    await snap('home')
    await click('开始测评')
    await check('女')
    await fill('年龄', '34')
    await snap('first')
    await save()
    await check('减重')
    await fill('身高', '165')
    await fill('当前体重', '72.5')
    await fill('目标体重', '65')
    await snap('goal')
    await save()
    await p.getByLabel('从不', { exact: true }).waitFor()
    await p.close()
    p = await ctx.newPage()
    hook()
    await p.goto('/')
    await check('从不')
    await snap('habit')
    await save()
    await p.getByRole('button', { name: '确认提交' }).waitFor()
    await snap('check')
    await click('确认提交')
    await p.getByText(/26\.63/).waitFor()
    await snap('free')
    const preview = await (await ctx.request.get('/result')).json()
    expect(preview).toEqual({
      access: 'preview',
      bmi: 26.63,
      upgradeMessage: '模拟支付后查看建议摄入量和目标日期',
    })
    await click('解锁完整报告')
    await snap('dialog')
    await click('稍后再说')
    expect(calls).toBe(0)
    await click('解锁完整报告')
    await click('确认模拟支付')
    await p.getByText(/1539/).waitFor()
    await snap('paid')
    expect(calls).toBe(1)
    const full = await (await ctx.request.get('/result')).json()
    expect(full).toEqual({
      access: 'full',
      bmi: 26.63,
      dailyCalories: 1539,
      targetDate: expect.stringMatching(/^\d{4}-\d\d-\d\d$/),
    })
    expect(await (await ctx.request.post('/pay', { data: {} })).json()).toEqual({
      subscription_status: 'active',
    })
    await p.reload()
    await p.getByText(/1539/).waitFor()
    await snap('report')
    expect(await (await ctx.request.get('/result')).json()).toEqual(full)
    const [c] = (await ctx.cookies()).filter((c) => c.name === 'sessionId')
    expect(c.httpOnly && c.secure && c.sameSite === 'Lax').toBe(true)
    console.log(width, {
      preview,
      full,
      calls,
      secure: c.secure,
      httpOnly: c.httpOnly,
      sameSite: c.sameSite,
    })
    await ctx.close()
  }
} finally {
  await browser.close()
}
