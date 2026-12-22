import type { NextRequest } from 'next/server'
import { authenticated, disallow } from '@/server/http/adapter'
import { getProgress } from '@/server/assessment/service'

export function GET(req: NextRequest) {
  return authenticated(req, getProgress)
}

const reject = disallow('GET')
export { reject as POST, reject as PUT, reject as PATCH, reject as DELETE, reject as HEAD, reject as OPTIONS }
