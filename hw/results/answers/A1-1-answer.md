# A1-1 · คำตอบของ AI

- ขั้น: A1, A2, A3, A4
- ผู้ตอบ: Claude Code (claude-sonnet-5-5) main session
- พรอมต์ที่ตอบ: [A1-1-prompt.md](A1-1-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../docs/USER-STORIES.md` · `../../docs/REQUIREMENTS.md` · `../../docs/DESIGN.md` · `../../docs/TEST-DATA.md` · `../../docs/BUGS-SECRET.md`

---

[2026-12-22T07:05:53.831Z] กำลังเขียน TEST-DATA และ BUGS-SECRET (A4) ต่อ

[2026-12-22T07:07:25.085Z] ระยะ A ของข้อ 7 เสร็จแล้ว ไฟล์อยู่ที่ `cwn-id40-track-a/hw/docs/`:

| ไฟล์ | เนื้อหา |
|---|---|
| `USER-STORIES.md` | 24 เรื่อง (Must 21, Should 2, Could 1). แต่ละเรื่องมี AC และอ้างบทพูดคุณบอย/คุณเอก/คุณก้อง. US-05 และ US-23 อ้างกติกากลาง G4/G5 เพราะบทสัมภาษณ์ไม่ได้พูดถึงโดยตรง |
| `REQUIREMENTS.md` | FR 21 ข้อ, G1–G12 และ R1–R4 พร้อมค่าขอบ 3 จุด, NFR 12 ข้อ (มีค่า SLO), เมทริกซ์สิทธิ์, ตาราง User Story → FR/BR/NFR |
| `DESIGN.md` | Mermaid 5 ภาพ (Architecture, ER, Sequence, State และภาพ ER ที่รวมตาราง `dispatch_state` ไว้). มีขั้นตอนหยิบงาน 4:1, เพดาน 429 พร้อมสูตร Retry-After, ลองซ้ำ, API contract ของ Dispatcher↔NGINX และสเปก `data-testid` |
| `TEST-DATA.md` | ข้อมูลทดสอบค่าขอบของ R1–R4, G1–G12 และ failover |
| `BUGS-SECRET.md` | บั๊กที่ฝัง 3 ข้อ: R3 (50% พอดีกลายเป็น ALERT), G3 (ด่วน 5 ถูกปฏิเสธ), G6 (P+n=200 ถูกปฏิเสธ) |

- **ตรวจแล้ว:** ผมเขียน rules ขึ้นมาเทียบกับตารางใน `TEST-DATA.md` 23 แถว เจอผิด 1 แถว (`p6_nh0_nm1_nv3` ควรเป็น WARN ไม่ใช่ ALERT) แก้เป็น `nv4` แล้ว
- **ยังไม่ได้ทำ:** สร้างสคริปต์สร้างภาพทดสอบ `_tools/make_test_images.py` (ใส่ไว้ในแผนระยะ B) และยังไม่ได้ commit ไฟล์ใดเลย
- **เวลา:** เหลือไม่ถึง 1 วันถึงเดดไลน์ งานที่ใช้เวลามากคือเว็บ, Playwright, เช่า GPU และเทรน ควรเริ่มเร็วที่สุด

ต่อด้วยระยะ A ของข้อ 2 หรือเริ่มระยะ B และเว็บของข้อ 7?
