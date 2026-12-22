import type { z } from 'zod'
import { invalid } from '@/contracts/assessment'
import { AppError } from '../errors'

// Node 24 的 reviver 提供数字原文。先排除超出的十进制位，再交给 Zod 检查范围和类型。
// 例如 7250e-2 允许，72.50000000000000001 即使转成了 72.5 仍然拒绝。
function numberSource(key: string, value: unknown, context?: { source?: string }) {
  if (typeof value !== 'number') return value
  if (!context?.source || !Number.isFinite(value)) return NaN
  const [mantissa, exponent = '0'] = context.source.split(/e/i)
  const digits = mantissa.replace('.', '').replace(/^-/, '')
  let end = digits.length
  while (end && digits[end - 1] === '0') end--
  if (!end) return 0
  const fraction = mantissa.split('.')[1]?.length ?? 0
  const places = fraction - Number(exponent) - (digits.length - end)
  return places <= (key === 'weightKg' || key === 'targetWeightKg' ? 1 : 0) ? value : NaN
}

const maxBytes = 16 * 1024

async function readLimitedText(req: Request) {
  if (Number(req.headers.get('content-length')) > maxBytes) throw new AppError('PAYLOAD_TOO_LARGE')
  if (!req.body) return ''
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        void reader.cancel().catch(() => {})
        throw new AppError('PAYLOAD_TOO_LARGE')
      }
      if (value.byteLength) chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size))
  } catch (error) {
    if (error instanceof TypeError) throw new AppError('INVALID_JSON')
    throw error
  }
}

export async function readBody(req: Request, allowEmpty = false): Promise<unknown> {
  const raw = await readLimitedText(req)
  if (!raw && allowEmpty) return {}
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AppError('INVALID_JSON')
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    if (error instanceof SyntaxError) throw new AppError('INVALID_JSON')
    throw error
  }
  // 所有写接口都只允许一层标量。非法结构直接交给严格 schema 定位，
  // 避免 reviver 递归访问深层子树。所有可能通过校验的数字仍按原文检查。
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return parsed
  const values = Object.values(parsed)
  if (values.some(v => v !== null && typeof v === 'object')) return parsed
  return values.some(v => typeof v === 'number') ? JSON.parse(raw, numberSource) : parsed
}

export async function parseBody<T>(req: Request, schema: z.ZodType<T>, allowEmpty = false) {
  const parsed = schema.safeParse(await readBody(req, allowEmpty))
  if (parsed.success) return parsed.data
  const issue = invalid(parsed.error.issues[0])
  throw new AppError(issue.code, issue.field, issue.message)
}
