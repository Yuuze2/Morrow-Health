import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { AppError } from '@/server/errors'
import { checkRequest, disallow, handle, json } from '@/server/http/adapter'
import { readBody } from '@/server/http/input'
import { startSession } from '@/server/session/service'

export function POST(req: NextRequest) {
  return handle(async () => {
    checkRequest(req)
    const parsed = z.strictObject({}).safeParse(await readBody(req, true))
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      if (issue.code === 'unrecognized_keys') throw new AppError('UNKNOWN_FIELD', issue.keys[0])
      throw new AppError('INVALID_FIELD', 'body')
    }
    const session = await startSession(req.cookies.get('sessionId')?.value)
    if (!session) return json({})
    const response = json({}, 201)
    response.cookies.set('sessionId', session.token, {
      httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: session.maxAge,
    })
    return response
  })
}

const reject = disallow('POST')
export { reject as GET, reject as PUT, reject as PATCH, reject as DELETE, reject as HEAD, reject as OPTIONS }
