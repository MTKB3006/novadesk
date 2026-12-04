import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../app'
import type { Db } from '../../db/client'
import { contracts, ticketEvents, tickets } from '../../db/schema'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, seedBasic, TEST_NOW } from '../../db/test-utils'
import { nextTicketCode } from './ticket-code'
import { createTicket } from './ticket-service'

describe('Tickets API', () => {
  let db: Db
  let app: ReturnType<typeof createApp>

  beforeEach(async () => {
    db = createTestDb()
    await seedBasic(db)
    app = createApp({ db, now: () => TEST_NOW })
  })

  describe('GET /api/tickets', () => {
    it('คืนเฉพาะ Ticket ที่ยังไม่ปิด เรียงจากเลขใหม่ไปเก่า', async () => {
      const res = await app.request('/api/tickets')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.items.map((t: { code: string }) => t.code)).toEqual([
        'ND-2044',
        'ND-2042',
        'ND-2040',
        'ND-2038',
        'ND-2027'
      ])
      expect(body.total).toBe(5)
    })

    it('แต่ละรายการมีลูกค้า สัญญา และ SLA ขั้นถัดไป', async () => {
      const res = await app.request('/api/tickets')
      const body = await res.json()
      const nd2042 = body.items.find((t: { code: string }) => t.code === 'ND-2042')

      expect(nd2042.customer.name).toBe('รพ.เวชธารา')
      expect(nd2042.contract.tier).toBe('premium')
      expect(nd2042.statusLabel).toBe('ตอบรับแล้ว')
      expect(nd2042.sla.label).toBe('ถึงหน้างาน เหลือ 25 นาที')
      expect(nd2042.sla.state).toBe('risk')
    })
  })

  describe('GET /api/tickets/:code', () => {
    it('คืนรายละเอียด Ticket พร้อมหน้างานและประวัติ', async () => {
      const res = await app.request('/api/tickets/ND-2038')

      expect(res.status).toBe(200)
      const body = await res.json()
      expect(body.site.name).toBe('อาคารอำนวยการ')
      expect(body.engineer.name).toBe('วิชัย สายทอง')
      expect(body.events[0].body).toBe('รับแจ้งเหตุ ND-2038')
    })

    it('ตอบ 404 เมื่อไม่พบ Ticket', async () => {
      const res = await app.request('/api/tickets/ND-9999')

      expect(res.status).toBe(404)
      const body = await res.json()
      expect(body.error.message).toBe('ไม่พบ Ticket ND-9999 ตรวจเลข Ticket อีกครั้ง')
    })

    it('ตอบ 400 เมื่อเลข Ticket ผิดรูปแบบ', async () => {
      const res = await app.request('/api/tickets/2042')

      expect(res.status).toBe(400)
      const body = await res.json()
      expect(body.error.code).toBe('VALIDATION_ERROR')
    })
  })
})

describe('createTicket', () => {
  it('สร้าง Ticket ใหม่ต่อจากเลขล่าสุด สถานะเริ่มต้นเป็น new', async () => {
    const db = createTestDb()
    await seedBasic(db)

    const ticket = await createTicket(
      db,
      {
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
        priority: 3,
        channel: 'phone',
        requiresOnsite: false
      },
      TEST_NOW
    )

    expect(ticket.code).toBe('ND-2045')
    expect(ticket.status).toBe('new')
    expect(ticket.reportedAt).toBe(TEST_NOW.toISOString())
    expect(ticket.contract.tier).toBe('premium')
  })
})

describe('nextTicketCode', () => {
  it('ใช้เลข ND-1 เมื่อยังไม่มี Ticket', async () => {
    expect(await nextTicketCode(createTestDb())).toBe('ND-1')
  })

  it('ต่อจากเลขล่าสุด', async () => {
    const db = createTestDb()
    await seedBasic(db)

    expect(await nextTicketCode(db)).toBe('ND-2045')
  })
})

const validInput = {
  customerId: 'cus-vejthara',
  contractId: 'ma-2569-014',
  title: 'เครื่องพิมพ์ห้องจ่ายยาไม่พิมพ์',
  priority: 3,
  channel: 'email',
  requiresOnsite: true
} as const

const OPEN_CODES = ['ND-2044', 'ND-2042', 'ND-2040', 'ND-2038', 'ND-2027']

type ListBody = {
  items: { code: string; contractNumberMatched: boolean }[]
  total: number
}

const setup = async (now = TEST_NOW) => {
  const db = createTestDb()
  await seedBasic(db)
  const app = createApp({ db, now: () => now })
  const post = (body: unknown) =>
    app.request('/api/tickets', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: typeof body === 'string' ? body : JSON.stringify(body)
    })
  const list = async (params: Record<string, string>) => {
    const res = await app.request(`/api/tickets?${new URLSearchParams(params)}`)
    expect(res.status).toBe(200)
    return (await res.json()) as ListBody
  }
  const codes = async (params: Record<string, string>) =>
    (await list(params)).items.map((t) => t.code)
  const rowCounts = async () => ({
    tickets: (await db.select().from(tickets)).length,
    events: (await db.select().from(ticketEvents)).length
  })
  return { db, app, post, list, codes, rowCounts }
}

describe('POST /api/tickets', () => {
  it('ตอบ 201 บันทึกครบทุกฟิลด์ สถานะ new และเปิดดูได้', async () => {
    const { app, post } = await setup()

    const res = await post(validInput)

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({
      ...validInput,
      code: 'ND-2045',
      status: 'new',
      reportedAt: TEST_NOW.toISOString()
    })
    const detail = await (await app.request('/api/tickets/ND-2045')).json()
    expect(detail.events[0].body).toBe('รับแจ้งเหตุ ND-2045')
  })

  it.each([
    ['ขาด customerId', { customerId: undefined }],
    ['ขาด contractId', { contractId: undefined }],
    ['ขาด title', { title: undefined }],
    ['title ว่าง', { title: '   ' }],
    ['title 201 ตัว', { title: 'ก'.repeat(201) }],
    ['ขาด priority', { priority: undefined }],
    ['priority 0', { priority: 0 }],
    ['priority 5', { priority: 5 }],
    ['priority 1.5', { priority: 1.5 }],
    ['ขาด channel', { channel: undefined }],
    ['channel นอกรายการ', { channel: 'fax' }],
    ['requiresOnsite ไม่ใช่ boolean', { requiresOnsite: 'yes' }]
  ])('ตอบ 400 เมื่อ%s', async (_name, override) => {
    const { post } = await setup()

    const res = await post({ ...validInput, ...override })

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR')
  })

  it('ตอบ 400 INVALID_JSON เมื่อ JSON เสีย', async () => {
    const { post } = await setup()

    const res = await post('{')

    expect(res.status).toBe(400)
    expect((await res.json()).error.code).toBe('INVALID_JSON')
  })

  it('ตอบ 422 เมื่อลูกค้าไม่ใช่เจ้าของสัญญา และไม่บันทึกอะไร', async () => {
    const { post, rowCounts } = await setup()
    const before = await rowCounts()

    const res = await post({ ...validInput, contractId: 'ma-2569-003' })

    expect(res.status).toBe(422)
    expect(await res.json()).toEqual({
      error: {
        code: 'CONTRACT_CUSTOMER_MISMATCH',
        message: 'บันทึกไม่ได้ สัญญา MA-2569-003 ไม่ใช่ของลูกค้าที่เลือก เลือกสัญญาของลูกค้ารายนี้ หรือแจ้งผู้ดูแลลูกค้า'
      }
    })
    expect(await rowCounts()).toEqual(before)
    expect((await (await post(validInput)).json()).code).toBe('ND-2045')
  })

  it('ตอบ 422 พร้อมวันสิ้นสุดเมื่อสัญญาสิ้นสุดแล้ว', async () => {
    const { post, rowCounts } = await setup()
    const before = await rowCounts()

    const res = await post({
      ...validInput,
      customerId: 'cus-pruksa-foods',
      contractId: 'ma-2568-031'
    })

    expect(res.status).toBe(422)
    expect((await res.json()).error.message).toBe(
      'บันทึกไม่ได้ สัญญา MA-2568-031 สิ้นสุดแล้วเมื่อ 30 ก.ย. 2569 เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า'
    )
    expect(await rowCounts()).toEqual(before)
  })

  it('ตอบ 422 เมื่อไม่มีสัญญาที่ระบุ', async () => {
    const { post } = await setup()

    const res = await post({ ...validInput, contractId: 'ma-none' })

    expect(res.status).toBe(422)
    expect((await res.json()).error.code).toBe('CONTRACT_NOT_FOUND')
  })

  it('ตอบ 422 เมื่อสัญญายังไม่เริ่ม', async () => {
    const { db, post } = await setup()
    await db.insert(contracts).values({
      id: 'ma-future',
      number: 'MA-2570-001',
      customerId: 'cus-vejthara',
      tier: 'basic',
      startDate: '2027-01-01',
      endDate: '2027-12-31'
    })

    const res = await post({ ...validInput, contractId: 'ma-future' })

    expect(res.status).toBe(422)
    expect((await res.json()).error.message).toContain('ยังไม่เริ่ม (เริ่ม 1 ม.ค. 2570)')
  })

  it.each([
    ['วันสุดท้ายเวลา 23:59 น. ยังรับได้', '2026-12-31T16:59:00.000Z', 201],
    ['เลยเที่ยงคืนเวลาไทยแล้วรับไม่ได้', '2026-12-31T17:00:00.000Z', 422]
  ])('สัญญา%s', async (_name, now, status) => {
    const { post } = await setup(new Date(now))

    const res = await post({
      ...validInput,
      customerId: 'cus-napalai-logis',
      contractId: 'ma-2569-003'
    })

    expect(res.status).toBe(status)
  })

  it('ตอบ 422 เมื่อหน้างานเป็นของลูกค้าอื่น', async () => {
    const { post } = await setup()

    const res = await post({ ...validInput, siteId: 'site-pruksa-hq' })

    expect(res.status).toBe(422)
    expect((await res.json()).error.code).toBe('SITE_CUSTOMER_MISMATCH')
  })

  it('คำขอพร้อมกันได้เลข Ticket ไม่ซ้ำกัน', async () => {
    const { post } = await setup()

    const responses = await Promise.all([post(validInput), post(validInput)])

    expect(responses.map((r) => r.status)).toEqual([201, 201])
    const created = await Promise.all(responses.map((r) => r.json()))
    expect(created.map((t) => t.code).sort()).toEqual(['ND-2045', 'ND-2046'])
  })
})

describe('เลข Ticket เมื่อจำนวนหลักเปลี่ยน', () => {
  it.each([
    [9, ['ND-10', 'ND-11']],
    [9999, ['ND-10000', 'ND-10001']]
  ])('ต่อจาก ND-%i', async (last, expected) => {
    const db = createTestDb()
    await seedReference(db)
    await seedTickets(
      db,
      [last - 1, last].map((n) => ({
        code: `ND-${n}`,
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'ทดสอบ',
        priority: 3,
        reportedAgo: 10
      })),
      TEST_NOW
    )

    const first = await createTicket(db, validInput, TEST_NOW)
    const second = await createTicket(db, validInput, TEST_NOW)

    expect([first.code, second.code]).toEqual(expected)
  })
})

describe('GET /api/tickets ค้นหาและกรอง', () => {
  it.each(['', '   '])('คำค้น "%s" คืนคิวงานทั้งหมด', async (q) => {
    const { list } = await setup()

    const body = await list({ q })

    expect(body.items.map((t) => t.code)).toEqual(OPEN_CODES)
    expect(body.items.every((t) => !t.contractNumberMatched)).toBe(true)
  })

  it.each(['MA-2569-014', 'ma2569014', 'ma 2569 014', '2569-014', '014', '  MA-2569-014  '])(
    'ค้นเลขสัญญา "%s"',
    async (q) => {
      const { list } = await setup()

      const body = await list({ q })

      expect(body.items.map((t) => t.code)).toEqual(['ND-2042', 'ND-2038'])
      expect(body.total).toBe(2)
      expect(body.items.every((t) => t.contractNumberMatched)).toBe(true)
    }
  )

  it.each([
    ['2569', OPEN_CODES],
    ['nd2042', ['ND-2042']],
    ['ND 2042', ['ND-2042']],
    ['vpn', ['ND-2044', 'ND-2040']],
    ['เวชธารา', ['ND-2042', 'ND-2038']],
    ['Wi-Fi', ['ND-2042']],
    ['wifi', []],
    ['MA-2568-031', []],
    ['ND-2001', []],
    ['-', ['ND-2042', 'ND-2040']],
    ['%', []],
    ['_', []],
    ["'", []],
    ['\\', []]
  ])('คำค้น "%s"', async (q, expected) => {
    const { codes } = await setup()

    expect(await codes({ q })).toEqual(expected)
  })

  it('ค้นด้วยเลข Ticket ไม่ถือว่าเลขสัญญาตรง', async () => {
    const { list } = await setup()

    expect((await list({ q: 'nd2042' })).items[0]?.contractNumberMatched).toBe(false)
  })

  it('รับคำค้น 100 ตัว แต่ตอบ 400 เมื่อ 101 ตัว', async () => {
    const { app } = await setup()

    expect((await app.request(`/api/tickets?q=${'a'.repeat(100)}`)).status).toBe(200)
    const res = await app.request(`/api/tickets?q=${'a'.repeat(101)}`)
    expect(res.status).toBe(400)
    expect((await res.json()).error.message).toContain('คำค้นยาวเกิน 100 ตัวอักษร ลดคำค้นให้สั้นลง')
  })

  it('พบ Ticket ที่ยังไม่ปิดของสัญญาที่สิ้นสุดแล้ว', async () => {
    const { db, codes } = await setup()
    await seedTickets(
      db,
      [
        {
          code: 'ND-2045',
          customerId: 'cus-pruksa-foods',
          contractId: 'ma-2568-031',
          title: 'ทดสอบ',
          priority: 3,
          reportedAgo: 10
        }
      ],
      TEST_NOW
    )

    expect(await codes({ q: '2568-031' })).toEqual(['ND-2045'])
  })

  it.each<[Record<string, string>, string[]]>([
    [{ status: 'new' }, ['ND-2040']],
    [{ status: 'resolved' }, ['ND-2001']],
    [{ tier: 'premium' }, ['ND-2044', 'ND-2042', 'ND-2038']],
    [{ tier: 'basic' }, []],
    [{ customerId: 'cus-vejthara' }, ['ND-2042', 'ND-2038']],
    [{ customerId: 'cus-none' }, []],
    [{ q: 'vpn', tier: 'premium' }, ['ND-2044']],
    [{ q: 'vpn', tier: 'premium', status: 'new' }, []],
    [{ status: '', tier: '', customerId: '' }, OPEN_CODES]
  ])('ตัวกรอง %o', async (params, expected) => {
    const { codes } = await setup()

    expect(await codes(params)).toEqual(expected)
  })

  it.each(['status=closed', 'tier=gold'])('ตอบ 400 เมื่อ %s', async (query) => {
    const { app } = await setup()

    expect((await app.request(`/api/tickets?${query}`)).status).toBe(400)
  })
})
