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
  const significant = digits.replace(/0+$/, '')
  if (!significant) return 0
  const fraction = mantissa.split('.')[1]?.length ?? 0
  const places = fraction - Number(exponent) - (digits.length - significant.length)
  return places <= (key === 'weightKg' || key === 'targetWeightKg' ? 1 : 0) ? value : NaN
}

export async function readBody(req: Request, allowEmpty = false): Promise<unknown> {
  const raw = await req.text()
  if (!raw && allowEmpty) return {}
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AppError('INVALID_JSON')
  }
  try {
    return JSON.parse(raw, numberSource)
  } catch {
    throw new AppError('INVALID_JSON')
  }
}

export async function parseBody<T>(req: Request, schema: z.ZodType<T>, allowEmpty = false) {
  const parsed = schema.safeParse(await readBody(req, allowEmpty))
  if (parsed.success) return parsed.data
  const issue = invalid(parsed.error.issues[0])
  throw new AppError(issue.code, issue.field, issue.message)
}
