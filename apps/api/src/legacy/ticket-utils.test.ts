import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  formatThaiDate,
  formatThaiTime,
  priorityLabel,
  sortByCodeDesc,
  statusLabel,
  THAI_MONTHS,
  tierLabel,
  toCsv,
  toTicketRow,
  validateTicket
} from './ticket-utils'

// Characterization Test: บันทึกพฤติกรรมปัจจุบันของโค้ดเดิม ไม่ใช่พฤติกรรมที่ควรจะเป็น
// บรรทัดที่มี "พฤติกรรมเดิม" คือกรณีที่ดูเหมือนบั๊กหรือชวนให้เข้าใจผิด

const now = '2026-12-03T07:00:00.000Z'

const makeRow = () => ({
  ticket: {
    id: 't-1',
    code: 'ND-2042',
    title: 'Wi-Fi ใช้งานไม่ได้',
    priority: 2,
    status: 'new',
    requiresOnsite: 1,
    reportedAt: '2026-12-03T06:55:00.000Z',
    description: 'ไม่ถูกส่งต่อ'
  },
  customer: { id: 'c-1', name: 'ลูกค้าทดสอบ', extra: 'ไม่ถูกส่งต่อ' },
  contract: { id: 'ma-1', number: 'MA-2569-014', tier: 'premium' },
  engineer: { id: 'e-1', name: 'วิชัย สายทอง', initials: 'วส', phone: 'ไม่ถูกส่งต่อ' }
})

afterEach(() => {
  vi.useRealTimers()
})

describe('THAI_MONTHS', () => {
  it('เป็นชื่อเดือนย่อ 12 เดือนตามลำดับ', () => {
    expect(THAI_MONTHS).toEqual([
      'ม.ค.',
      'ก.พ.',
      'มี.ค.',
      'เม.ย.',
      'พ.ค.',
      'มิ.ย.',
      'ก.ค.',
      'ส.ค.',
      'ก.ย.',
      'ต.ค.',
      'พ.ย.',
      'ธ.ค.'
    ])
  })
})

describe('statusLabel', () => {
  it.each([
    ['new', 'ใหม่'],
    ['acknowledged', 'ตอบรับแล้ว'],
    ['in_progress', 'กำลังแก้ไข'],
    ['en_route', 'ช่างกำลังเดินทาง'],
    ['waiting_customer', 'รอลูกค้า'],
    ['resolved', 'แก้ไขแล้ว']
  ])('%s เป็น %s', (status, label) => {
    expect(statusLabel(status)).toBe(label)
  })

  it.each(['closed', 'NEW', '', undefined, null])('คืนค่าเดิมเมื่อไม่รู้จัก: %s', (status) => {
    expect(statusLabel(status)).toBe(status) // พฤติกรรมเดิม
  })
})

describe('priorityLabel', () => {
  it.each([
    [1, 'P1 วิกฤต'],
    [2, 'P2 สูง'],
    [3, 'P3 ปานกลาง'],
    [4, 'P4 คำขอบริการ']
  ])('%i เป็น %s', (priority, label) => {
    expect(priorityLabel(priority)).toBe(label)
  })

  it('รับตัวเลขที่เป็นข้อความด้วย', () => {
    expect(priorityLabel('1')).toBe('P1 วิกฤต') // พฤติกรรมเดิม
  })

  it.each([
    [0, 'P0'],
    [5, 'P5'],
    [undefined, 'Pundefined'],
    [null, 'Pnull']
  ])('ค่านอกช่วง %s เป็น %s', (priority, label) => {
    expect(priorityLabel(priority)).toBe(label) // พฤติกรรมเดิม
  })
})

describe('tierLabel', () => {
  it.each([
    ['premium', 'Premium'],
    ['standard', 'Standard'],
    ['basic', 'Basic']
  ])('%s เป็น %s', (tier, label) => {
    expect(tierLabel(tier)).toBe(label)
  })

  it.each(['gold', 'Premium', '', undefined, null])('คืนค่าเดิมเมื่อไม่รู้จัก: %s', (tier) => {
    expect(tierLabel(tier)).toBe(tier) // พฤติกรรมเดิม
  })
})

describe('formatThaiDate', () => {
  it('แปลงวันที่แบบ YYYY-MM-DD เป็น พ.ศ.', () => {
    expect(formatThaiDate('2026-09-30')).toBe('30 ก.ย. 2569')
  })

  it('เลื่อนเป็นวันและปีถัดไปตามเวลาไทย', () => {
    expect(formatThaiDate('2026-12-31T16:59:59.000Z')).toBe('31 ธ.ค. 2569')
    expect(formatThaiDate('2026-12-31T17:00:00.000Z')).toBe('1 ม.ค. 2570')
  })

  it('รับ Date และตัวเลข timestamp', () => {
    expect(formatThaiDate(new Date(now))).toBe('3 ธ.ค. 2569')
    expect(formatThaiDate(Date.parse(now))).toBe('3 ธ.ค. 2569')
  })

  it.each(['', undefined, null, 0])('คืนข้อความว่างเมื่อค่าเป็น %s', (value) => {
    expect(formatThaiDate(value)).toBe('') // พฤติกรรมเดิม: timestamp 0 ก็ถือว่าว่าง
  })

  it('ไม่ throw เมื่อวันที่ผิดรูปแบบ', () => {
    expect(formatThaiDate('abc')).toBe('NaN undefined NaN') // พฤติกรรมเดิม
  })
})

describe('formatThaiTime', () => {
  it('แสดงเวลาไทยแบบ HH:mm เติมศูนย์ข้างหน้า', () => {
    expect(formatThaiTime('2026-12-03T05:45:00.000Z')).toBe('12:45')
    expect(formatThaiTime('2026-12-03T18:05:59.000Z')).toBe('01:05')
  })

  it('วันที่ล้วนถูกตีความเป็นเที่ยงคืน UTC', () => {
    expect(formatThaiTime('2026-12-03')).toBe('07:00') // พฤติกรรมเดิม: ต่างจาก formatThaiDate
  })

  it.each(['', undefined, null, 0])('คืนข้อความว่างเมื่อค่าเป็น %s', (value) => {
    expect(formatThaiTime(value)).toBe('') // พฤติกรรมเดิม: timestamp 0 ก็ถือว่าว่าง
  })

  it('ไม่ throw เมื่อเวลาผิดรูปแบบ', () => {
    expect(formatThaiTime('abc')).toBe('NaN:NaN') // พฤติกรรมเดิม
  })
})

describe('toTicketRow', () => {
  it('ประกอบแถวและส่งต่อเฉพาะฟิลด์ที่กำหนด', () => {
    expect(toTicketRow(makeRow(), now)).toStrictEqual({
      id: 't-1',
      code: 'ND-2042',
      title: 'Wi-Fi ใช้งานไม่ได้',
      priority: 2,
      priorityLabel: 'P2 สูง',
      status: 'new',
      statusLabel: 'ใหม่',
      requiresOnsite: true,
      reportedAt: '2026-12-03T06:55:00.000Z',
      reportedAtText: '3 ธ.ค. 2569 13:55',
      customer: { id: 'c-1', name: 'ลูกค้าทดสอบ' },
      contract: { id: 'ma-1', number: 'MA-2569-014', tier: 'premium', tierLabel: 'Premium' },
      engineer: { id: 'e-1', name: 'วิชัย สายทอง', initials: 'วส' },
      sla: {
        stage: 'ack',
        stageName: 'ตอบรับ',
        state: 'ok',
        remainingMinutes: 10,
        usedPercent: 33,
        label: 'ตอบรับ เหลือ 10 นาที',
        target: 'SLA 15 นาที'
      }
    })
  })

  it.each([null, undefined, { id: null }, { id: '' }])('engineer เป็น null เมื่อได้ %o', (value) => {
    expect(toTicketRow({ ...makeRow(), engineer: value }, now).engineer).toBeNull()
  })

  it('ใช้เวลาปัจจุบันเมื่อไม่ส่ง now', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(now))

    expect(toTicketRow(makeRow()).sla.remainingMinutes).toBe(10)
  })

  it('throw เมื่อระดับสัญญาไม่รู้จักและ Ticket ยังไม่ปิด', () => {
    const row = makeRow()
    row.contract.tier = 'gold'

    expect(() => toTicketRow(row, now)).toThrow(TypeError) // พฤติกรรมเดิม
  })

  it('ไม่ throw เมื่อระดับสัญญาไม่รู้จักแต่ Ticket ปิดแล้ว', () => {
    const row = makeRow()
    row.contract.tier = 'gold'
    row.ticket.status = 'resolved'

    expect(toTicketRow(row, now).contract.tierLabel).toBe('gold') // พฤติกรรมเดิม
  })
})

describe('validateTicket', () => {
  const valid = { title: 'เรื่อง', customerId: 'c-1', contractId: 'ma-1', priority: 1 }

  it('คืนรายการว่างเมื่อข้อมูลครบ', () => {
    expect(validateTicket(valid)).toEqual([])
  })

  it.each([undefined, null, 0, ''])('แจ้งว่าไม่มีข้อมูลเมื่อได้ %s', (data) => {
    expect(validateTicket(data)).toEqual(['ไม่มีข้อมูล'])
  })

  it('คืน Error ของฟิลด์ที่ขาดครบทุกข้อตามลำดับ', () => {
    expect(validateTicket({})).toEqual([
      'ต้องระบุเรื่อง',
      'ต้องระบุลูกค้า',
      'ต้องระบุสัญญา',
      'ต้องระบุระดับความสำคัญ'
    ])
  })

  it('เรื่องที่มีแต่ช่องว่างถือว่าไม่ระบุ', () => {
    expect(validateTicket({ ...valid, title: '   ' })).toEqual(['ต้องระบุเรื่อง'])
  })

  it('เรื่องยาวได้ไม่เกิน 200 ตัว', () => {
    expect(validateTicket({ ...valid, title: 'a'.repeat(200) })).toEqual([])
    expect(validateTicket({ ...valid, title: 'a'.repeat(201) })).toEqual(['เรื่องยาวเกิน 200 ตัวอักษร'])
  })

  it('นับช่องว่างหัวท้ายรวมในความยาว', () => {
    expect(validateTicket({ ...valid, title: ` ${'a'.repeat(200)} ` })).toEqual([
      'เรื่องยาวเกิน 200 ตัวอักษร'
    ]) // พฤติกรรมเดิม
  })

  it('throw เมื่อเรื่องไม่ใช่ข้อความ', () => {
    expect(() => validateTicket({ ...valid, title: 123 })).toThrow(TypeError) // พฤติกรรมเดิม
  })

  it.each([0, 5])('ปฏิเสธระดับความสำคัญ %i', (priority) => {
    expect(validateTicket({ ...valid, priority })).toEqual(['ระดับความสำคัญต้องเป็น 1-4'])
  })

  it('priority เป็น null ถือว่าไม่ระบุ', () => {
    expect(validateTicket({ ...valid, priority: null })).toEqual(['ต้องระบุระดับความสำคัญ'])
  })

  it.each([2.5, '3', 'abc', NaN])('ยอมรับระดับความสำคัญ %s', (priority) => {
    expect(validateTicket({ ...valid, priority })).toEqual([]) // พฤติกรรมเดิม
  })
})

describe('toCsv', () => {
  const header = 'code,title,customer,contract,tier,priority,status,sla\n'
  const row = {
    code: 'ND-1',
    title: 'เรื่อง',
    customer: { name: 'ลูกค้า' },
    contract: { number: 'MA-1', tier: 'basic' },
    priority: 3,
    status: 'new',
    sla: { label: 'หยุดนับ' }
  }

  it('คืนเฉพาะหัวตารางเมื่อไม่มีแถว', () => {
    expect(toCsv([])).toBe(header)
  })

  it('ต่อแถวตามลำดับ ใช้ค่าดิบ และจบด้วยขึ้นบรรทัดใหม่', () => {
    expect(toCsv([row, { ...row, code: 'ND-2' }])).toBe(
      header +
        'ND-1,"เรื่อง",ลูกค้า,MA-1,basic,3,new,หยุดนับ\n' +
        'ND-2,"เรื่อง",ลูกค้า,MA-1,basic,3,new,หยุดนับ\n'
    )
  })

  it('escape เครื่องหมายคำพูดในเรื่อง', () => {
    expect(toCsv([{ ...row, title: 'จอ "ดับ", ค้าง' }])).toContain('"จอ ""ดับ"", ค้าง"')
  })

  it('ไม่ครอบหรือ escape ฟิลด์อื่น', () => {
    expect(toCsv([{ ...row, customer: { name: 'A, B' } }])).toContain(',A, B,MA-1,') // พฤติกรรมเดิม
  })

  it('ไม่ป้องกันสูตรของโปรแกรมตารางคำนวณ', () => {
    expect(toCsv([{ ...row, title: '=1+1' }])).toContain('"=1+1"') // พฤติกรรมเดิม
  })

  it('เรื่องที่ไม่มีค่าถูกเขียนเป็นคำว่า undefined', () => {
    expect(toCsv([{ ...row, title: undefined }])).toContain('"undefined"') // พฤติกรรมเดิม
  })
})

describe('sortByCodeDesc', () => {
  const codes = (list: string[]) =>
    sortByCodeDesc(list.map((code) => ({ code }))).map((r) => r.code)

  it('เรียงเลขที่จำนวนหลักเท่ากันจากใหม่ไปเก่า', () => {
    expect(codes(['ND-2001', 'ND-2044', 'ND-2027'])).toEqual(['ND-2044', 'ND-2027', 'ND-2001'])
  })

  it('เทียบเป็นข้อความเมื่อจำนวนหลักต่างกัน', () => {
    expect(codes(['ND-1000', 'ND-999', 'ND-10000'])).toEqual(['ND-999', 'ND-10000', 'ND-1000']) // พฤติกรรมเดิม
  })

  it('แก้ลำดับใน array ต้นฉบับและคืน array เดิม', () => {
    const rows = [{ code: 'ND-1' }, { code: 'ND-2' }]

    const result = sortByCodeDesc(rows)

    expect(result).toBe(rows) // พฤติกรรมเดิม
    expect(rows.map((r) => r.code)).toEqual(['ND-2', 'ND-1'])
  })

  it('คงลำดับเดิมเมื่อเลขซ้ำ', () => {
    const first = { code: 'ND-1' }
    const second = { code: 'ND-1' }

    const result = sortByCodeDesc([first, second])

    expect(result[0]).toBe(first)
    expect(result[1]).toBe(second)
  })
})
