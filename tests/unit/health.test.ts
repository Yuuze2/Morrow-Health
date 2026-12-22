import { expect, test } from 'vitest'
import { prepareHealth } from '../../src/server/health/registry'
import { A, B, invalid, valid } from '../support/cases'

const a = { ...A[0], ...A[1], ...A[2] }
const b = { ...B[0], ...B[1], ...B[2] }
const instant = new Date('2026-12-22T12:00:00Z')

function calculate(input: unknown, time = instant) {
  const plan = prepareHealth(input)
  if (!plan.ok) throw new Error(plan.field)
  expect(plan.version).toBe('health-v1')
  return plan.compute(time)
}

test.each([
  [a, 26.63, 1539, '2027-04-06'],
  [b, 25, 2610, '2026-12-22'],
  [{ ...a, targetWeightKg: 72.4 }, 26.63, 1539, '2026-12-24'],
  [{ ...a, weightKg: 73 }, 26.81, 1545, '2027-04-13'],
  [{ ...a, heightCm: 200, weightKg: 74.1, targetWeightKg: 74 }, 18.53, 1793, '2026-12-24'],
  [{ ...a, heightCm: 160, goal: 'maintain', weightKg: 65, exerciseFrequency: 'weekly' }, 25.39, 1979, '2026-12-22'],
] as const)('TC-010A/011A/012A 固定样本与半入 %#', (input, bmi, dailyCalories, targetDate) => {
  expect(calculate(input)).toStrictEqual({ bmi, dailyCalories, targetDate })
})

test('TC-012A 保留传入时刻，按 UTC 跨过闰日和本地时区边界', () => {
  const when = new Date('2028-02-29T07:59:59+08:00')
  const input = Object.freeze({ ...a, targetWeightKg: 72.4 })
  expect(calculate(input, when).targetDate).toBe('2028-03-01')
  expect(calculate(b, when).targetDate).toBe('2028-02-28')
  expect(when.toISOString()).toBe('2028-02-28T23:59:59.000Z')
})

test.each(valid)('TC-003A/004A 算法接受合法边界 %#', ({ input }) => {
  const out = calculate({ ...a, ...input })
  expect(out.bmi).toBeGreaterThan(0)
  expect(Number.isSafeInteger(out.dailyCalories) && out.dailyCalories > 0).toBe(true)
  expect(Date.parse(out.targetDate)).toBeGreaterThanOrEqual(Date.parse('2026-12-22'))
})

const invalidAnswers = invalid.filter(c => c.label.startsWith('TC-002B') ||
  c.label.startsWith('TC-003') || c.label.startsWith('TC-004'))
test.each(invalidAnswers)('$label 算法独立拒绝 $field', ({ step, input, field }) => {
  const answers = Object.assign({}, ...A.map((group, i) => i + 1 === step ? input : group))
  delete answers.expectedRevision
  expect(prepareHealth(answers)).toMatchObject({ ok: false, field })
})

for (const field of ['age', 'heightCm', 'weightKg', 'targetWeightKg']) {
  test.each([NaN, Infinity, -Infinity])('TC-003C/010B/011B 非有限 ' + field + ' %#', value => {
    expect(prepareHealth({ ...a, [field]: value })).toMatchObject({ ok: false, field })
  })
}

test('拒绝不属于答案的元数据、未知版本和无效时刻', () => {
  expect(prepareHealth({ ...a, bmi: 1 })).toMatchObject({ ok: false, field: 'bmi' })
  expect(() => prepareHealth(a, 'unknown')).toThrow()
  expect(() => calculate(a, new Date(NaN))).toThrow()
})

test('缩放后碰巧得到整数的超精度输入仍须被拒绝', () => {
  const weightKg = 25.700000000000003
  expect(weightKg * 10).toBe(257)
  expect(prepareHealth({ ...a, heightCm: 100, weightKg, targetWeightKg: 25 }))
    .toMatchObject({ ok: false, field: 'weightKg' })
})

test('两列体重均接受全部 0.1 kg 合法刻度', () => {
  for (let units = 250; units <= 3000; units++) {
    const kg = units / 10
    expect(prepareHealth({ ...b, weightKg: kg, targetWeightKg: kg }).ok).toBe(true)
  }
})
