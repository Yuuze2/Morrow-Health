import { expect, test } from 'vitest'
import { validateStep } from '../../src/contracts/assessment'
import { invalid, valid, A } from '../support/cases'

test.each(invalid)('$label 第 $step 步 $field', ({ step, input, field, code }) => {
  expect(validateStep(step, input)).toMatchObject({ ok: false, field, code })
})
test.each(valid)('TC-003A/004A/002A 合法边界和枚举 %#', ({ step, input }) => {
  expect(validateStep(step, { ...input, expectedRevision: step - 1 })).toMatchObject({ ok: true })
})
for (const field of ['age', 'heightCm', 'weightKg', 'targetWeightKg']) {
  test.each([NaN, Infinity, -Infinity])('TC-003C ' + field + ' 非有限值 %#', value => {
    const step = field === 'age' ? 1 : 2
    expect(validateStep(step, { ...A[step - 1], [field]: value, expectedRevision: step - 1 }))
      .toMatchObject({ ok: false, field })
  })
}
