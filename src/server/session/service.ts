import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { Prisma } from '@prisma/client'
import { prisma } from '../infrastructure/prisma'

export type Actor = { readonly userId: string }
const digest = (token: string) => createHash('sha256').update(token).digest()

export async function identify(token?: string, db: Prisma.TransactionClient = prisma): Promise<Actor | null> {
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null
  return db.session.findUnique({
    where: { tokenHash: digest(token), revokedAt: null, expiresAt: { gt: new Date() } },
    select: { userId: true },
  })
}

export async function startSession(previous?: string) {
  const maxAge = Number(process.env.SESSION_TTL_SECONDS ?? 604800)
  if (!Number.isSafeInteger(maxAge) || maxAge <= 0) throw new Error('会话期限配置无效')
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(async tx => {
        if (await identify(previous, tx)) return null
        const token = randomBytes(32).toString('base64url')
        await tx.appUser.create({
          data: {
            sessions: { create: { tokenHash: digest(token), expiresAt: new Date(Date.now() + maxAge * 1000) } },
            assessment: { create: {} }, subscription: { create: {} },
          },
          select: { id: true },
        })
        return { token, maxAge }
      }, { isolationLevel: 'ReadCommitted' })
    } catch (error) {
      if (attempt > 0 || !(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error
    }
  }
}
