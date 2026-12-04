import { asc, eq } from 'drizzle-orm'
import type { Db } from '../../db/client'
import {
  contracts,
  customers,
  engineers,
  sites,
  ticketEvents,
  tickets,
  type NewTicket
} from '../../db/schema'
import { notFound, unprocessable } from '../../lib/errors'
import { formatThaiIsoDate, toThaiIsoDate } from '../../lib/thai-date'
import { calcSla } from '../../legacy/sla'
import { sortByCodeDesc, toTicketRow } from '../../legacy/ticket-utils'
import { isContractActive } from '../contracts/contract-service'
import { nextTicketCode } from './ticket-code'
import type { CreateTicketInput, ListTicketsQuery } from './ticket-schema'
import { matchTicket } from './ticket-search'

const ticketRows = (db: Db) =>
  db
    .select({ ticket: tickets, customer: customers, contract: contracts, engineer: engineers })
    .from(tickets)
    .innerJoin(customers, eq(tickets.customerId, customers.id))
    .innerJoin(contracts, eq(tickets.contractId, contracts.id))
    .leftJoin(engineers, eq(tickets.engineerId, engineers.id))

/**
 * รายการ Ticket ตามคำค้นและตัวกรอง ถ้าไม่ระบุสถานะจะคืนเฉพาะ Ticket ที่ยังไม่ปิด
 * (ยังใช้ legacy/ticket-utils ประกอบแถว)
 */
export const listTickets = async (db: Db, now: Date, query: ListTicketsQuery = {}) => {
  const { q = '', status, tier, customerId } = query
  const rows = await ticketRows(db)
  const items = rows
    .filter(
      (row) =>
        (status ? row.ticket.status === status : row.ticket.status !== 'resolved') &&
        (!tier || row.contract.tier === tier) &&
        (!customerId || row.customer.id === customerId)
    )
    .flatMap((row) => {
      const { matched, contractNumberMatched } = matchTicket(
        {
          code: row.ticket.code,
          title: row.ticket.title,
          customerName: row.customer.name,
          contractNumber: row.contract.number
        },
        q
      )
      return matched ? [{ ...toTicketRow(row, now), contractNumberMatched }] : []
    })
  return sortByCodeDesc(items)
}

/** สัญญาต้องมีอยู่ เป็นของลูกค้าที่เลือก และใช้งานได้ในวันที่รับแจ้ง (เวลาประเทศไทย) */
const findUsableContract = async (db: Db, input: CreateTicketInput, now: Date) => {
  const reject = (code: string, reason: string, next: string) =>
    unprocessable(code, `บันทึกไม่ได้ ${reason} ${next}`)
  const chooseActive = 'เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า'

  const [contract] = await db.select().from(contracts).where(eq(contracts.id, input.contractId))
  if (!contract) {
    throw reject('CONTRACT_NOT_FOUND', `ไม่พบสัญญารหัส ${input.contractId}`, chooseActive)
  }
  if (contract.customerId !== input.customerId) {
    throw reject(
      'CONTRACT_CUSTOMER_MISMATCH',
      `สัญญา ${contract.number} ไม่ใช่ของลูกค้าที่เลือก`,
      'เลือกสัญญาของลูกค้ารายนี้ หรือแจ้งผู้ดูแลลูกค้า'
    )
  }
  const today = toThaiIsoDate(now)
  if (!isContractActive(contract, today)) {
    const reason =
      today > contract.endDate
        ? `สิ้นสุดแล้วเมื่อ ${formatThaiIsoDate(contract.endDate)}`
        : `ยังไม่เริ่ม (เริ่ม ${formatThaiIsoDate(contract.startDate)})`
    throw reject('CONTRACT_NOT_ACTIVE', `สัญญา ${contract.number} ${reason}`, chooseActive)
  }
  return contract
}

const assertSiteOfCustomer = async (db: Db, siteId: string, customerId: string) => {
  const [site] = await db.select().from(sites).where(eq(sites.id, siteId))
  if (site?.customerId !== customerId) {
    throw unprocessable(
      'SITE_CUSTOMER_MISMATCH',
      'บันทึกไม่ได้ หน้างานที่ระบุไม่ใช่ของลูกค้าที่เลือก เลือกหน้างานของลูกค้ารายนี้'
    )
  }
}

const isDuplicateCode = (error: unknown) =>
  error instanceof Error &&
  error.cause instanceof Error &&
  error.cause.message.includes('UNIQUE constraint failed: tickets.code')

const CODE_ATTEMPTS = 3

/** บันทึก Ticket ด้วยเลขถัดไป ถ้าคำขออื่นได้เลขเดียวกันไปก่อน ให้ออกเลขใหม่ */
const insertTicket = async (db: Db, values: Omit<NewTicket, 'code'>) => {
  for (let attempt = 1; ; attempt++) {
    const code = await nextTicketCode(db)
    try {
      const [ticket] = await db
        .insert(tickets)
        .values({ ...values, code })
        .returning()
      if (!ticket) throw new Error('บันทึก Ticket ไม่สำเร็จ')
      return ticket
    } catch (error) {
      if (attempt >= CODE_ATTEMPTS || !isDuplicateCode(error)) throw error
    }
  }
}

/**
 * สร้าง Ticket ใหม่สถานะ new พร้อมเวลารับแจ้ง และบันทึกเหตุการณ์ "รับแจ้งเหตุ"
 * ตรวจสัญญาและหน้างานก่อนออกเลข Ticket
 */
export const createTicket = async (db: Db, input: CreateTicketInput, now: Date) => {
  const contract = await findUsableContract(db, input, now)
  if (input.siteId) await assertSiteOfCustomer(db, input.siteId, input.customerId)

  const reportedAt = now.toISOString()
  const ticket = await insertTicket(db, {
    customerId: input.customerId,
    contractId: input.contractId,
    siteId: input.siteId ?? null,
    title: input.title,
    description: input.description ?? '',
    priority: input.priority,
    channel: input.channel,
    requiresOnsite: input.requiresOnsite,
    status: 'new',
    reportedAt
  })

  await db.insert(ticketEvents).values({
    ticketId: ticket.id,
    kind: 'system',
    author: 'ระบบ',
    body: `รับแจ้งเหตุ ${ticket.code}`,
    createdAt: reportedAt
  })

  return { ...ticket, contract }
}

/** รายละเอียด Ticket พร้อมลูกค้า สัญญา หน้างาน ช่าง SLA และประวัติ */
export const getTicketByCode = async (db: Db, code: string, now: Date) => {
  const [row] = await ticketRows(db).where(eq(tickets.code, code))
  if (!row) throw notFound(`ไม่พบ Ticket ${code} ตรวจเลข Ticket อีกครั้ง`)

  const [site] = row.ticket.siteId
    ? await db.select().from(sites).where(eq(sites.id, row.ticket.siteId))
    : []
  const events = await db
    .select()
    .from(ticketEvents)
    .where(eq(ticketEvents.ticketId, row.ticket.id))
    .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id))

  return {
    ...row.ticket,
    customer: row.customer,
    contract: row.contract,
    site: site ?? null,
    engineer: row.engineer,
    sla: calcSla(row.ticket, row.contract.tier, now),
    events
  }
}
