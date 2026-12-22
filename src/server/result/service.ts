import 'server-only'
import type { AssessmentStatus, Prisma, SubscriptionStatus } from '@prisma/client'
import { resultDto } from '@/contracts/result'
import { AppError } from '../errors'
import { prisma } from '../infrastructure/prisma'
import type { Actor } from '../session/service'

type ResultRow = {
  assessment: AssessmentStatus
  subscription: SubscriptionStatus | null
  bmi: number | null
  calories: number | null
  target: string | null
}

export async function getResult(actor: Actor, db: Prisma.TransactionClient = prisma) {
  // 同一语句快照内核验归属、版本和权限。免费请求的两列明细不会离开数据库。
  const [row] = await db.$queryRaw<ResultRow[]>`
    SELECT a.status::text AS assessment, s.status::text AS subscription,
           r.bmi::float8 AS bmi,
           CASE WHEN s.status = 'active' THEN r.daily_calories END AS calories,
           CASE WHEN s.status = 'active' THEN to_char(r.target_date, 'YYYY-MM-DD') END AS target
    FROM assessments a
    LEFT JOIN subscriptions s ON s.user_id = a.user_id
    LEFT JOIN assessment_results r ON r.assessment_id = a.id AND r.source_revision = a.revision
      AND r.target_date BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'
    WHERE a.user_id = ${actor.userId}::uuid
  `
  if (!row) throw new AppError('SERVICE_UNAVAILABLE')
  if (row.assessment === 'draft') throw new AppError('ASSESSMENT_NOT_COMPLETED')
  if (row.assessment !== 'completed' || row.bmi === null) throw new AppError('SERVICE_UNAVAILABLE')

  if (row.subscription === 'inactive') {
    return resultDto.parse({ access: 'preview', bmi: row.bmi, upgradeMessage: '模拟支付后查看建议摄入量和目标日期' })
  }
  if (row.subscription !== 'active') throw new AppError('SERVICE_UNAVAILABLE')
  return resultDto.parse({ access: 'full', bmi: row.bmi, dailyCalories: row.calories, targetDate: row.target })
}
