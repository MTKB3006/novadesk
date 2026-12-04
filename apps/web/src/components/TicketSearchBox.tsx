import { Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

const DEBOUNCE_MS = 300

type TicketSearchBoxProps = {
  /** คำค้นที่ใช้อยู่ (จาก URL) */
  value: string
  onSearch: (q: string) => void
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || target.matches('input, textarea, select'))

export const TicketSearchBox = ({ value, onSearch }: TicketSearchBoxProps) => {
  const [text, setText] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const sent = useRef(value)
  // เก็บ onSearch ล่าสุดไว้ เพื่อให้การค้นที่หน่วงเวลาไม่ทับตัวกรองที่เพิ่งเปลี่ยน
  const search = useRef(onSearch)

  useEffect(() => {
    search.current = onSearch
  })

  // URL เปลี่ยนจากที่อื่น เช่น กดเมนูหรือปุ่มล้างคำค้นในหน้าว่าง
  useEffect(() => {
    if (value === sent.current) return
    window.clearTimeout(timer.current)
    sent.current = value
    setText(value)
  }, [value])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    const focusOnSlash = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey) return
      if (isTypingTarget(event.target) || document.querySelector('dialog[open]')) return
      event.preventDefault()
      inputRef.current?.focus()
    }
    window.addEventListener('keydown', focusOnSlash)
    return () => window.removeEventListener('keydown', focusOnSlash)
  }, [])

  const commit = (q: string) => {
    sent.current = q
    search.current(q)
  }

  const change = (next: string) => {
    setText(next)
    window.clearTimeout(timer.current)
    const q = next.trim()
    if (!q) commit('')
    else timer.current = window.setTimeout(() => commit(q), DEBOUNCE_MS)
  }

  return (
    <div
      role="search"
      className="flex max-w-[480px] flex-1 items-center gap-2 rounded-sm border border-line-strong bg-paper px-3 py-1.5 focus-within:ring-3 focus-within:ring-brand/35"
    >
      <Search aria-hidden="true" className="size-4 shrink-0 text-ink-2" />
      <input
        ref={inputRef}
        type="text"
        value={text}
        maxLength={100}
        aria-label="ค้นหา Ticket"
        placeholder="ค้นหาเลข Ticket, เรื่อง, ลูกค้า หรือเลขสัญญา"
        className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3 focus-visible:ring-0"
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          if (text) change('')
          else event.currentTarget.blur()
        }}
      />
      {text ? (
        <button
          type="button"
          aria-label="ล้างคำค้น"
          className="grid size-5 shrink-0 place-items-center text-ink-2 hover:text-ink"
          onClick={() => {
            change('')
            inputRef.current?.focus()
          }}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : (
        <kbd className="rounded-sm border border-line-strong bg-surface px-1.5 font-sans text-xs text-ink-2">
          /
        </kbd>
      )}
    </div>
  )
}
