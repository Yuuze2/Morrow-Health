import 'server-only'
import { paymentReceipt } from '@/contracts/result'
import { AppError } from '../errors'
import { prisma } from '../infrastructure/prisma'
import { getResult } from '../result/service'
import type { Actor } from '../session/service'

export function activate(actor: Actor) {
  return prisma.$transaction(async tx => {
    // 复用 GET 的归属、完成状态、结果版本和日期检查。重放也要能读到完整 DTO。
    const current = await getResult(actor, tx)
    if (current.access === 'preview') {
      await tx.$executeRaw`
        UPDATE subscriptions
        SET status = 'active', first_activated_at = COALESCE(first_activated_at, clock_timestamp())
        WHERE user_id = ${actor.userId}::uuid AND status = 'inactive'
      `
      // 同时覆盖自己写入和并发请求先开通两种情况。无法交付就回滚整笔事务。
      const confirmed = await getResult(actor, tx)
      if (confirmed.access !== 'full') throw new AppError('SERVICE_UNAVAILABLE')
    }
    return paymentReceipt.parse({ subscription_status: 'active' })
  }, { isolationLevel: 'ReadCommitted' })
}
