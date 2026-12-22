import { prepareHealth } from '../../src/server/health/registry.ts'

export function evaluate(answers, instant) {
  const plan = prepareHealth(answers)
  return plan.ok ? plan.compute(instant) : { field: plan.field }
}
