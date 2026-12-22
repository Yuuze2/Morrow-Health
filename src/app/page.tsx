'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Progress, Step } from '@/contracts/assessment'
import { ApiFailure, read, start } from './_components/api'
import { AnswerList, steps, titles } from './_components/answers'
import { StepForm } from './_components/step-form'
import './style.css'

type View = 'loading' | 'start' | 'retry' | Progress

async function loadView(create: boolean): Promise<View> {
  try {
    if (create) await start()
    return await read()
  } catch (error) {
    return error instanceof ApiFailure && error.code === 'SESSION_REQUIRED' ? 'start' : 'retry'
  }
}

export default function Home() {
  const [view, setView] = useState<View>('loading')
  const [editing, edit] = useState<Step>()
  const [request, setRequest] = useState({ create: false })

  function show(next: View) {
    setView(next)
    edit(undefined)
  }

  const restore = useCallback((create = false) => {
    setView('loading')
    edit(undefined)
    setRequest({ create })
  }, [])

  useEffect(() => {
    let active = true
    void loadView(request.create).then(data => {
      if (active) show(data)
    })
    return () => { active = false }
  }, [request])

  useEffect(() => {
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) restore()
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [restore])

  const data = typeof view === 'object' ? view : undefined
  const next = data?.nextStep
  const step = editing ?? (typeof next === 'number' ? next : undefined)
  const count = next === undefined ? 0 : typeof next === 'number' ? next - 1 : 3

  return <main>
    <aside>
      <div className="brand"><svg viewBox="0 0 32 32" width="32" aria-hidden="true">
        <path d="M2 9C14 9 16 16 16 27C5 26 2 19 2 9M15 12Q17 2 30 2Q31 21 19 24Q20 17 15 12" fill="currentColor" />
      </svg>健康测评</div>
      <ol>{steps.map(i => <li key={i} className={i <= count ? 'done' : ''} aria-current={step === i ? 'step' : undefined}>
        <span>{i <= count ? '✓' : i}</span>{titles[i]}
      </li>)}</ol>
      <svg className="hills" viewBox="0 0 360 240" aria-hidden="true">
        <circle cx="243" cy="94" r="57" fill="#f5c57a"/>
        <path fill="#b8cdb1" d="M0 140Q55 78 153 128T360 85V240H0Z"/>
        <path fill="#78a694" d="M0 180C135 209 196 80 360 152V240H0Z"/>
        <path fill="#417668" d="M0 140C97 137 195 246 360 176V240H0Z"/>
        <path fill="#235849" d="M0 222C165 250 174 178 360 200V240H0Z"/>
      </svg>
    </aside>
    <section className="content">
      {view === 'loading' && <p role="status">正在读取进度…</p>}
      {view === 'retry' && <><h1>暂时无法读取进度</h1><p>请检查网络连接后重试。</p>
        <button onClick={() => restore()}>重试恢复</button></>}
      {view === 'start' && <>
        <div className="eyebrow">3 步 · 7 项信息</div>
        <h1>了解你的身体与目标</h1>
        <p>这些信息将用于估算 BMI、每日建议摄入量和达成目标的日期。体验时请使用虚构数据。</p>
        <button onClick={() => restore(true)}>开始测评</button>
        <p className="hint">每步确认后自动保存。使用同一浏览器再次打开，即可继续填写。</p>
      </>}
      {data && <>
        <div className="eyebrow" role="status">{step ? '第 ' + step + ' 步' : '进度'} · 已保存 {count} / 3 步</div>
        {step ? <StepForm key={step + '-' + data.revision} step={step} progress={data}
          onRestore={show} onExpired={() => show('start')}
          onBack={next === 'submit' || (editing && step === 1)
            ? () => edit(undefined) : step > 1 ? () => edit(step === 3 ? 2 : 1) : undefined} />
          : <>
            <h1>{next === 'result' ? '测评已完成' : '三步已保存，待提交'}</h1>
            {steps.map(i => <section className="group" key={i}>
              <h2>{titles[i]}</h2>
              {next === 'submit' && <button className="link" aria-label={'修改' + titles[i]} onClick={() => edit(i)}>修改</button>}
              <AnswerList step={i} answers={data.answers} />
            </section>)}
          </>}
      </>}
    </section>
  </main>
}
