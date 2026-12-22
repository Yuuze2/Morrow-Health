import 'server-only'
import type { Assessment, Prisma } from '@prisma/client'
import { progress, receipt, submissionReceipt, type Answers, type SaveStep } from '@/contracts/assessment'
import { AppError } from '../errors'
import { prepareHealth } from '../health/registry'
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

// 重入和开通只核对关联，不读取指标。
async function requireResult(db: Prisma.TransactionClient, row: Pick<Assessment, 'id' | 'revision'>) {
  const result = await db.assessmentResult.findUnique({
    where: { assessmentId_sourceRevision: { assessmentId: row.id, sourceRevision: row.revision } },
    select: { assessmentId: true },
  })
  if (!result) throw new AppError('SERVICE_UNAVAILABLE')
}

export async function getProgress(actor: Actor) {
  const row = await load(actor, prisma)
  if (row.status === 'completed') await requireResult(prisma, row)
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

async function replay(tx: Prisma.TransactionClient, row: Assessment, expectedRevision: number) {
  if (row.status !== 'completed' || row.revision !== expectedRevision) throw new AppError('REVISION_CONFLICT')
  await requireResult(tx, row)
  return submissionReceipt.parse({ status: row.status, revision: row.revision })
}

export function submitAssessment(actor: Actor, expectedRevision: number) {
  return prisma.$transaction(async tx => {
    const row = await load(actor, tx)
    if (row.revision !== expectedRevision) throw new AppError('REVISION_CONFLICT')
    if (row.status === 'completed') return replay(tx, row, expectedRevision)
    if (nextStep(row) !== 'submit') throw new AppError('ASSESSMENT_INCOMPLETE')

    const plan = prepareHealth(answersOf(row))
    if (!plan.ok) throw new AppError(plan.code, plan.field, plan.message)

    // 与编辑竞争同一行。提交只冻结，不改变答案版本。
    const { count } = await tx.assessment.updateMany({
      where: { id: row.id, userId: actor.userId, status: 'draft', revision: expectedRevision },
      data: { status: 'completed' },
    })
    if (!count) return replay(tx, await load(actor, tx), expectedRevision)

    const generatedAt = new Date()
    const { bmi, dailyCalories, targetDate } = plan.compute(generatedAt)
    await tx.assessmentResult.create({
      data: {
        assessmentId: row.id, sourceRevision: row.revision, algorithmVersion: plan.version,
        generatedAt, bmi, dailyCalories, targetDate: new Date(targetDate + 'T00:00:00Z'),
      },
      select: { assessmentId: true },
    })
    return submissionReceipt.parse({ status: 'completed', revision: row.revision })
  }, { isolationLevel: 'ReadCommitted' })
}

export async function requireCompleted(actor: Actor, tx: Prisma.TransactionClient) {
  const row = await tx.assessment.findUnique({
    where: { userId: actor.userId },
    select: { id: true, revision: true, status: true },
  })
  if (!row) throw new AppError('SERVICE_UNAVAILABLE')
  if (row.status !== 'completed') throw new AppError('ASSESSMENT_NOT_COMPLETED')
  await requireResult(tx, row)
}
