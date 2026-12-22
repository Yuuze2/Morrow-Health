import { validateAnswers } from '../../contracts/assessment.ts'

const sexOffset = { female: -161, male: 5 }
const activityTenths = { never: 12, monthly: 13, weekly: 15, daily: 17 }
const goalTenths = { lose: 9, maintain: 10 }

// 所有合法输入的分子和分母均为正的安全整数，恰好一半时进位。
function roundRatio(numerator: number, denominator: number) {
  return Math.floor((2 * numerator + denominator) / (2 * denominator))
}

export function prepareV1(input: unknown) {
  const check = validateAnswers(input)
  if (!check.ok) return check
  const { weightKg, targetWeightKg, heightCm, age, sex, exerciseFrequency, goal } = check.values
  const weight = weightKg * 10
  const target = targetWeightKg * 10

  function compute(instant: Date) {
    const bmi = roundRatio(100_000 * weight, heightCm ** 2) / 100
    // 基础值扩大 4 倍，两个系数各扩大 10 倍，在最后一步统一除以 400。
    const base = 4 * weight + 25 * heightCm - 20 * age + 4 * sexOffset[sex]
    const dailyCalories = roundRatio(base * activityTenths[exerciseFrequency] * goalTenths[goal], 400)
    const days = Math.ceil((weight - target) * 14 / 10)
    const date = new Date(instant.getTime())
    date.setUTCDate(date.getUTCDate() + days)
    return { bmi, dailyCalories, targetDate: date.toISOString().slice(0, 10) }
  }
  return { ok: true, compute } as const
}
