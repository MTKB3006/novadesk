type SearchableTicket = {
  code: string
  title: string
  customerName: string
  contractNumber: string
}

// เลข Ticket และเลขสัญญา: ไม่สนขีด ช่องว่าง และตัวพิมพ์เล็กใหญ่
const normalizeCode = (value: string) => value.toLowerCase().replace(/[-\s]/g, '')

const containsText = (value: string, q: string) => value.toLowerCase().includes(q.toLowerCase())

const containsCode = (value: string, q: string) => {
  const needle = normalizeCode(q)
  return needle !== '' && normalizeCode(value).includes(needle)
}

/** จับคู่คำค้นกับ Ticket (กติกาตาม docs/specs/ticket-search.md หัวข้อ 3) */
export const matchTicket = (ticket: SearchableTicket, q: string) => {
  if (!q) return { matched: true, contractNumberMatched: false }
  const contractNumberMatched = containsCode(ticket.contractNumber, q)
  const matched =
    contractNumberMatched ||
    containsCode(ticket.code, q) ||
    containsText(ticket.title, q) ||
    containsText(ticket.customerName, q)
  return { matched, contractNumberMatched }
}
