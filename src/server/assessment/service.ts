import 'server-only'
import type { Assessment, Prisma } from '@prisma/client'
import { progress, receipt, type Answers, type SaveStep } from '@/contracts/assessment'
import { AppError } from '../errors'
import { prisma } from '../infrastructure/prisma'
import type { Actor } from '../session/service'

function nextStep(row: Assessment) {
  if (row.status === 'completed') return 'result'
  if (row.sex === null) return 1
  if (row.goal === null) return 2
  if (row.exerciseFrequency === null) return 3
  return 'submit'
}

function answersOf(row: Assessment): Answers {
  const answers: Answers = {}
  if (row.sex !== null && row.age !== null) {
    answers.sex = row.sex
    answers.age = row.age
  }
  if (row.goal !== null && row.heightCm !== null && row.weight100g !== null && row.targetWeight100g !== null) {
    answers.goal = row.goal
    answers.heightCm = row.heightCm
    answers.weightKg = row.weight100g / 10
    answers.targetWeightKg = row.targetWeight100g / 10
  }
  if (row.exerciseFrequency !== null) answers.exerciseFrequency = row.exerciseFrequency
  return answers
}

async function load(actor: Actor, db: Prisma.TransactionClient) {
  const row = await db.assessment.findUnique({ where: { userId: actor.userId } })
  if (!row) throw new AppError('SERVICE_UNAVAILABLE')
  return row
}

export async function getProgress(actor: Actor) {
  const row = await load(actor, prisma)
  if (row.status === 'completed') {
    // 只确认关联存在，恢复接口不读取任何计算指标。
    const result = await prisma.assessmentResult.findUnique({
      where: { assessmentId_sourceRevision: { assessmentId: row.id, sourceRevision: row.revision } },
      select: { assessmentId: true },
    })
    if (!result) throw new AppError('SERVICE_UNAVAILABLE')
  }
  return progress.parse({
    answers: answersOf(row), nextStep: nextStep(row), revision: row.revision, status: row.status,
  })
}

function columns(command: SaveStep) {
  if (command.step !== 2) return command.values
  const { goal, heightCm, weightKg, targetWeightKg } = command.values
  return { goal, heightCm, weight100g: weightKg * 10, targetWeight100g: targetWeightKg * 10 }
}

function checkDraft(row: Assessment, step: SaveStep['step']) {
  const next = nextStep(row)
  if (next === 'result') throw new AppError('ASSESSMENT_FROZEN')
  if (typeof next === 'number' && step > next) throw new AppError('STEP_OUT_OF_ORDER')
}

function saved(row: Assessment) {
  return receipt.parse({ nextStep: nextStep(row), revision: row.revision })
}

export function saveStep(actor: Actor, command: SaveStep) {
  const changes = columns(command)
  const same = (row: Assessment) => Object.entries(changes)
    .every(([key, value]) => row[key as keyof Assessment] === value)

  return prisma.$transaction(async tx => {
    const row = await load(actor, tx)
    checkDraft(row, command.step)
    if (same(row)) return saved(row)
    if (row.revision !== command.expectedRevision) throw new AppError('REVISION_CONFLICT')

    // 完成测评不会增加 revision，因此还必须同时限定 draft。
    const { count } = await tx.assessment.updateMany({
      where: { id: row.id, userId: actor.userId, status: 'draft', revision: command.expectedRevision },
      data: { ...changes, revision: { increment: 1 } },
    })
    const latest = await load(actor, tx)
    if (count === 0) {
      // ReadCommitted 下新语句可见胜方。只确认相同内容，不用新版本代替用户重试。
      checkDraft(latest, command.step)
      if (!same(latest)) throw new AppError('REVISION_CONFLICT')
    }
    return saved(latest)
  }, { isolationLevel: 'ReadCommitted' })
}
