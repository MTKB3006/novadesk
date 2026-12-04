import { z } from 'zod'
import { CONTRACT_TIERS, TICKET_CHANNELS, TICKET_STATUSES } from '../../db/schema'

export const ticketCodeParam = z.object({
  code: z.string().regex(/^ND-\d+$/, 'เลข Ticket ต้องอยู่ในรูปแบบ ND-1234')
})

export const createTicketInput = z.object({
  customerId: z.string().min(1, 'ต้องเลือกลูกค้า'),
  contractId: z.string().min(1, 'ต้องเลือกสัญญา'),
  siteId: z.string().min(1).optional(),
  title: z.string().trim().min(1, 'ต้องระบุเรื่อง').max(200, 'เรื่องยาวเกิน 200 ตัวอักษร'),
  description: z.string().max(5000).optional(),
  priority: z
    .number('ต้องเลือกระดับความสำคัญ 1-4')
    .int('ระดับความสำคัญต้องเป็น 1-4')
    .min(1, 'ระดับความสำคัญต้องเป็น 1-4')
    .max(4, 'ระดับความสำคัญต้องเป็น 1-4'),
  channel: z.enum(TICKET_CHANNELS, 'ต้องเลือกช่องทางแจ้ง phone, email, line หรือ portal'),
  requiresOnsite: z.boolean().default(false)
})

// ค่าว่างใน Query String ถือว่าไม่ได้ส่ง
const optionalQuery = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional())

export const listTicketsQuery = z.object({
  q: z.string().trim().max(100, 'คำค้นยาวเกิน 100 ตัวอักษร ลดคำค้นให้สั้นลง').optional(),
  status: optionalQuery(z.enum(TICKET_STATUSES, 'สถานะไม่ถูกต้อง เลือกสถานะที่มีในระบบ')),
  tier: optionalQuery(z.enum(CONTRACT_TIERS, 'ระดับสัญญาไม่ถูกต้อง เลือก premium, standard หรือ basic')),
  customerId: optionalQuery(z.string())
})

export type ListTicketsQuery = z.infer<typeof listTicketsQuery>

export type CreateTicketInput = z.infer<typeof createTicketInput>
