import { z } from 'zod'
import { prepareV1 } from './v1.ts'

const algorithms = new Map([['health-v1', prepareV1]])
const currentVersion = 'health-v1'
const output = z.strictObject({
  bmi: z.number().positive().lt(1000),
  dailyCalories: z.int().positive(),
  targetDate: z.iso.date(),
})

// 先校验整份答案。只有赢得提交的请求才从外部传入一次生成时刻。
export function prepareHealth(input: unknown, version = currentVersion) {
  const prepare = algorithms.get(version)
  if (!prepare) throw new Error('算法版本未注册')
  const plan = prepare(input)
  if (!plan.ok) return plan
  return {
    ok: true, version,
    compute: (instant: Date) => output.parse(plan.compute(instant)),
  } as const
}
