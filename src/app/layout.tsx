import type { ReactNode } from 'react'
import './style.css'

export const metadata = {
  title: 'Morrow｜个人健康测评',
  description: '三步了解你的身体质量指数、每日能量参考和体重目标。',
}
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="zh-CN"><body>{children}</body></html>
}
