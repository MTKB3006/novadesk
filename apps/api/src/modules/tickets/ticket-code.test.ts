import { describe, expect, it } from 'vitest'
import { seedReference, seedTickets } from '../../db/seed'
import { createTestDb, TEST_NOW } from '../../db/test-utils'
import { nextTicketCode } from './ticket-code'
import { createTicket } from './ticket-service'

const setup = async () => {
  const db = createTestDb()
  await seedReference(db)
  await seedTickets(
    db,
    Array.from({ length: 1000 }, (_, index) => ({
      code: `ND-${index + 1}`,
      customerId: 'cus-vejthara',
      contractId: 'ma-2569-014',
      title: 'ทดสอบ',
      priority: 3,
      reportedAgo: 10
    })),
    TEST_NOW
  )
  return db
}

describe('เลข Ticket หลังมี ND-1 ถึง ND-1000', () => {
  it('nextTicketCode คืน ND-1001', async () => {
    const db = await setup()

    expect(await nextTicketCode(db)).toBe('ND-1001')
  })

  it('สร้าง Ticket ใหม่ได้เลข ND-1001', async () => {
    const db = await setup()

    const ticket = await createTicket(
      db,
      {
        customerId: 'cus-vejthara',
        contractId: 'ma-2569-014',
        title: 'ทดสอบ',
        priority: 3,
        channel: 'phone',
        requiresOnsite: false
      },
      TEST_NOW
    )

    expect(ticket.code).toBe('ND-1001')
  })
})
