import { afterAll, expect, test } from 'vitest'
import { db, fixture, snapshot } from '../support/db'

afterAll(() => db.end())

const limit = 16 * 1024
const nested = '['.repeat(3500) + '0' + ']'.repeat(3500)
const valid = '{"sex":"female","age":34,"expectedRevision":0}'
const deep = valid.slice(0, -1) + ',"extra":' + nested + '}'

async function send(cookie: string, body: BodyInit, path = '/assessment/steps/1') {
  const options: RequestInit & { duplex: 'half' } = {
    method: path.includes('/steps/') ? 'PUT' : 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body, duplex: 'half', signal: AbortSignal.timeout(10000),
  }
  const response = await fetch(process.env.APP_ORIGIN + path, options)
  expect(response.headers.get('cache-control')).toContain('no-store')
  expect(response.headers.get('content-type')).toContain('application/json')
  return { status: response.status, data: await response.json() }
}

test.each([
  [deep, 422, 'UNKNOWN_FIELD', 'extra'],
  [deep.slice(0, -1), 400, 'INVALID_JSON', undefined],
  [nested, 422, 'INVALID_FIELD', 'body'],
  [valid.replace('34', nested), 422, 'INVALID_FIELD', 'age'],
  [valid.replace('34', '{"child":'.repeat(1500) + '0' + '}'.repeat(1500)), 422, 'INVALID_FIELD', 'age'],
  [valid.replace('34', '34.00000000000000001'), 422, 'INVALID_FIELD', 'age'],
  [deep.replace('34', '34.00000000000000001'), 422, 'INVALID_FIELD', 'age'],
  [deep.replace('":0', '":1e-400'), 422, 'INVALID_FIELD', 'expectedRevision'],
  [valid.replace('34', '"34.00000000000000001"'), 422, 'INVALID_FIELD', 'age'],
  [valid.slice(0, -1) + ',"extra":' + JSON.stringify('34\\\\"12 ]} 1e-400') + '}', 422, 'UNKNOWN_FIELD', 'extra'],
  [valid.replace('"age":34', '"a\\u0067e":34.00000000000000001'), 422, 'INVALID_FIELD', 'age'],
  [valid.replace('":0', '":1e-400'), 422, 'INVALID_FIELD', 'expectedRevision'],
  [valid.padEnd(limit + 1), 413, 'PAYLOAD_TOO_LARGE', undefined],
] as const)('X11 JSON 分类与原文精度 %#', async (body, status, code, field) => {
  const { id, cookie } = await fixture()
  const before = await snapshot(id)
  expect(await send(cookie, body)).toStrictEqual({
    status, data: { code, message: expect.stringMatching(/\S/), ...(field ? { field } : {}) },
  })
  expect(await snapshot(id)).toEqual(before)
})

test('X11 每个写入口按 UTF-8 字节限制，含多字节字符，认证仍优先', async () => {
  const { id, cookie } = await fixture()
  const before = await snapshot(id)
  const sample = '{"名":1}'
  const atLimit = sample + ' '.repeat(limit - Buffer.byteLength(sample))
  const over = atLimit + ' '
  expect(over.length).toBeLessThan(limit)
  expect((await send('', over)).status).toBe(401)
  expect(await send(cookie, atLimit, '/sessions')).toMatchObject({
    status: 422, data: { code: 'UNKNOWN_FIELD', field: '名' },
  })
  for (const path of ['/sessions', '/assessment/steps/1', '/assessment/submit', '/pay']) {
    expect(await send(cookie, over, path)).toStrictEqual({
      status: 413, data: { code: 'PAYLOAD_TOO_LARGE', message: expect.stringMatching(/\S/) },
    })
  }
  expect(await snapshot(id)).toEqual(before)
})

test('X11 分块正文无 Content-Length 也计入上限，达到上限仍能保存', async () => {
  const { id, cookie } = await fixture()
  const before = await snapshot(id)
  const chunks = (size: number) => new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(Buffer.from(valid))
      controller.enqueue(Buffer.alloc(size - valid.length, 32))
      controller.close()
    },
  })
  expect(await send(cookie, chunks(limit + 1))).toMatchObject({ status: 413, data: { code: 'PAYLOAD_TOO_LARGE' } })
  expect(await snapshot(id)).toEqual(before)
  expect(await send(cookie, chunks(limit))).toStrictEqual({ status: 200, data: { revision: 1, nextStep: 2 } })
})

test('X11 非 UTF-8 字节不能作为替换字符进入字段校验', async () => {
  const { id, cookie } = await fixture()
  const before = await snapshot(id)
  const body = Buffer.concat([Buffer.from('{"extra":"'), Buffer.from([0xff]), Buffer.from('"}')])
  expect(await send(cookie, body)).toStrictEqual({
    status: 400, data: { code: 'INVALID_JSON', message: expect.stringMatching(/\S/) },
  })
  expect(await snapshot(id)).toEqual(before)
})
