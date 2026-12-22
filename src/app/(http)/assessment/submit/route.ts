import type { NextRequest } from 'next/server'
import { submission } from '@/contracts/assessment'
import { submitAssessment } from '@/server/assessment/service'
import { authenticated, disallow } from '@/server/http/adapter'
import { parseBody } from '@/server/http/input'

export function POST(req: NextRequest) {
  return authenticated(req, async actor => {
    const { expectedRevision } = await parseBody(req, submission)
    return submitAssessment(actor, expectedRevision)
  })
}

const reject = disallow('POST')
export { reject as GET, reject as PUT, reject as PATCH, reject as DELETE, reject as HEAD, reject as OPTIONS }
