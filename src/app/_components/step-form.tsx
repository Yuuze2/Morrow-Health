import { useEffect, useRef, useState } from 'react'
import { fields, validateStep, type Answers, type Progress, type SaveStep, type Step } from '@/contracts/assessment'
import { AnswerList, choices, labels, units } from './answers'
import { Icon } from './brand'
import { ApiFailure, read, save } from './api'

type Feedback =
  | { kind: 'editing' }
  | { kind: 'error'; message: string; field?: string }
  | { kind: 'busy' }
  | { kind: 'pending'; command: SaveStep }
  | { kind: 'conflict'; latest: Progress; command: SaveStep }

interface Props {
  step: Step
  progress: Progress
  onRestore: (data: Progress) => void
  onExpired: () => void
  onBack?: () => void
}

function formValues(step: Step, form: HTMLFormElement) {
  const input = new FormData(form)
  return Object.fromEntries(fields[step].map(field => {
    const text = input.get(field)
    if (!(field in units) || typeof text !== 'string') return [field, text]
    const decimal = field === 'weightKg' || field === 'targetWeightKg'
    const pattern = decimal ? /^\d+(?:\.\d)?0*$/ : /^\d+$/
    return [field, pattern.test(text) ? Number(text) : NaN]
  }))
}

export function StepForm({ step, progress, onRestore, onExpired, onBack }: Props) {
  const [state, setState] = useState<Feedback>({ kind: 'editing' })
  const sequence = useRef(0)
  useEffect(() => () => { sequence.current = 0 }, [])

  // 即使响应丢失也先读回。只比版本会把另一个标签页的写入误判为本次成功。
  async function reconcile(command: SaveStep, id: number, confirmedRevision?: number) {
    try {
      const latest = await read()
      if (id !== sequence.current) return
      const submitted: Answers = command.values
      const matches = fields[step].every(key => latest.answers[key] === submitted[key])
      const advanced = typeof latest.nextStep !== 'number' || latest.nextStep > step
      if (latest.status === 'completed' || (matches && advanced && latest.revision >= (confirmedRevision ?? command.expectedRevision))) {
        onRestore(latest)
      } else if (latest.revision !== command.expectedRevision) {
        setState({ kind: 'conflict', latest, command })
      } else {
        setState({ kind: 'error', message: '这一步尚未保存。请检查网络，再次保存。' })
      }
    } catch (error) {
      if (id !== sequence.current) return
      if (error instanceof ApiFailure && error.code === 'SESSION_REQUIRED') return onExpired()
      setState({ kind: 'pending', command })
    }
  }

  async function send(command: SaveStep) {
    const id = ++sequence.current
    setState({ kind: 'busy' })
    let confirmedRevision: number | undefined
    try {
      confirmedRevision = (await save(command)).revision
    } catch (error) {
      if (id !== sequence.current) return
      if (error instanceof ApiFailure) {
        if (error.code === 'SESSION_REQUIRED') return onExpired()
        if (!['REVISION_CONFLICT', 'ASSESSMENT_FROZEN', 'STEP_OUT_OF_ORDER', 'SERVICE_UNAVAILABLE'].includes(error.code)) {
          setState({ kind: 'error', field: error.field, message: error.message })
          return
        }
      }
    }
    await reconcile(command, id, confirmedRevision)
  }

  const disabled = state.kind !== 'editing' && state.kind !== 'error'
  const error = state.kind === 'error' ? state : undefined
  return <form onSubmit={event => {
    event.preventDefault()
    if (disabled) return
    const data = formValues(step, event.currentTarget)
    const command = validateStep(step, { ...data, expectedRevision: progress.revision })
    if (!command.ok) {
      setState({ kind: 'error', message: command.message, field: command.field })
      event.currentTarget.querySelector<HTMLElement>('[name="' + command.field + '"]')?.focus()
      return
    }
    void send(command)
  }} autoComplete="off">
    <h1>{['', '先来认识一下你', '你的目标是什么？', '平时多久运动一次？'][step]}</h1>
    <p className="intro">{['', '请用虚构信息体验，数据将用于估算能量需求。', '按公制填写，体重可保留一位小数。', '选最接近日常的一项，散步和骑车也可以算。'][step]}</p>
    <fieldset className={'fields step-' + step} disabled={disabled} onChange={() => { if (error) setState({ kind: 'editing' }) }}>
      {fields[step].map(key => {
        const invalid = error?.field === key
        if (key === 'sex' || key === 'goal' || key === 'exerciseFrequency') {
          return <fieldset key={key} aria-invalid={invalid} aria-describedby={invalid ? 'error' : undefined}>
            <legend>{labels[key]}</legend>
            <div className="choices">{Object.entries(choices[key]).map(([value, label]) =>
              <label key={value}><input name={key} type="radio" value={value}
                defaultChecked={progress.answers[key] === value} /><Icon name={value} />{label}<i /></label>)}</div>
          </fieldset>
        }
        return <label key={key} className="number">
          {labels[key]}<span className="entry">
            <input name={key} defaultValue={progress.answers[key]} placeholder={{ age: '18 – 99', heightCm: '90 – 243', weightKg: '25 – 300', targetWeightKg: '25 – 300' }[key]}
              aria-invalid={invalid} aria-describedby={invalid ? 'error' : undefined}
              inputMode={units[key] === 'kg' ? 'decimal' : 'numeric'} />
            <span>{units[key]}</span>
          </span>
        </label>
      })}
    </fieldset>
    {error && <p role="alert" id="error">{error.message}</p>}
    {state.kind === 'pending' && <div className="notice" role="status">
      <p>保存结果待确认，已保留你的输入。</p>
      <button type="button" onClick={() => {
        setState({ kind: 'busy' })
        void reconcile(state.command, ++sequence.current)
      }}>重新核对</button>
    </div>}
    {state.kind === 'conflict' && <div className="notice" role="alert">
      <strong>版本冲突，你的修改尚未保存。</strong>
      <p>上方是你的输入，服务器当前保存的是</p>
      <AnswerList step={step} answers={state.latest.answers} />
      <div className="actions">
        <button type="button" className="secondary" onClick={() => onRestore(state.latest)}>使用已保存的值</button>
        <button type="button" onClick={() => void send({ ...state.command, expectedRevision: state.latest.revision })}>确认保存我的修改</button>
      </div>
    </div>}
    {(state.kind === 'busy' || !disabled) && <div className="actions">
      {onBack && <button type="button" disabled={disabled} className="secondary" onClick={onBack}>返回</button>}
      <button type="submit" disabled={disabled}>{disabled ? '正在核对进度…' : '保存并继续'}<Icon name="arrow" /></button>
    </div>}
  </form>
}
