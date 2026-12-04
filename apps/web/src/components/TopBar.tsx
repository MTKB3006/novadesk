import type { ReactNode } from 'react'

// แถบด้านบนตาม Mockup: ช่องค้นหาและปุ่มหลักของหน้า
export const TopBar = ({ children }: { children: ReactNode }) => (
  <header className="flex items-center gap-4 border-b border-line bg-surface px-8 py-3">
    {children}
  </header>
)
