import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import {
  A,
  base,
  Blocked,
  Mismatch,
  check,
  equal,
  setup,
  snapshot,
  state,
  verify,
  activated,
  unchanged,
  owner,
  assertDraft,
  userRows,
  writes,
  paid,
  summary,
  full,
  request,
  receipt,
  save,
  body,
  changed,
} from './support.mjs'

const button = (p, name) => p.getByRole('button', { name })
const visible = async (locator, label) => {
  try {
    await locator.first().waitFor({ state: 'visible', timeout: 3500 })
  } catch {
    throw new Mismatch('界面未出现预期的' + label)
  }
}
async function input1(p) {
  await p.getByLabel('女', { exact: true }).check()
  await p.getByLabel('年龄').fill('34')
}
async function input2(p, target = '65') {
  await p.getByLabel('减重', { exact: true }).check()
  await p.getByLabel('身高').fill('165')
  await p.getByLabel('当前体重').fill('72.5')
  await p.getByLabel('目标体重').fill(target)
}
async function api(p, path, action, status, expected) {
  const [r] = await Promise.all([p.waitForResponse((x) => new URL(x.url()).pathname === path), action()])
  verify(
    {
      op: r.request().method() + ' ' + path,
      status: r.status(),
      text: await r.text(),
      headers: new Headers(r.headers()),
    },
    status,
    expected,
  )
}
const clickSave = (p) => button(p, '保存并继续').click()
async function open(browser, token) {
  const ctx = await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 } })
  ctx.setDefaultTimeout(4500)
  if (token)
    await ctx.addCookies([
      { name: 'sessionId', value: token, url: base, secure: true, httpOnly: true, sameSite: 'Lax' },
    ])
  return ctx.newPage()
}
async function flow(browser, a, id) {
  const p = await open(browser, a.token)
  const calls = []
  p.on('request', (r) => calls.push(new URL(r.url()).pathname))
  const error = {
    status: 503,
    headers: { 'cache-control': 'no-store' },
    json: { code: 'SERVICE_UNAVAILABLE', message: '请稍后重试' },
  }
  if (id === 'B003') await p.route('**/assessment', (r) => r.fulfill(error), { times: 1 })
  if (id === 'B001') {
    await p.goto('/')
    await visible(button(p, '开始测评'), '开始入口')
    const text = await p.locator('body').innerText()
    check(/虚构|模拟数据/.test(text) && /用于|用来|用途|估算|计算/.test(text), '入口缺少虚构提示或数据用途')
    await api(p, '/sessions', () => button(p, '开始测评').click(), 201, {})
    await input1(p)
    await api(p, '/assessment/steps/1', () => clickSave(p), 200, receipt(1))
    await input2(p)
    await api(p, '/assessment/steps/2', () => clickSave(p), 200, receipt(2))
    await visible(p.getByLabel('从不', { exact: true }), '第三步')
    const [cookie] = (await p.context().cookies()).filter((x) => x.name === 'sessionId')
    check(cookie?.expires > Date.now() / 1000 && cookie.secure && cookie.httpOnly, '会话不持久')
    const who = await owner(cookie.value)
    await p.context().close()
    const restored = await open(browser, cookie.value)
    await api(restored, '/assessment', () => restored.goto('/'), 200, state(2))
    await visible(restored.getByLabel('从不', { exact: true }), '重入第三步')
    await button(restored, '返回').click()
    check((await restored.getByLabel('当前体重').inputValue()) === '72.5', '恢复丢失小数')
    assertDraft(userRows(await snapshot(), who)[2], state(2))
    return
  }
  if (id === 'B003') {
    await api(p, '/assessment', () => p.goto('/'), 503, 'SERVICE_UNAVAILABLE')
    await api(p, '/assessment', () => button(p, '重试恢复').click(), 200, state(2))
    await visible(p.getByLabel('从不', { exact: true }), '恢复第三步')
    check(!calls.includes('/sessions'), '恢复时新建账户')
    return unchanged(a.before)
  }
  if (id === 'B004' || id === 'B005') {
    const probe = await fetch(base + '/result', { headers: { cookie: 'sessionId=' + a.token } })
    if (probe.status === 404) throw new Blocked('GET /result 返回 404，无法进入付费界面')
    await api(p, '/result', () => p.goto('/'), 200, summary())
    const unlock = button(p, /解锁|模拟支付/).first()
    const confirm = button(p, /确认.*支付|确认.*开通/)
    await unlock.click()
    await visible(confirm, '模拟支付确认')
    if (id === 'B004') {
      await button(p, /关闭|稍后|取消/)
        .first()
        .click()
      check(!calls.includes('/pay'), '关窗触发了支付')
      await unchanged(a.before)
      await unlock.click()
    } else {
      await p.route('**/pay', (r) => r.fulfill(error), { times: 1 })
      await api(
        p,
        '/result',
        () => api(p, '/pay', () => confirm.click(), 503, 'SERVICE_UNAVAILABLE'),
        200,
        summary(),
      )
      check(!/1539|2027-04-06/.test(await p.locator('body').innerText()), '失败后错误解锁')
      await unchanged(a.before)
      if (!(await confirm.isVisible())) await unlock.click()
    }
    await api(p, '/result', () => api(p, '/pay', () => confirm.click(), 200, paid), 200, full())
    await visible(p.getByText(/1539/), '摄入量')
    await api(p, '/result', () => p.reload(), 200, full())
    await visible(p.getByText(/2027-04-06/), '付费日期')
    equal(calls.filter((x) => x === '/pay').length, id === 'B004' ? 1 : 2, '支付请求次数')
    await activated(a)
    return equal(await writes(), ['subscriptions UPDATE'], '实际激活次数')
  }
  await api(p, '/assessment', () => p.goto('/'), 200, a.view)
  if (id === 'B002') {
    await input1(p)
    await p.context().setOffline(true)
    await clickSave(p)
    await visible(p.getByText(/待确认/), '待确认反馈')
    check((await p.getByLabel('年龄').inputValue()) === '34', '断网丢失输入')
    await unchanged(a.before)
    await p.context().setOffline(false)
    await api(p, '/assessment', () => button(p, '重新核对').click(), 200, state(0))
    await api(p, '/assessment/steps/1', () => clickSave(p), 200, receipt(1))
    await visible(p.getByLabel('身高'), '第二步')
    return changed(a, state(1))
  }
  if (id === 'B007') {
    const replies = []
    p.on('response', (r) => {
      if (r.url().endsWith('/assessment/steps/2')) replies.push(r)
    })
    await input2(p, '75')
    await clickSave(p)
    await visible(p.locator('[aria-invalid=true]'), '字段校验反馈')
    equal(await p.getByLabel('目标体重').getAttribute('aria-invalid'), 'true', '未定位目标体重')
    for (const r of replies)
      verify(
        { op: save(2), status: r.status(), text: await r.text(), headers: new Headers(r.headers()) },
        422,
        'INVALID_FIELD targetWeightKg',
      )
    return unchanged(a.before)
  }
  if (id !== 'B006') throw new Error('未知浏览器用例')
  await visible(button(p, '修改身体与目标'), '修改入口')
  const text = await p.locator('body').innerText()
  for (const value of ['女', '34', '减重', '165', '72.5', '65', '从不', 'cm', 'kg'])
    check(text.includes(value), '核对页缺少 ' + value)
  await button(p, '修改身体与目标').click()
  await p.getByLabel('当前体重').fill('73')
  await request(save(2), a.token, body(2, { ...A, weightKg: 74 }, 3), 200, receipt(4, 'submit'))
  const s = await changed(a, state(3, { ...A, weightKg: 74 }, 4))
  await api(p, '/assessment/steps/2', () => clickSave(p), 409, 'REVISION_CONFLICT')
  await visible(p.getByText(/版本冲突/), '冲突反馈')
  check(
    !(await button(p, /提交测评|确认提交/)
      .and(p.locator(':enabled'))
      .count()),
    '过期表单可提交',
  )
  await unchanged(s)
  await api(p, '/assessment/steps/2', () => button(p, '确认保存我的修改').click(), 200, receipt(5, 'submit'))
  await visible(p.getByText('73 kg', { exact: true }), '新摘要')
  await changed(a, state(3, { ...A, weightKg: 73 }, 5), s)
}
export async function run(c) {
  const a = await setup(c.pre)
  const installedChrome = process.platform === 'darwin' && existsSync('/Applications/Google Chrome.app')
  const channel = process.env.CHROME_CHANNEL || (installedChrome ? 'chrome' : undefined)
  const browser = await chromium.launch({ channel })
  try {
    await flow(browser, a, c.id)
  } catch (e) {
    if (e.name === 'TimeoutError') throw new Mismatch('等待页面操作或 API 响应超时')
    throw e
  } finally {
    await browser.close()
  }
}
