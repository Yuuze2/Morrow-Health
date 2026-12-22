import { paymentReceipt, resultDto } from '@/contracts/result'
import { errorBody, progress, receipt, submissionReceipt, type SaveStep } from '@/contracts/assessment'

export class ApiFailure extends Error {
  constructor(readonly code: string, message: string, readonly field?: string) {
    super(message)
  }
}

async function request(path: string, method = 'GET', body?: object): Promise<unknown> {
  const response = await fetch(path, {
    method, cache: 'no-store', signal: AbortSignal.timeout(10000),
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body && JSON.stringify(body),
  })
  const data: unknown = await response.json()
  if (!response.ok) {
    const { code, message, field } = errorBody.parse(data)
    throw new ApiFailure(code, message, field)
  }
  return data
}

export function start() {
  return request('/sessions', 'POST', {})
}
export async function read() {
  return progress.parse(await request('/assessment'))
}
export async function save(command: SaveStep) {
  return receipt.parse(await request('/assessment/steps/' + command.step, 'PUT', {
    ...command.values, expectedRevision: command.expectedRevision,
  }))
}

export async function submit(expectedRevision: number) {
  return submissionReceipt.parse(await request('/assessment/submit', 'POST', { expectedRevision }))
}
export async function readResult() {
  return resultDto.parse(await request('/result'))
}
export async function pay() {
  return paymentReceipt.parse(await request('/pay', 'POST', {}))
}
