import type { ReactNode } from 'react'

export const metadata = { title: '健康测评' }
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="zh-CN"><body>{children}</body></html>
}
