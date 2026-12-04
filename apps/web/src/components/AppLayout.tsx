import { Inbox } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'

const navItems = [
  { to: '/tickets', label: 'คิวงาน', icon: Inbox }
  // เมนูอื่นตาม Mockup (งานของฉัน, ทีม, สัญญา MA, SLA วันนี้) จะเพิ่มระหว่าง Workshop
]

export const AppLayout = () => (
  <div className="grid min-h-screen grid-cols-[232px_1fr]">
    <aside className="flex flex-col bg-ink px-3 py-4">
      <div className="flex items-center gap-2 px-3 pt-2 pb-6 text-lg font-bold text-surface">
        <span aria-hidden="true" className="size-5.5 rounded-full border-3 border-surface" />
        NovaDesk
      </div>
      <nav aria-label="เมนูหลัก">
        <ul className="grid gap-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-sm px-3 py-1.5 text-nav-text hover:bg-surface/5 ${
                    isActive ? 'bg-surface/10 font-semibold text-surface' : ''
                  }`
                }
              >
                <Icon aria-hidden="true" className="size-4" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
    <main className="flex min-w-0 flex-col">
      <Outlet />
    </main>
  </div>
)
