import { Plus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EngineerCell } from '../components/EngineerCell'
import { NewTicketDialog } from '../components/NewTicketDialog'
import { SlaFuse } from '../components/SlaFuse'
import { PriorityBars, StatusLabel, TierBadge } from '../components/TicketBadges'
import { TIER_OPTIONS, TicketFilters } from '../components/TicketFilters'
import { TicketSearchBox } from '../components/TicketSearchBox'
import { Toast } from '../components/Toast'
import { TopBar } from '../components/TopBar'
import { getJson, type Customer, type SlaState, type TicketListItem } from '../lib/api'

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  // q คือคำค้นของคำขอเดียวกับผลที่แสดง
  | { kind: 'ready'; items: TicketListItem[]; q: string; filtered: boolean }

// เส้นสีด้านซ้ายของแถว เฉพาะที่ใกล้เกินหรือเกิน SLA ตาม Mockup
const ROW_ACCENT: Record<SlaState, string> = {
  ok: '',
  paused: '',
  risk: 'shadow-[inset_3px_0_0_var(--color-sla-risk)]',
  breach: 'shadow-[inset_3px_0_0_var(--color-sla-breach)]'
}

const COLUMNS = [
  { label: 'Ticket', width: 'w-[84px]' },
  { label: 'เรื่องและลูกค้า', width: '' },
  { label: 'สัญญา', width: 'w-[86px]' },
  { label: 'ระดับ', width: 'w-[76px]' },
  { label: 'สถานะ', width: 'w-[150px]' },
  { label: 'ช่าง', width: 'w-[150px]' },
  { label: 'SLA ขั้นถัดไป', width: 'w-[226px]' }
]

const SECONDARY_BUTTON =
  'rounded-sm border border-line-strong bg-surface px-3 py-1.5 hover:bg-paper'

export const TicketListPage = () => {
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim().slice(0, 100)
  const customerId = params.get('customerId') ?? ''
  const tier = TIER_OPTIONS.find((option) => option.value === params.get('tier'))?.value ?? ''

  const [state, setState] = useState<State>({ kind: 'loading' })
  const [customers, setCustomers] = useState<Customer[]>([])
  const [reloadKey, setReloadKey] = useState(0)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState('')
  const clearToast = useCallback(() => setToast(''), [])

  const setFilter = (changes: Record<string, string>) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        for (const [key, value] of Object.entries(changes)) {
          if (value) next.set(key, value)
          else next.delete(key)
        }
        return next
      },
      { replace: true }
    )

  useEffect(() => {
    const controller = new AbortController()
    const query = new URLSearchParams()
    if (q) query.set('q', q)
    if (customerId) query.set('customerId', customerId)
    if (tier) query.set('tier', tier)
    getJson<{ items: TicketListItem[] }>(`/api/tickets?${query}`, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return
        setState({ kind: 'ready', items: data.items, q, filtered: Boolean(customerId || tier) })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        // TypeError คือเชื่อมต่อไม่ได้ ส่วน Error อื่นใช้ข้อความตามที่ API ตอบ
        const message =
          error instanceof Error && !(error instanceof TypeError)
            ? error.message
            : 'โหลดรายการ Ticket ไม่สำเร็จ ตรวจการเชื่อมต่อ แล้วโหลดหน้านี้อีกครั้ง'
        setState({ kind: 'error', message })
      })
    return () => controller.abort()
  }, [q, customerId, tier, reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    getJson<{ items: Customer[] }>('/api/customers', controller.signal)
      .then((data) => setCustomers(data.items))
      // ถ้าโหลดไม่สำเร็จ กล่อง Error ของรายการ Ticket จะแจ้งผู้ใช้ และลองใหม่เมื่อ reloadKey เปลี่ยน
      .catch(() => undefined)
    return () => controller.abort()
  }, [reloadKey])

  const openDialog = () => {
    if (customers.length === 0) setReloadKey((key) => key + 1)
    setCreating(true)
  }

  let summary = 'Ticket ที่ยังไม่ปิด'
  if (state.kind === 'ready') {
    summary = state.q
      ? `พบ ${state.items.length} รายการที่ตรงกับ "${state.q}" จาก Ticket ที่ยังไม่ปิด`
      : `Ticket ที่ยังไม่ปิด ${state.items.length} รายการ`
  }

  return (
    <>
      <TopBar>
        <TicketSearchBox value={q} onSearch={(value) => setFilter({ q: value })} />
        <button
          type="button"
          onClick={openDialog}
          className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-surface hover:bg-brand-hover"
        >
          <Plus aria-hidden="true" className="size-4" />
          รับแจ้งเหตุ
        </button>
      </TopBar>

      <section className="grid gap-3 px-8 pt-6 pb-8">
        <header className="mb-1">
          <h1 className="text-xl font-semibold">คิวงาน</h1>
          <p className="text-sm text-ink-2">{summary}</p>
        </header>

        <TicketFilters
          customers={customers}
          customerId={customerId}
          tier={tier}
          onChange={(key, value) => setFilter({ [key]: value })}
        />

        {state.kind === 'loading' && <p className="text-ink-2">กำลังโหลดรายการ Ticket...</p>}

        {state.kind === 'error' && (
          <p role="alert" className="rounded-md border border-line bg-surface px-4 py-3">
            {state.message}
          </p>
        )}

        {state.kind === 'ready' && state.items.length === 0 && (
          <div className="grid justify-items-start gap-3 rounded-md border border-line bg-surface px-4 py-6">
            <p>
              {state.q
                ? `ไม่พบ Ticket ที่ยังไม่ปิดที่ตรงกับ "${state.q}" ตรวจคำค้น หรือล้างคำค้นเพื่อดูคิวงานทั้งหมด`
                : state.filtered
                  ? 'ไม่มี Ticket ที่ยังไม่ปิดตามตัวกรองนี้ ล้างตัวกรองเพื่อดูคิวงานทั้งหมด'
                  : 'ไม่มี Ticket ที่ยังไม่ปิด กด "รับแจ้งเหตุ" เมื่อลูกค้าแจ้งเข้ามา'}
            </p>
            <div className="flex gap-2">
              {state.q && (
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  onClick={() => setFilter({ q: '' })}
                >
                  ล้างคำค้น
                </button>
              )}
              {state.filtered && (
                <button
                  type="button"
                  className={SECONDARY_BUTTON}
                  onClick={() => setFilter({ customerId: '', tier: '' })}
                >
                  ล้างตัวกรอง
                </button>
              )}
            </div>
          </div>
        )}

        {state.kind === 'ready' && state.items.length > 0 && (
          <div className="overflow-x-auto rounded-md border border-line bg-surface">
            <table className="w-full border-collapse text-left">
              <thead className="border-b border-line text-sm text-ink-2">
                <tr>
                  {COLUMNS.map(({ label, width }) => (
                    <th key={label} className={`px-3 py-2 font-medium ${width}`}>
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {state.items.map((ticket) => (
                  <tr
                    key={ticket.id}
                    className={`border-b border-line last:border-b-0 hover:bg-row-hover ${ROW_ACCENT[ticket.sla.state]}`}
                  >
                    <td className="px-3 py-3 text-sm whitespace-nowrap text-ink-2">
                      {ticket.code}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium">{ticket.title}</div>
                      <div className="text-sm text-ink-2">{ticket.customer.name}</div>
                    </td>
                    <td className="px-3 py-3">
                      <TierBadge tier={ticket.contract.tier} label={ticket.contract.tierLabel} />
                      {ticket.contractNumberMatched && (
                        <div className="text-xs whitespace-nowrap text-ink-2">
                          {ticket.contract.number}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <PriorityBars level={ticket.priority} />
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusLabel status={ticket.status} label={ticket.statusLabel} />
                    </td>
                    <td className="px-3 py-3">
                      <EngineerCell engineer={ticket.engineer} />
                    </td>
                    <td className="px-3 py-3">
                      <SlaFuse
                        state={ticket.sla.state}
                        usedPercent={ticket.sla.usedPercent}
                        label={ticket.sla.label}
                        target={ticket.sla.target}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {creating && (
        <NewTicketDialog
          customers={customers}
          onCreated={(code) => {
            setToast(`รับแจ้งเหตุ ${code} แล้ว`)
            setReloadKey((key) => key + 1)
          }}
          onClose={() => setCreating(false)}
        />
      )}
      <Toast message={toast} onDone={clearToast} />
    </>
  )
}
