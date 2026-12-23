import { useRef } from 'react'

const paths = {
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  lock: 'M7 11V8a5 5 0 1 1 10 0v3M5 11h14v10H5zM12 15v2',
  check: 'M4 12l5 5L20 6',
  close: 'M5 5l14 14M5 19 19 5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2m0 3v.2',
  scale: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM7 9q5-5 10 0M12 12l2-3M9 16h6',
  leaf: 'M5 18C-1 7 13 6 21 3c0 11-3 20-14 15M3 21l11-10',
  date: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18M9 15l2 2 4-4',
  female: 'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0M12 15v7m-3-3h6',
  male: 'M15 14a6 6 0 1 1-12 0 6 6 0 1 1 12 0M13 10l7-7m-6 0h6v6',
  lose: 'M4 6l6 6 4-3 6 8m-6 0h6v-6',
  maintain: 'M4 9h16M4 15h16',
  never: 'M4 18h2m3 0h2m3 0h2m3 0h2',
  monthly: 'M4 18v-4m5 4v-7m5 7h1m5 0h1',
  weekly: 'M4 18v-4m5 4v-7m5 7V8m5 10h1',
  daily: 'M4 18v-4m5 4v-7m5 7V8m5 10V5',
}

export function Icon({ name }: { name: string }) {
  return <svg className="icon" width="22" height="22" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name as keyof typeof paths]} />
  </svg>
}

export function Brand() {
  return <div className="brand">
    <svg aria-hidden="true" width="43" height="38" viewBox="0 0 44 38" fill="none">
      <path d="M6 23a16 16 0 0 1 32 0Z" fill="#e07547"/>
      <path d="M2 26q10-3 20 0t20 0M7 32q7-2 15 0t15 0" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"/>
    </svg>Morrow</div>
}

export function Help() {
  const help = useRef<HTMLDialogElement>(null)
  return <>
    <button className="plain help" onClick={() => help.current?.showModal()}><Icon name="help" />测评说明</button>
    <dialog ref={help} aria-labelledby="help-title">
      <button className="plain close" aria-label="关闭说明" onClick={() => help.current?.close()}><Icon name="close" /></button>
      <h2 id="help-title">关于这次测评</h2>
      <h3>需要准备什么？</h3>
      <p>请用虚构数据体验。填写性别、年龄、目标、身高、当前与目标体重，以及运动频率。体重可以精确到 0.1 kg。</p>
      <h3>中途可以离开吗？</h3>
      <p>每步确认后自动保存。保留这个浏览器的 Cookie，在会话有效期内回来就能继续。提交前可以修改答案。</p>
      <h3>会产生费用吗？</h3>
      <p>提交后即可查看 BMI 和目标体重差。体验完整报告只需确认模拟支付，无需银行卡，不会真实扣款。</p>
    </dialog>
  </>
}

export function Welcome({ start }: { start: () => void }) {
  return <>
    <section className="hero" aria-labelledby="welcome">
      <div className="hero-copy">
        <div className="kicker">个人健康测评</div>
        <h1 id="welcome">读懂身体，<br/>找到你的节奏。</h1>
        <p>填写目标、运动习惯等 7 项信息，<br className="wide" />了解现在的状态和下一步的方向。</p>
        <button onClick={start}>开始测评<Icon name="arrow" /></button>
        <div className="micro"><Icon name="clock" />共 3 步<span />无需注册<span />自动保存</div>
      </div>
    </section>
    <section className="benefits" aria-label="报告内容">
      <div><Icon name="scale"/><div><h2>身体质量指数</h2><p>用身高和体重计算 BMI</p></div></div>
      <div><Icon name="leaf"/><div><h2>每日能量参考</h2><p>结合运动习惯估算摄入量</p></div></div>
      <div><Icon name="date"/><div><h2>目标日期</h2><p>根据体重差推算目标日期</p></div></div>
    </section>
    <footer><Icon name="lock"/>体验时请使用虚构数据，信息用于生成报告和恢复进度。会员解锁为模拟支付。</footer>
  </>
}
