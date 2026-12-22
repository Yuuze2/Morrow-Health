import type { z } from 'zod'
import { invalid } from '@/contracts/assessment'
import { AppError } from '../errors'

// 先排除超出的十进制位，再交给 Zod 检查范围和类型。
// 例如 7250e-2 允许，72.50000000000000001 即使转成了 72.5 仍然拒绝。
function preciseNumber(key: string, value: number, source: unknown) {
  if (typeof source !== 'string' || !Number.isFinite(value)) return NaN
  const [mantissa, exponent = '0'] = source.split(/e/i)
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
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return parsed
  const fields = parsed as Record<string, unknown>
  if (!Object.values(fields).some(v => typeof v === 'number')) return fields

  // 语法已经验证。完整跳过字符串（包括转义引号），只给字符串外的数字加引号。
  // 第二次原生解析保留数字原文和键的转义规则，不用递归 reviver 遍历深层未知字段。
  const quoted = raw.replace(/"(?:[^"\\]|\\.)*"|-?\d[\d.eE+-]*/g,
    token => token.startsWith('"') ? token : '"' + token + '"')
  const sources: Record<string, unknown> = JSON.parse(quoted)
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value === 'number') fields[key] = preciseNumber(key, value, sources[key])
  }
  return fields
}

export async function parseBody<T>(req: Request, schema: z.ZodType<T>, allowEmpty = false) {
  const parsed = schema.safeParse(await readBody(req, allowEmpty))
  if (parsed.success) return parsed.data
  const issue = invalid(parsed.error.issues[0])
  throw new AppError(issue.code, issue.field, issue.message)
}
