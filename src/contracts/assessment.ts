import { z } from 'zod'

const weight = z.number().min(25).max(300).refine(kg => {
  const units = kg * 10
  return Number.isInteger(units) && units / 10 === kg
}, '体重最多保留一位小数')
const revision = z.int().nonnegative()
const basic = { sex: z.enum(['female', 'male']), age: z.int().min(18).max(99) }
const body = {
  goal: z.enum(['lose', 'maintain']),
  heightCm: z.int().min(90).max(243),
  weightKg: weight,
  targetWeightKg: weight,
}
const activity = { exerciseFrequency: z.enum(['never', 'monthly', 'weekly', 'daily']) }
const first = z.strictObject({ ...basic, expectedRevision: revision })
const bodyFields = z.strictObject(body)
function validateGoal(values: z.infer<typeof bodyFields>, ctx: z.RefinementCtx) {
  const { goal, heightCm, weightKg, targetWeightKg } = values
  const current = weightKg * 10
  const target = targetWeightKg * 10
  const issue = (message: string) => ctx.addIssue({ code: 'custom', path: ['targetWeightKg'], message })
  if (goal === 'maintain') {
    if (target !== current) issue('维持体重时，目标体重须等于当前体重')
  } else if (target >= current) {
    issue('目标体重须低于当前体重')
  } else if (2000 * target < 37 * heightCm ** 2) {
    // 用 0.1 kg 与 cm 直接比较未舍入的目标 BMI。
    issue('目标体重过低，目标 BMI 须达到 18.5')
  }
}
const second = bodyFields.extend({ expectedRevision: revision }).superRefine(validateGoal)
const third = z.strictObject({ ...activity, expectedRevision: revision })

const messages: Record<string, string> = {
  sex: '请选择性别', age: '年龄应为 18 至 99 的整数', goal: '请选择目标',
  heightCm: '身高应为 90 至 243 的整数',
  weightKg: '当前体重应为 25 至 300 kg，最多一位小数',
  targetWeightKg: '目标体重应为 25 至 300 kg，最多一位小数',
  exerciseFrequency: '请选择运动频率', expectedRevision: '版本须为非负安全整数',
  body: '请提交 JSON 对象',
}

export function invalid(issue: z.core.$ZodIssue) {
  if (issue.code === 'unrecognized_keys') {
    return { ok: false, code: 'UNKNOWN_FIELD', field: issue.keys[0], message: '请求中包含未允许的字段' } as const
  }
  const field = String(issue.path[0] ?? 'body')
  const message = issue.code === 'custom' ? issue.message : messages[field]
  return { ok: false, code: 'INVALID_FIELD', field, message } as const
}

function validate<S extends 1 | 2 | 3, T extends { expectedRevision: number }>(
  step: S, schema: z.ZodType<T>, input: unknown,
) {
  const result = schema.safeParse(input)
  if (!result.success) return invalid(result.error.issues[0])
  const { expectedRevision, ...values } = result.data
  return { ok: true, step, expectedRevision, values } as const
}

export function validateStep(step: number, input: unknown) {
  switch (step) {
    case 1: return validate(1, first, input)
    case 2: return validate(2, second, input)
    case 3: return validate(3, third, input)
    default: throw new RangeError('未知测评步骤')
  }
}

export type SaveStep = Extract<ReturnType<typeof validateStep>, { ok: true }>
export type Step = SaveStep['step']
export const fields = {
  1: ['sex', 'age'],
  2: ['goal', 'heightCm', 'weightKg', 'targetWeightKg'],
  3: ['exerciseFrequency'],
} as const
const answerFields = z.strictObject({ ...basic, ...body, ...activity })
const answers = answerFields.partial()
const complete = answerFields.superRefine(validateGoal)

export function validateAnswers(input: unknown) {
  const result = complete.safeParse(input)
  if (!result.success) return invalid(result.error.issues[0])
  return { ok: true, values: result.data } as const
}

export type Answers = z.infer<typeof answers>
export const submission = z.strictObject({ expectedRevision: revision })
export const submissionReceipt = z.strictObject({ status: z.literal('completed'), revision })
export const receipt = z.strictObject({
  nextStep: z.literal([1, 2, 3, 'submit']),
  revision,
})
export const progress = z.strictObject({
  answers, revision, status: z.enum(['draft', 'completed']),
  nextStep: z.literal([1, 2, 3, 'submit', 'result']),
})
export type Progress = z.infer<typeof progress>
export const errorBody = z.strictObject({ code: z.string(), message: z.string(), field: z.string().optional() })
