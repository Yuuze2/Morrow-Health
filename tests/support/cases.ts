export const basic = { sex: 'female', age: 34 }
export const body = { goal: 'lose', heightCm: 165, weightKg: 72.5, targetWeightKg: 65 }
export const activity = { exerciseFrequency: 'never' }
export const maintain = { goal: 'maintain', heightCm: 180, weightKg: 81, targetWeightKg: 81 }
export const A = [basic, body, activity] as const
export const B = [{ sex: 'male', age: 40 }, maintain, { exerciseFrequency: 'weekly' }] as const
export const next = [1, 2, 3, 'submit'] as const

interface InvalidCase {
  label: string
  step: number
  input: Record<string, unknown>
  field: string
  code: 'INVALID_FIELD' | 'UNKNOWN_FIELD'
}
export const invalid: InvalidCase[] = []
function reject(label: string, step: number, field: string, value: unknown, unknown = false) {
  const input: Record<string, unknown> = { ...A[step - 1], expectedRevision: step - 1, [field]: value }
  if (value === undefined) delete input[field]
  invalid.push({ label, step, field, input, code: unknown ? 'UNKNOWN_FIELD' : 'INVALID_FIELD' })
}

for (const [i, group] of A.entries()) {
  for (const [field, sample] of Object.entries(group)) {
    for (const [name, value] of Object.entries({ missing: undefined, null: null, empty: '' })) {
      reject('TC-002B ' + name, i + 1, field, value)
    }
    if (typeof sample === 'string') {
      reject('TC-002B enum', i + 1, field, 'other')
      continue
    }
    const bounds = field === 'age' ? [17, 100, 34.5] :
      field === 'heightCm' ? [89, 244, 165.5] : [24.9, 300.1, 72.55]
    for (const [j, value] of [...bounds, 0, -1, 1e99].entries()) reject('TC-003B #' + j, i + 1, field, value)
    for (const [j, value] of ['72.5', '72kg', true, [], {}, 'NaN', 'Infinity'].entries()) {
      reject('TC-003C #' + j, i + 1, field, value)
    }
  }
}
for (const [i, value] of [undefined, -1, 1.5, '0', null, Number.MAX_SAFE_INTEGER + 1].entries()) {
  reject('TC-002C #' + i, 1, 'expectedRevision', value)
}
for (const field of ['heightCm', 'other', 'order', 'userId', 'sessionId', 'isMember', 'subscription_status', 'bmi', 'dailyCalories', 'targetDate', '__proto__']) {
  reject('TC-002C/014B', 1, field, 'extra', true)
}
for (const [i, values] of [
  { ...body, heightCm: 200, weightKg: 80, targetWeightKg: 73.9 },
  { ...body, targetWeightKg: 42 },
  { ...body, targetWeightKg: 72.5 }, { ...body, targetWeightKg: 75 },
  { ...maintain, targetWeightKg: 80 }, { ...maintain, targetWeightKg: 82 },
].entries()) {
  invalid.push({ label: 'TC-004A/B #' + i, step: 2, field: 'targetWeightKg', code: 'INVALID_FIELD',
    input: { ...values, expectedRevision: 1 } })
}

export const valid = [
  { step: 1, input: { ...basic, age: 18 } },
  { step: 1, input: { ...basic, age: 99 } },
  ...[[90, 30], [243, 120], [110, 25], [200, 300]].map(([heightCm, weightKg]) => ({
    step: 2, input: { goal: 'maintain', heightCm, weightKg, targetWeightKg: weightKg },
  })),
  { step: 2, input: { ...body, heightCm: 200, weightKg: 80, targetWeightKg: 74 } },
  ...['never', 'monthly', 'weekly', 'daily'].map(exerciseFrequency => ({ step: 3, input: { exerciseFrequency } })),
]
