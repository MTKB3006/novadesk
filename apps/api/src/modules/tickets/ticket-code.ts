import { desc, sql } from 'drizzle-orm'
import type { Db } from '../../db/client'
import { tickets } from '../../db/schema'

const PREFIX = 'ND-'

/** หาเลข Ticket ถัดไปจากเลขล่าสุดในระบบ เช่น ND-2044 → ND-2045 */
export const nextTicketCode = async (db: Db) => {
  // เรียงตามค่าตัวเลข ถ้าเรียงเป็นข้อความ ND-9 จะมากกว่า ND-10
  const number = sql`cast(substr(${tickets.code}, ${PREFIX.length + 1}) as integer)`
  const [last] = await db.select().from(tickets).orderBy(desc(number)).limit(1)
  if (!last) return `${PREFIX}1`
  const lastNumber = Number(last.code.slice(PREFIX.length))
  return `${PREFIX}${lastNumber + 1}`
}
