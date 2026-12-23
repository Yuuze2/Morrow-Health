import { useEffect, useRef, useState } from 'react'
import { Icon } from './brand'
import type { Answers, Progress, Step } from '@/contracts/assessment'
import type { Result } from '@/contracts/result'
import { AnswerList, choices, steps, titles } from './answers'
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
    <h1>最后，核对一下</h1>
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
        {state === 'pending' ? '重新核对' : state === 'busy' ? '正在生成健康报告…' : '确认提交'}
      </button>
    </div>
  </>
}

export function Results({ onExpired, answers }: SessionProps & { answers: Answers }) {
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
    if (!dialog.current?.open) return
    dialog.current.close()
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
  if (typeof view === 'string') return <div className="center" role="status"><i className="spinner" />
    {view === 'paying' ? '正在确认开通…' : '正在读取健康报告…'}
  </div>

  return <article className="report">
    {query.afterPayment && view.access === 'full' &&
      <p className="success" role="status"><Icon name="check"/>模拟支付成功，已解锁完整报告</p>}
    <div className="kicker">{view.access === 'preview' ? '免费报告' : '会员报告'}</div>
    <h1>你的健康报告</h1>
    <section className="bmi">
      <div><h2>身体质量指数（BMI）</h2>
        <strong>{view.bmi.toFixed(2)}</strong><small>kg/m²</small>
        <p>体重（kg）除以身高（m）的平方</p>
      </div>
      <Icon name="scale" />
    </section>
    <Goal answers={answers} />
    {view.access === 'full' ? <>
      <section className="metric"><Icon name="leaf"/><div><h2>每日建议摄入量</h2>
        <strong>{view.dailyCalories} <small>kcal/天</small></strong>
        <p>已计入{answers.goal === 'lose' ? '减重' : '维持体重'}目标和你选择的运动频率（{answers.exerciseFrequency && choices.exerciseFrequency[answers.exerciseFrequency]}）。</p>
      </div></section>
      <section className="metric"><Icon name="date"/><div><h2>预计目标日期</h2>
        <strong>{view.targetDate}</strong>
        <p>{answers.goal === 'lose' ? '从提交日算起，每减 1 kg 按 14 天估算，不足一天按一天计。' : '当前体重已与目标一致，目标日期就是提交当天。'}</p>
      </div></section>
    </> : <section className="offer">
      <h2>每天吃多少，多久能达标？</h2>
      <p>{view.upgradeMessage}。</p>
      {query.afterPayment && <p role="alert" id="error">当前尚未开通，请重试。</p>}
      <button onClick={() => dialog.current?.showModal()}><Icon name="lock" />解锁完整报告<Icon name="arrow" /></button>
      <dialog ref={dialog} aria-labelledby="payment-title">
        <button className="plain close" aria-label="关闭" onClick={() => dialog.current?.close()}><Icon name="close" /></button>
        <div className="kicker">Morrow 会员</div>
        <h2 id="payment-title">解锁你的完整报告</h2>
        <div className="detail"><Icon name="leaf"/><div><h3>每天摄入多少能量？</h3><p>结合运动频率和体重目标，查看每日热量估算。</p></div></div>
        <div className="detail"><Icon name="date"/><div><h3>预计何时到达目标？</h3><p>查看预计日期和具体的推算方式。</p></div></div>
        <p className="safe"><Icon name="lock"/>仅模拟支付，不会真实扣款。</p>
        <button onClick={confirmPayment}>确认模拟支付<Icon name="arrow" /></button>
        <button className="plain later" onClick={() => dialog.current?.close()}>稍后再说</button>
      </dialog>
    </section>}
  </article>
}

function Goal({ answers }: { answers: Answers }) {
  const { weightKg, targetWeightKg, heightCm } = answers
  if (weightKg === undefined || targetWeightKg === undefined || heightCm === undefined) return null
  const difference = (weightKg * 10 - targetWeightKg * 10) / 10
  return <section className="goal">
    <h2>{difference ? '距离目标还有 ' + difference + ' kg' : '你的目标是维持当前体重'}</h2>
    <p>身高 {heightCm} cm，当前 {weightKg} kg，目标 {targetWeightKg} kg。</p>
  </section>
}
