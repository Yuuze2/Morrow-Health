import { useEffect, useRef, useState } from 'react'
import type { Progress, Step } from '@/contracts/assessment'
import type { Result } from '@/contracts/result'
import { AnswerList, steps, titles } from './answers'
import { ApiFailure, pay, read, readResult, submit } from './api'

type SessionProps = { onExpired: () => void }
type ReviewProps = SessionProps & {
  progress: Progress
  onEdit: (step: Step) => void
  onRestore: (data: Progress) => void
}

export function Review({ progress, onEdit, onRestore, onExpired }: ReviewProps) {
  const [state, setState] = useState<'ready' | 'busy' | 'pending'>('ready')
  const [message, setMessage] = useState('')

  async function confirm() {
    setState('busy')
    setMessage('')
    if (state === 'ready') {
      try {
        const receipt = await submit(progress.revision)
        onRestore({ ...progress, ...receipt, nextStep: 'result' })
        return
      } catch (error) {
        if (error instanceof ApiFailure && error.code === 'SESSION_REQUIRED') return onExpired()
        if (error instanceof ApiFailure && error.field) {
          setMessage(error.message)
          setState('ready')
          return
        }
      }
    }
    // 版本冲突或回执丢失，先查进度。不得用新版本自动提交。
    try {
      const latest = await read()
      onRestore(latest)
      setMessage(latest.revision !== progress.revision
        ? '答案已更新，请重新核对后再提交。' : '尚未完成提交，请核对后重试。')
      setState('ready')
    } catch (error) {
      if (error instanceof ApiFailure && error.code === 'SESSION_REQUIRED') return onExpired()
      setMessage('提交结果待确认，请恢复网络后重新核对。')
      setState('pending')
    }
  }

  return <>
    <h1>三步已保存，待提交</h1>
    {steps.map(i => <section className="group" key={i}>
      <h2>{titles[i]}</h2>
      <button className="link" aria-label={'修改' + titles[i]} disabled={state !== 'ready'}
        onClick={() => onEdit(i)}>修改</button>
      <AnswerList step={i} answers={progress.answers} />
    </section>)}
    <p className="hint">提交后将生成测评结果，答案无法再修改。</p>
    {message && <p id="error" role="alert">{message}</p>}
    <div className="actions">
      <button disabled={state === 'busy'} onClick={confirm}>
        {state === 'pending' ? '重新核对' : state === 'busy' ? '正在核对…' : '确认提交'}
      </button>
    </div>
  </>
}

export function Results({ onExpired }: SessionProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [query, setQuery] = useState({ afterPayment: false })
  const [view, setView] = useState<Result | 'loading' | 'paying' | 'retry'>('loading')

  useEffect(() => {
    let active = true
    void readResult().then(result => {
      if (active) setView(result)
    }).catch(error => {
      if (!active) return
      if (error instanceof ApiFailure && error.code === 'SESSION_REQUIRED') return onExpired()
      setView('retry')
    })
    return () => { active = false }
  }, [query, onExpired])

  function refresh(afterPayment: boolean) {
    setView('loading')
    setQuery({ afterPayment })
  }

  async function confirmPayment() {
    dialog.current?.close()
    setView('paying')
    try {
      await pay()
    } catch (error) {
      if (error instanceof ApiFailure && error.code === 'SESSION_REQUIRED') return onExpired()
    }
    // 无论支付是否拿到回执，只有重新读取的 full 才能解锁。
    refresh(true)
  }

  if (view === 'retry') return <>
    <h1>暂时无法读取结果</h1>
    <p role="alert">请检查网络连接，重新核对当前权益。</p>
    <button onClick={() => refresh(query.afterPayment)}>重试读取结果</button>
  </>
  if (typeof view === 'string') return <p role="status">
    {view === 'paying' ? '正在确认开通…' : '正在读取测评结果…'}
  </p>

  return <>
    <h1>测评已完成</h1>
    <dl>
      <div><dt>身体质量指数（BMI）</dt><dd>{view.bmi.toFixed(2)}</dd></div>
      {view.access === 'full' && <>
        <div><dt>建议摄入量</dt><dd>{view.dailyCalories} kcal/天</dd></div>
        <div><dt>目标日期</dt><dd>{view.targetDate}</dd></div>
      </>}
    </dl>
    {view.access === 'preview' && <>
      <p className="hint">{view.upgradeMessage}</p>
      {query.afterPayment && <p role="alert" id="error">当前尚未开通，请重试。</p>}
      <div className="actions"><button onClick={() => dialog.current?.showModal()}>解锁完整结果</button></div>
      <dialog ref={dialog} aria-labelledby="payment-title">
        <h2 id="payment-title">模拟支付</h2>
        <p className="hint">确认后可查看每日建议摄入量和目标日期。本次体验不会扣款。</p>
        <div className="actions">
          <button className="secondary" onClick={() => dialog.current?.close()}>稍后再说</button>
          <button onClick={confirmPayment}>确认模拟支付</button>
        </div>
      </dialog>
    </>}
  </>
}
