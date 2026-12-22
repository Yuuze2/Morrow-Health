import { NextResponse, type NextRequest } from 'next/server'
import { AppError, errors } from '../errors'
import { identify, type Actor } from '../session/service'

const headers = { 'Cache-Control': 'no-store' }

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers })
}

function failure(error: AppError) {
  const { code, message, field } = error
  return json({ code, message, field }, errors[code][0])
}

export function notFound() {
  return failure(new AppError('NOT_FOUND'))
}

export function disallow(allowed: string) {
  return () => {
    const response = failure(new AppError('METHOD_NOT_ALLOWED'))
    response.headers.set('Allow', allowed)
    return response
  }
}

export async function handle(action: () => Promise<Response>) {
  try {
    return await action()
  } catch (error) {
    if (error instanceof AppError) return failure(error)
    console.error('SERVICE_UNAVAILABLE', error instanceof Error ? error.name : 'UnknownError')
    return failure(new AppError('SERVICE_UNAVAILABLE'))
  }
}

export function checkRequest(req: NextRequest) {
  if (req.method !== 'GET') {
    const origin = req.headers.get('origin')
    if (req.headers.get('sec-fetch-site') === 'cross-site' ||
        (origin !== null && (origin === 'null' || origin !== process.env.APP_ORIGIN))) {
      throw new AppError('ORIGIN_REJECTED')
    }
  }
  const key = req.nextUrl.searchParams.keys().next()
  if (!key.done) throw new AppError('UNKNOWN_FIELD', key.value)
}

export function authenticated(req: NextRequest, action: (actor: Actor) => Promise<unknown>) {
  return handle(async () => {
    const actor = await identify(req.cookies.get('sessionId')?.value)
    if (!actor) throw new AppError('SESSION_REQUIRED')
    checkRequest(req)
    return json(await action(actor))
  })
}
