import { z } from 'zod'

const bmi = z.number().positive().lt(1000)
export const resultDto = z.discriminatedUnion('access', [
  z.strictObject({ access: z.literal('preview'), bmi, upgradeMessage: z.string().min(1) }),
  z.strictObject({ access: z.literal('full'), bmi, dailyCalories: z.int().positive(), targetDate: z.iso.date() }),
])
export type Result = z.infer<typeof resultDto>

export const paymentReceipt = z.strictObject({ subscription_status: z.literal('active') })
