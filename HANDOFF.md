# HANDOFF (4 ธ.ค. 2569) branch `feature/ticket-intake`

## ทำเสร็จวันนี้
- API รับแจ้งเหตุและค้นหา/กรอง Ticket ผูกกับสัญญา MA (commit `a2e513b`)
- UI `/tickets`: คิวงาน, ค้นหา, ตัวกรองลูกค้าและระดับสัญญา, ฟอร์มรับแจ้งเหตุ
- ปรับตาม Mockup: ความกว้างตัวกรอง, เมนูซ้าย, ข้อความ Error จาก API
- แก้ 500 ที่ `/api/tickets` ในเครื่อง โดยรัน Migration `0002_simple_legion` ที่ค้าง
- `npm run typecheck` ผ่าน, `npm test` ผ่าน 81/81

## ไฟล์สำคัญ
- แผน: `docs/plans/day1-ticket-intake.md` / สเปก: `docs/specs/ticket-search.md`
- API: `apps/api/src/modules/tickets/` (`ticket-service.ts`, `ticket-search.ts`)
- Web: `apps/web/src/pages/TicketListPage.tsx`, `apps/web/src/components/NewTicketDialog.tsx`

## ยังค้าง
- ยังไม่ได้ลองเปิดและบันทึกฟอร์มในเบราว์เซอร์
- ยังไม่ได้ไล่ UI-01 ถึง UI-10 ในสเปก และยังไม่ได้ถ่าย `/tickets?q=2569-014`
- ยังไม่ได้เปิด Pull Request (ต้องแนบภาพหน้าจอ)
- นอกขอบเขตแผน: เรียงตาม SLA, แท็บกรอง, ตัวกรองทีม/ช่าง, แบ่งหน้า, เมนูอื่น, ส่งช่าง
- SLA ยังใช้ `legacy/sla.ts`: ไม่นับเวลาทำการ/วันหยุด และข้อความต่างจาก Mockup

## ข้อควรระวังพรุ่งนี้
- หลัง pull หรือสลับ branch ถ้า API ตอบ 500 ให้ตรวจว่ามี Migration ค้างหรือไม่
- `npm run db:reset` ลบข้อมูลในฐานข้อมูลพัฒนาทั้งหมด
- ห้ามเพิ่มโค้ดใน `apps/api/src/legacy/` และห้ามแก้ Migration เดิม
- Logic SLA ใหม่ต้องมี Unit Test ครบทุกระดับสัญญาก่อนแสดงบนหน้าจอ
