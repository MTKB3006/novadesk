import { User } from 'lucide-react'
import type { TicketListItem } from '../lib/api'

// ช่าง: Avatar อักษรย่อ ถ้ายังไม่มีช่างใช้วงเส้นประกับไอคอน user
export const EngineerCell = ({ engineer }: { engineer: TicketListItem['engineer'] }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap">
    {engineer ? (
      <>
        <span
          aria-hidden="true"
          className="inline-grid size-6.5 shrink-0 place-items-center rounded-full bg-avatar text-2xs font-semibold"
        >
          {engineer.initials}
        </span>
        {engineer.name}
      </>
    ) : (
      <>
        <span
          aria-hidden="true"
          className="inline-grid size-6.5 shrink-0 place-items-center rounded-full border border-dashed border-line-strong text-ink-3"
        >
          <User className="size-3.5" />
        </span>
        <span className="text-ink-2">ยังไม่มีช่าง</span>
      </>
    )}
  </span>
)
