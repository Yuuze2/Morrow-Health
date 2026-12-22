import type { NextRequest } from 'next/server'
import { authenticated, disallow } from '@/server/http/adapter'
import { getResult } from '@/server/result/service'

export function GET(req: NextRequest) {
  return authenticated(req, getResult)
}

const reject = disallow('GET')
export { reject as POST, reject as PUT, reject as PATCH, reject as DELETE, reject as HEAD, reject as OPTIONS }
