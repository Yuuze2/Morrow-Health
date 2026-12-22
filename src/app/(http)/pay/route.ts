import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { authenticated, disallow } from '@/server/http/adapter'
import { parseBody } from '@/server/http/input'
import { activate } from '@/server/subscription/service'

const payment = z.strictObject({})

export function POST(req: NextRequest) {
  return authenticated(req, async actor => {
    await parseBody(req, payment)
    return activate(actor)
  })
}

const reject = disallow('POST')
export { reject as GET, reject as PUT, reject as PATCH, reject as DELETE, reject as HEAD, reject as OPTIONS }
