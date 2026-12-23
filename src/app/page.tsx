'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Progress, Step } from '@/contracts/assessment'
import { ApiFailure, read, start } from './_components/api'
import { Review, Results } from './_components/completion'
import { steps, titles } from './_components/answers'
import { StepForm } from './_components/step-form'
import { Brand, Help, Icon, Welcome } from './_components/brand'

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

  const show = useCallback((next: View) => {
    setView(next)
    edit(undefined)
  }, [])
  const expire = useCallback(() => show('start'), [show])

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
  }, [request, show])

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

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, next])

  return <>
    <header>
      <Brand />
      <Help />
    </header>
    <main>
      {view === 'loading' && <div className="center" role="status"><i className="spinner" />正在读取进度…</div>}
      {view === 'retry' && <section className="center">
        <h1>暂时无法读取进度</h1><p>请检查网络连接后重试。</p>
        <button onClick={() => restore()}>重试恢复</button>
      </section>}
      {view === 'start' && <Welcome start={() => restore(true)} />}
      {data && <div className="workspace">
        <div className="shore" aria-hidden="true" />
        <section className="content">
          {next !== 'result' && <>
            <div className="status" role="status">
              <span>{step ? '第 ' + step + ' 步' : '提交前核对'}</span>
              <span>{count > 0 && <Icon name="check" />}{count > 0 ? '已保存 ' + count + ' / 3 步' : '每步确认后自动保存'}</span>
            </div>
            <ol className="progress">{steps.map(i => <li key={i} className={i <= count ? 'done' : ''}
              aria-current={step === i ? 'step' : undefined}>{titles[i]}</li>)}</ol>
          </>}
          <div className="scene" key={step ?? next}>
            {step ? <StepForm key={step + '-' + data.revision} step={step} progress={data}
              onRestore={show} onExpired={expire}
              onBack={next === 'submit' || (editing && step === 1)
                ? () => edit(undefined) : step > 1 ? () => edit(step === 3 ? 2 : 1) : undefined} />
              : next === 'result' ? <Results answers={data.answers} onExpired={expire} />
              : <Review progress={data} onEdit={edit} onRestore={show} onExpired={expire} />}
          </div>
        </section>
      </div>}
    </main>
  </>
}
