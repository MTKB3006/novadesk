import { Plus } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { getJson, postJson, type Contract, type Customer, type TicketChannel } from '../lib/api'
import { TIER_OPTIONS } from './TicketFilters'

const PRIORITIES = ['P1 วิกฤต', 'P2 สูง', 'P3 ปานกลาง', 'P4 คำขอบริการ']

const CHANNELS: { value: TicketChannel; label: string }[] = [
  { value: 'phone', label: 'โทรศัพท์' },
  { value: 'email', label: 'อีเมล' },
  { value: 'line', label: 'LINE' },
  { value: 'portal', label: 'Portal' }
]

const FIELD = 'w-full rounded-sm border border-line-strong bg-surface px-2.5 py-1.5'

const tierName = (tier: Contract['tier']) =>
  TIER_OPTIONS.find((option) => option.value === tier)?.label ?? tier

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error && !(error instanceof TypeError) ? error.message : fallback

type NewTicketDialogProps = {
  customers: Customer[]
  onCreated: (code: string) => void
  onClose: () => void
}

// ฟอร์มรับแจ้งเหตุ ต้องเลือกลูกค้าและสัญญาก่อนบันทึก เพื่อให้ระบบคำนวณ SLA ได้
export const NewTicketDialog = ({ customers, onCreated, onClose }: NewTicketDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [customerId, setCustomerId] = useState('')
  const [contractId, setContractId] = useState('')
  const [contracts, setContracts] = useState<Contract[]>([])
  const [title, setTitle] = useState('')
  const [priority, setPriority] = useState('')
  const [channel, setChannel] = useState<TicketChannel | ''>('')
  const [requiresOnsite, setRequiresOnsite] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // ปิดด้วย dialog.close() เสมอ เพื่อให้เบราว์เซอร์คืน Focus ไปที่ปุ่มเดิม
  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal()
  }, [])

  useEffect(() => {
    if (!customerId) return
    const controller = new AbortController()
    getJson<{ items: Contract[] }>(
      `/api/contracts?customerId=${encodeURIComponent(customerId)}`,
      controller.signal
    )
      .then((data) => setContracts(data.items))
      .catch(() => {
        if (controller.signal.aborted) return
        setError('โหลดรายการสัญญาไม่สำเร็จ เลือกลูกค้าอีกครั้ง')
      })
    return () => controller.abort()
  }, [customerId])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving) return
    if (!customerId) return setError('บันทึกไม่ได้ เลือกลูกค้าก่อน')
    if (!contractId) return setError('บันทึกไม่ได้ เลือกสัญญาก่อน เพื่อให้ระบบคำนวณ SLA ได้')
    if (!title.trim()) return setError('บันทึกไม่ได้ ระบุเรื่องที่ลูกค้าแจ้ง')
    if (!priority) return setError('บันทึกไม่ได้ เลือกระดับความสำคัญ')
    if (!channel) return setError('บันทึกไม่ได้ เลือกช่องทางแจ้ง')

    setError('')
    setSaving(true)
    try {
      const ticket = await postJson<{ code: string }>('/api/tickets', {
        customerId,
        contractId,
        title,
        priority: Number(priority),
        channel,
        requiresOnsite
      })
      onCreated(ticket.code)
      dialogRef.current?.close()
    } catch (caught) {
      setError(errorMessage(caught, 'บันทึกไม่ได้ เชื่อมต่อระบบไม่สำเร็จ ลองอีกครั้ง'))
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="new-ticket-title"
      onClose={onClose}
      onCancel={(event) => {
        if (saving) event.preventDefault()
      }}
      className="m-auto w-full max-w-lg rounded-md border border-line bg-surface p-6 text-ink backdrop:bg-ink/40"
    >
      <form noValidate onSubmit={submit} className="grid gap-4">
        <h2 id="new-ticket-title" className="text-xl font-semibold">
          รับแจ้งเหตุ
        </h2>

        <label className="grid gap-1">
          ลูกค้า
          <select
            required
            className={FIELD}
            value={customerId}
            onChange={(event) => {
              setCustomerId(event.target.value)
              setContractId('')
              setContracts([])
              setError('')
            }}
          >
            <option value="">เลือกลูกค้า</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1">
          สัญญา
          <select
            required
            className={`${FIELD} disabled:bg-paper`}
            value={contractId}
            disabled={!customerId}
            onChange={(event) => setContractId(event.target.value)}
          >
            <option value="">{customerId ? 'เลือกสัญญา' : 'เลือกลูกค้าก่อน'}</option>
            {contracts.map((contract) => (
              <option key={contract.id} value={contract.id}>
                {contract.number} ({tierName(contract.tier)})
              </option>
            ))}
          </select>
        </label>

        <label className="grid gap-1">
          เรื่อง
          <input
            required
            type="text"
            maxLength={200}
            className={FIELD}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>

        <div className="grid grid-cols-2 gap-4">
          <label className="grid gap-1">
            ระดับความสำคัญ
            <select
              required
              className={FIELD}
              value={priority}
              onChange={(event) => setPriority(event.target.value)}
            >
              <option value="">เลือกระดับ</option>
              {PRIORITIES.map((label, index) => (
                <option key={label} value={index + 1}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1">
            ช่องทางแจ้ง
            <select
              required
              className={FIELD}
              value={channel}
              onChange={(event) => setChannel(event.target.value as TicketChannel | '')}
            >
              <option value="">เลือกช่องทาง</option>
              {CHANNELS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-4 accent-brand"
            checked={requiresOnsite}
            onChange={(event) => setRequiresOnsite(event.target.checked)}
          />
          ต้องไปหน้างาน
        </label>

        {error && (
          <p role="alert" className="rounded-md border border-line-strong bg-paper px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={saving}
            className="rounded-sm border border-line-strong bg-surface px-3.5 py-1.5 hover:bg-paper disabled:opacity-60"
            onClick={() => dialogRef.current?.close()}
          >
            ยกเลิก
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-sm border border-brand bg-brand px-3.5 py-1.5 font-medium text-surface hover:bg-brand-hover disabled:opacity-60"
          >
            <Plus aria-hidden="true" className="size-4" />
            {saving ? 'กำลังบันทึก...' : 'รับแจ้งเหตุ'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
