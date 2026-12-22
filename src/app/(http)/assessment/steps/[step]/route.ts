import type { NextRequest } from 'next/server'
import { validateStep } from '@/contracts/assessment'
import { saveStep } from '@/server/assessment/service'
import { AppError } from '@/server/errors'
import { authenticated, disallow, notFound } from '@/server/http/adapter'
import { readBody } from '@/server/http/input'

type Context = { params: Promise<{ step: string }> }

async function route(req: NextRequest, { params }: Context) {
  const { step } = await params
  if (!/^[123]$/.test(step)) return notFound()
  if (req.method !== 'PUT') return disallow('PUT')()
  return authenticated(req, async actor => {
    const command = validateStep(Number(step), await readBody(req))
    if (!command.ok) throw new AppError(command.code, command.field, command.message)
    return saveStep(actor, command)
  })
}

export { route as PUT, route as GET, route as POST, route as PATCH, route as DELETE, route as HEAD, route as OPTIONS }
