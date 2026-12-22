export const errors = {
  INVALID_JSON: [400, '请发送格式正确的 JSON'],
  SESSION_REQUIRED: [401, '请先开始测评'],
  ORIGIN_REJECTED: [403, '请求来源不受信任'],
  NOT_FOUND: [404, '未找到该路径或步骤'],
  METHOD_NOT_ALLOWED: [405, '该路径不支持此请求方法'],
  STEP_OUT_OF_ORDER: [409, '请先完成之前的步骤'],
  REVISION_CONFLICT: [409, '进度已更新，请核对后再保存'],
  REVISION_EXHAUSTED: [409, '草稿版本已达上限，已保存的答案仍然保留，无法继续修改'],
  ASSESSMENT_INCOMPLETE: [409, '请先完成全部测评步骤'],
  ASSESSMENT_NOT_COMPLETED: [409, '请先提交测评'],
  ASSESSMENT_FROZEN: [409, '测评已完成，不能继续修改'],
  PAYLOAD_TOO_LARGE: [413, '请求正文不能超过 16 KiB'],
  INVALID_FIELD: [422, '字段值不符合要求'],
  UNKNOWN_FIELD: [422, '请求中包含未允许的字段'],
  SERVICE_UNAVAILABLE: [503, '暂时无法确认进度，请稍后重试'],
} as const

export class AppError extends Error {
  constructor(readonly code: keyof typeof errors, readonly field?: string, message?: string) {
    super(message ?? errors[code][1])
  }
}
