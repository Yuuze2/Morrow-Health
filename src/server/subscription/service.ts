import 'server-only'
import { paymentReceipt } from '@/contracts/result'
import { requireCompleted } from '../assessment/service'
import { AppError } from '../errors'
import { prisma } from '../infrastructure/prisma'
import type { Actor } from '../session/service'

export function activate(actor: Actor) {
  return prisma.$transaction(async tx => {
    await requireCompleted(actor, tx)
    const count = await tx.$executeRaw`
      UPDATE subscriptions
      SET status = 'active', first_activated_at = COALESCE(first_activated_at, clock_timestamp())
      WHERE user_id = ${actor.userId}::uuid AND status = 'inactive'
    `
    // 并发胜方已开通时不再写行。零行也可能是订阅缺失，必须查证。
    if (count === 0) {
      const current = await tx.subscription.findUnique({
        where: { userId: actor.userId }, select: { status: true },
      })
      if (current?.status !== 'active') throw new AppError('SERVICE_UNAVAILABLE')
    }
    return paymentReceipt.parse({ subscription_status: 'active' })
  }, { isolationLevel: 'ReadCommitted' })
}
