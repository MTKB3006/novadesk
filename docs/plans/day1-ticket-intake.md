# แผนพัฒนา: รับแจ้งเหตุและค้นหา Ticket (AC-1 ถึง AC-6)

## Context
ตอนนี้มี `createTicket()` แต่ไม่มี `POST` route ไม่มีการค้นหา/กรอง และหน้า `/tickets` เป็นตารางเปล่า ทำ API ให้ผ่านเทสต์ก่อน แล้วจึงทำ UI

**ตัดสินใจแล้ว:** `channel` = phone, email, line, portal (คอลัมน์ default `phone`); ฟอร์มเป็น Dialog เฉพาะฟิลด์ AC-1; ตัวกรอง "สัญญา" = ระดับสัญญา; ไม่ทำส่วนของ Mockup ที่ AC ไม่ระบุ

**ค่าที่ผมกำหนดเอง (โปรดตรวจตอนอนุมัติ):**
- `contractId` ไม่มีจริง / ไม่ใช่ของลูกค้า / ยังไม่เริ่ม / สิ้นสุดแล้ว: 422
- ระบุ `status=resolved` จึงคืน Ticket ที่ปิดแล้ว; ไม่ระบุ `status` ค้นเฉพาะที่ยังไม่ปิด
- กติกา `q` ใช้ตาม `docs/specs/ticket-search.md` หัวข้อ 3 และพฤติกรรมช่องค้นหาตามหัวข้อ 4 (หน่วง 300 ms, Esc, ปุ่มล้าง, `?q=` ใน URL, หน้าว่าง, แสดงเลขสัญญาเมื่อตรง)
- บันทึกสำเร็จ: ปิด Dialog, โหลดคิวใหม่, Toast "รับแจ้งเหตุ ND-xxxx แล้ว"
- ตัวกรองลูกค้าและระดับเก็บใน URL เช่นเดียวกับ `q`

## ขั้นที่ 0: บันทึกแผน (ทำก่อนแก้โค้ด)
สร้าง `docs/plans/day1-ticket-intake.md` เป็นสำเนาของแผนนี้ทั้งหมด

## ขั้นที่ 1: API

1. **ออกเลข** (`ticket-code.ts`): เรียงตามค่าตัวเลข `CAST(substr(code, 4) AS INTEGER)` แก้บั๊ก ND-9/ND-10
2. **channel**: เพิ่ม `TICKET_CHANNELS` และคอลัมน์ใน `schema.ts` แล้ว `npm run db:generate`; ตรวจว่า SQL เป็น `ALTER TABLE ... ADD` พร้อม default
3. **สร้าง Ticket**: `POST /` ตอบ 201; JSON เสียตอบ 400 `INVALID_JSON`; ใน `createTicket` ตรวจสัญญาด้วย `isContractActive()` (`contract-service.ts`) กับวันที่ไทยของ `now`; ตรวจ `siteId` (ถ้าส่งมา) ว่าเป็นของลูกค้า; ชน unique ของ `code` ให้ออกเลขใหม่ ไม่เกิน 3 ครั้ง
4. **ข้อความ 422** ตาม design.md §7 เช่น "บันทึกไม่ได้ สัญญา MA-2568-031 สิ้นสุดแล้วเมื่อ 30 ก.ย. 2569 เลือกสัญญาที่ยังใช้งานอยู่ หรือแจ้งผู้ดูแลลูกค้า"
5. **ค้นหา/กรอง**: Zod `listTicketsQuery` (`q`, `status`, `tier`, `customerId`; ค่าว่างถือว่าไม่ส่ง; เงื่อนไขรวมกันแบบ AND); จับคู่ `q` ด้วยฟังก์ชันใน TypeScript หลัง join (ไม่ต้อง escape LIKE); เพิ่ม `contractNumberMatched`; ยังใช้ `toTicketRow` และ `sortByCodeDesc` จาก legacy โดยไม่แก้

## ขั้นที่ 2: UI (เริ่มเมื่อขั้นที่ 1 ผ่านเทสต์และ typecheck)

1. อ่าน `01-ticket-list.png` และ `01-ticket-list.html` อีกครั้ง
2. แถบบน: ช่องค้นหา (`/` โฟกัส ยกเว้นขณะพิมพ์ใน input หรือกดร่วม Ctrl/Alt/Meta) และปุ่มหลัก "รับแจ้งเหตุ" ไอคอน `plus`
3. ตัวกรองลูกค้า (`GET /api/customers`) และระดับสัญญา ใช้ `<select>` ของเบราว์เซอร์
4. Dialog ใช้ `<dialog>` ของเบราว์เซอร์: ลูกค้า, สัญญา (`GET /api/contracts?customerId=`; เปลี่ยนลูกค้าแล้วล้างสัญญา), เรื่อง, ระดับ, ช่องทาง, ต้องไปหน้างาน; ไม่เลือกลูกค้า/สัญญาบันทึกไม่ได้พร้อมข้อความบอกเหตุ; แสดง Error จาก API ใน Dialog โดยคงค่าที่กรอก; กันกดส่งซ้ำ
5. ตาราง: ใช้ `SlaFuse` และ `EngineerCell` ที่มีอยู่, เส้นสีซ้าย 3px ตาม `sla.state` (หยุดนับไม่มีเส้น และ ok ไม่มีเส้นตาม Mockup)
6. ใช้ token ใน `novadesk.css` และไอคอน `lucide-react` เท่านั้น

## ไฟล์ที่จะแก้
- `apps/api/src/db/schema.ts`
- `apps/api/src/modules/tickets/`: `ticket-code.ts`, `ticket-schema.ts`, `ticket-service.ts`, `ticket-routes.ts`, `tickets.test.ts`
- `apps/api/src/lib/errors.ts` (helper 422)
- `apps/web/src/lib/api.ts` (`postJson`, type ใหม่)
- `apps/web/src/pages/TicketListPage.tsx`
- `apps/web/src/components/AppLayout.tsx` (จัดพื้นที่ให้แถบบน)
- `apps/web/src/components/SlaFuse.tsx`, `EngineerCell.tsx` (เฉพาะถ้าต้องปรับให้ตรง Mockup)

## ไฟล์ที่จะสร้าง
- `apps/api/drizzle/0002_*.sql` และ snapshot (สร้างด้วย `db:generate`; `_journal.json` อัปเดตเอง)
- `apps/api/src/lib/thai-date.ts` (วันที่ไทย YYYY-MM-DD และแบบ พ.ศ. ด้วย `Intl`)
- `apps/api/src/modules/tickets/ticket-search.ts` (กติกาจับคู่)
- `apps/web/src/components/`: `TopBar.tsx`, `TicketSearchBox.tsx`, `TicketFilters.tsx`, `NewTicketDialog.tsx`, `Toast.tsx`

## เทสต์ (`tickets.test.ts`, `app.request()` + `seedBasic`)

| เรื่อง | กรณีปกติ | กรณีขอบ |
|---|---|---|
| POST (AC-1) | 201 บันทึกครบทุกฟิลด์รวม channel และมี event | ขาดฟิลด์, priority 0/5/1.5, channel นอกรายการ, title ว่างหรือ 201 ตัว: 400; JSON เสีย: 400 |
| สัญญา (AC-2) | สัญญาที่ใช้งานอยู่ผ่าน | ของลูกค้าอื่น, ไม่มีจริง, สิ้นสุด (ตรวจข้อความไทย), ยังไม่เริ่ม: 422; วันสิ้นสุดวันสุดท้ายผ่าน; ข้ามเที่ยงคืนไทย (`2026-12-31T17:00Z` กับ MA-2569-003) ไม่ผ่าน; siteId ของลูกค้าอื่น: 422; ถูกปฏิเสธแล้วไม่มีแถวใหม่ |
| เลข (AC-3) | ได้ ND-2045, `new`, `reportedAt` = TEST_NOW | ฐานว่าง ND-1; ND-9 → ND-10 → ND-11; ND-9999 → ND-10000 → ND-10001; สร้างพร้อมกันสองรายการได้เลขต่างกัน |
| `q` (AC-4) | ตาราง API-01 ถึง API-12 ในสเปก (เลข Ticket, เรื่อง, ลูกค้า, เลขสัญญา) | API-13 (100/101 ตัว), API-14 (สัญญาหมดอายุแต่ Ticket ค้าง) |
| กรอง (AC-4) | `status`, `tier`, `customerId` ทีละตัว | รวมกับ `q`; `status=resolved` ได้ ND-2001; ค่า enum ผิด: 400; customerId ไม่มีจริง: ผลว่าง |

**เทสต์เฉพาะ: ลูกค้าไม่ใช่เจ้าของสัญญา** (เพิ่มตามที่ผู้ใช้ขอ)
- ส่ง `customerId: 'cus-vejthara'` กับ `contractId: 'ma-2569-003'` (สัญญาของ `cus-napalai-logis` ที่ยังใช้งานอยู่)
- ต้องได้ 422 รูปแบบ `{ error: { code, message } }` ข้อความไทยบอกว่าสัญญา MA-2569-003 ไม่ใช่ของลูกค้าที่เลือก และให้เลือกสัญญาของลูกค้ารายนี้ (ไม่เปิดเผยชื่อเจ้าของสัญญา)
- จำนวนแถวใน `tickets` และ `ticket_events` ต้องเท่าเดิม และ Ticket ถัดไปที่สร้างสำเร็จยังได้ ND-2045

เทสต์ `createTicket` เดิมต้องเพิ่ม `channel`

## วิธีตรวจผล
1. หลังขั้นที่ 1: `npm test`, `npm run typecheck`
2. `npm run db:reset` (ลบฐานข้อมูลพัฒนาในเครื่อง) แล้ว `npm run dev`
3. ตรวจด้วยมือ: UI-01 ถึง UI-10 ในสเปก; ตัวกรองร่วมกับค้นหา; Dialog กรณีสำเร็จ, ไม่เลือกสัญญา, เลือก MA-2568-031, API ล่ม; ใช้คีย์บอร์ดล้วนและ Esc
4. `npm run shot -- /tickets` และ `/tickets?q=2569-014` เทียบกับ `01-ticket-list.png`; ภาพ Dialog ตรวจด้วยมือ
5. `git diff --stat` ยืนยันว่าไม่มีการแก้ `legacy/`, Migration เดิม หรือ dependencies
6. สรุปไฟล์ที่แก้และสิ่งที่ยังไม่ได้ทำ

## สิ่งที่อยู่นอกขอบเขต
- แท็บกรอง, ตัวกรองทีม/ช่าง, เรียงตาม SLA, แบ่งหน้า, เมนูซ้ายครบชุด, คำโปรยจำนวนสัญญา
- การส่งช่างและลิงก์ "ส่งช่าง", หน้ารายละเอียด Ticket, Dashboard
- description และหน้างานในฟอร์ม
- SLA Engine: ใช้ `legacy/sla.ts` ตาม AC-6 จึงยังไม่นับเวลาทำการ วันหยุด และช่วงหยุดนับ ข้อความ SLA จะต่างจาก Mockup และยังไม่ครบตาม design.md §9.5
- การบันทึก Ticket กับ event ใน transaction เดียว
- ติดตั้ง Package ใหม่ (รวมเครื่องมือเทสต์ฝั่งเว็บ), แก้ `legacy/` หรือ Migration เดิม
