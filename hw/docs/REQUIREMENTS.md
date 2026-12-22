# Requirements · SiteGate (แทร็ก A · ข้อ 7)

อ้างอิง: [USER-STORIES.md](USER-STORIES.md) · โจทย์กลางและ `problems/07_sitegate.md`
tag: `hw-40a-jfk4by`

## 1. Functional Requirements (FR)

| ID | ข้อกำหนด |
|---|---|
| FR-01 | เข้าสู่ระบบด้วย 4 บัญชี (`staff1` `staff2` `reviewer1` `admin1`) รหัสผ่านผิดเข้าไม่ได้ แสดง `login-error` |
| FR-02 | ควบคุมสิทธิ์ตามบทบาท (G12): หน้าที่ไม่มีสิทธิ์ → กลับ `/login` หรือ 403 |
| FR-03 | หน้า `/submit` เลือกหลายไฟล์ภาพ (`submit-files`) ติ๊กด่วน (`submit-urgent`) กดส่ง (`submit-send`) |
| FR-04 | ตรวจชุดก่อนบันทึก: ขนาดชุด (G1) · ชนิด/ขนาดไฟล์ (G2) · ขนาดชุดด่วน (G3) · ผิดข้อใดปฏิเสธทั้งชุด ไม่บันทึกรายการใด แสดง `submit-error` |
| FR-05 | ตรวจเพดานคิวปกติ (G6) ก่อนบันทึก เกิน → HTTP 429 + `Retry-After` · ชุดด่วนข้ามการตรวจนี้ |
| FR-06 | บันทึกทุกรายการลง PostgreSQL (Outbox) สถานะ `QUEUED` พร้อม unit, urgent, เวลารับ |
| FR-07 | Dispatcher หยิบรายการตามลำดับ G4 ด้วย `FOR UPDATE SKIP LOCKED` ตั้ง `PROCESSING` และเลข `seq` ตอนหยิบครั้งแรก |
| FR-08 | Dispatcher เรียก `AI_BASE_URL` ด้วย HTTP 1 คำขอต่อ 1 รายการ พร้อม `Authorization: Bearer <AI_API_KEY>` บันทึก `X-Upstream` `X-Request-Id` และผลดิบ |
| FR-09 | ลองซ้ำตาม G5: ส่งรวมไม่เกิน 3 ครั้ง · timeout 60 วินาที · ครบ 3 → `ERROR` |
| FR-10 | เว็บคิดสถานะจากผลโมเดล (P, NH, NM, NV) ด้วย R1–R4 และ G7 ในโค้ดชุดเดียวทั้งโหมด mock และ GPU |
| FR-11 | หน้า `/results` แสดงทุกรายการที่มีสิทธิ์เห็นในหน้าเดียว (≥ 300 แถว) รายการใหม่อยู่บน พร้อมแอตทริบิวต์ `data-*` ตามสเปก |
| FR-12 | แก้ผล (G8): เฉพาะ `reviewer` · เหตุผล ≥ 10 ตัวอักษรหลัง trim · เก็บสถานะเดิม ผู้แก้ เวลา |
| FR-13 | หน้า `/report` รายงานรายวันต่อหน่วย (G9 G10) เลือกวันด้วย `report-date` ค่าเริ่มต้นวันนี้ Asia/Bangkok |
| FR-14 | ปุ่ม `report-export-csv` ส่งไฟล์ CSV คอลัมน์ `date,unit,total,ok,warn,alert,invalid,error,ok_rate` (G11) |
| FR-15 | หน้า `/telemetry` (เฉพาะ admin): `telemetry-pending` และ `upstream-row` ต่อ upstream (`up`/`down` และ `data-count`) |
| FR-16 | ทุกหน้ามี `build-stamp`: `STUDENT_TAG` · `AI_MODE` · commit สั้น · เวลา UTC ของเซิร์ฟเวอร์ |
| FR-17 | API ทดสอบ (`ENABLE_TEST_API=1` + `X-Test-Key`): `POST /api/test/reset` · `POST /api/test/dispatcher` |
| FR-18 | `GET /api/health` ตอบ `{"status":"ok"}` |
| FR-19 | `mock-ai-0/1` ตอบตามชื่อไฟล์ `p<P>_nh<NH>_nm<NM>_nv<NV>` · `poison` → 500 ทุกครั้ง · `fail2` → 500 สองครั้งแรก |
| FR-20 | ส่งรายการที่เป็น `ERROR` ใหม่ได้ (เป็นรายการใหม่ในชุดใหม่) |
| FR-21 | โหมด `BUG_MODE=1` ทำให้กติกาผิด 3 ข้อ (ดู BUGS-SECRET.md) ใช้ทดสอบ D5 |

## 2. Business Rules

### 2.1 กติกากลาง G1–G12

| รหัส | กติกา | ต่ำกว่าเส้น / เท่ากับเส้น / สูงกว่าเส้น (3 จุด) |
|---|---|---|
| G1 | ชุดละ 1–30 รายการ | 0 → ปฏิเสธ · **30 → รับ** · 31 → ปฏิเสธ (และ 1 → รับ) |
| G2 | ภาพ JPG/PNG ≤ 5 MB · ผิดรายการเดียวปฏิเสธทั้งชุด | 5×1024×1024 − 1 → รับ · **5×1024×1024 → รับ** · +1 ไบต์ → ปฏิเสธ · ไฟล์ `.gif` → ปฏิเสธ |
| G3 | ชุดด่วน ≤ 5 รายการ | 4 → รับ · **5 → รับ** · 6 → ปฏิเสธทั้งชุด |
| G4 | ด่วนก่อนปกติ แต่ติดกันไม่เกิน 4 เมื่อมีปกติรอ | ด่วนติดกัน 3 → ถัดไปด่วนได้ · **ติดกัน 4 → ถัดไปต้องปกติ** · ไม่มีปกติรอ → ด่วนต่อได้ไม่จำกัด |
| G5 | ลองซ้ำรวม ≤ 3 ครั้ง | ล้มเหลว 2 แล้วสำเร็จครั้งที่ 3 → ผลปกติ (`attempts`=3) · **ล้มเหลว 3 → `ERROR`** · ไม่มีครั้งที่ 4 |
| G6 | P+n ≤ 200 รับ · เกิน → 429 + `Retry-After` = max(60, ⌈(P+n−200)÷8⌉×60) | P+n = 199 → รับ · **200 → รับ** · 201 → 429 `Retry-After: 60` · (P+n=208 → 60 · 209 → 120) |
| G7 | `INVALID` > `ALERT` > `WARN` > `OK` | `p16_nh1` → INVALID · `p5_nm1_nv3` → ALERT · `p4_nm1_nv1` → WARN |
| G8 | แก้ผลเฉพาะ reviewer · เหตุผล ≥ 10 ตัวอักษร (trim, Unicode code point) | 9 → ปฏิเสธ · **10 → รับ** · 11 → รับ |
| G9 | อัตราปกติ = OK ÷ (OK+WARN+ALERT) × 100 ปัดครึ่งขึ้น 1 ตำแหน่ง · ใช้สถานะหลังแก้ · ไม่นับ INVALID/ERROR · ตัวหาร 0 → `NA` · วันตาม Asia/Bangkok | ส่งเวลา 23:59:59+07 กับ 00:00:00+07 ตกคนละวัน · ตัวหาร 0 → `NA` · 0.05 → ปัดขึ้นเป็น 0.1 |
| G10 | อัตราปกติ < 90.0 → แดง | 89.9 → แดง · **90.0 → ไม่แดง** · 90.1 → ไม่แดง |
| G11 | CSV: `date,unit,total,ok,warn,alert,invalid,error,ok_rate` | หัวคอลัมน์ครบตามลำดับ · `ok_rate` = `NA` เมื่อหาร 0 |
| G12 | staff: ส่ง+ดูของหน่วยตัวเอง · reviewer: ดูทุกหน่วย แก้ผล ดูรายงาน · admin: `/telemetry` อย่างเดียว | ตามเมทริกซ์สิทธิ์ข้อ 4 |

ข้อควรระวัง: ค่าที่เป็นร้อยละเทียบด้วยจำนวนเต็ม (เช่น 90.0 → 900 หน่วย 0.1%) · ตัวอักษรนับเป็น Unicode code point หลัง trim

### 2.2 กติกาเฉพาะข้อ R1–R4

ตัวแปรจากโมเดล: `P` (Person) · `NH` (NO-Hardhat) · `NM` (NO-Mask) · `NV` (NO-Safety Vest)

| รหัส | เรื่อง | เงื่อนไข | สถานะ |
|---|---|---|---|
| R1 | หมวกนิรภัย | NH ≥ 1 | `ALERT` |
| R2 | หน้ากาก | NM = 1 | `WARN` |
|  |  | NM ≥ 2 | `ALERT` |
| R3 | เสื้อสะท้อนแสง | NV ≥ 1 และ NV×100 ≤ 50×P | `WARN` |
|  |  | NV ≥ 1 และ NV×100 > 50×P | `ALERT` |
| R4 | จำนวนคน | P = 0 หรือ P ≥ 16 | `INVALID` |
| — | ไม่เข้ากติกาใด | — | `OK` |

ค่าขอบ 3 จุดของทุกเส้น:

| กติกา | เส้น | ต่ำกว่า | เท่ากับ | สูงกว่า |
|---|---|---|---|---|
| R1 | NH = 1 | `p5_nh0_nm0_nv0` → OK | `p5_nh1_nm0_nv0` → ALERT | `p5_nh2_nm0_nv0` → ALERT |
| R2 | NM = 1 | `p5_nh0_nm0_nv0` → OK | `p5_nh0_nm1_nv0` → WARN | `p5_nh0_nm2_nv0` → ALERT |
| R2 | NM = 2 | `p5_nh0_nm1_nv0` → WARN | `p5_nh0_nm2_nv0` → ALERT | `p5_nh0_nm3_nv0` → ALERT |
| R3 | NV÷P = 50% | `p4_nh0_nm0_nv1` (25%) → WARN | `p4_nh0_nm0_nv2` (50%) → WARN | `p4_nh0_nm0_nv3` (75%) → ALERT |
| R4 | P = 1 | `p0_nh0_nm0_nv0` → INVALID | `p1_nh0_nm0_nv0` → OK | `p2_nh0_nm0_nv0` → OK |
| R4 | P = 16 | `p15_nh0_nm0_nv0` → OK | `p16_nh0_nm0_nv0` → INVALID | `p17_nh0_nm0_nv0` → INVALID |

เกณฑ์สีแดงรายงานของข้อนี้ (G10): อัตราปกติ < **90.0**
รูปแบบจำลอง: ชื่อไฟล์ผิดรูปแบบ (เช่น `gate.jpg`) = `p3_nh0_nm0_nv0` → `OK`

## 3. Non-Functional Requirements (NFR)

| ID | ด้าน | ข้อกำหนด (วัดได้) | วิธีวัด |
|---|---|---|---|
| NFR-01 | ประสิทธิภาพ (SLO) | p95 ของ `latency_ms` ≤ **500 ms** และ error rate < **1%** ต่อขั้นผู้ใช้พร้อมกัน | `loadgen` บนเครื่องเช่า → `summary.json` |
| NFR-02 | คุณภาพโมเดล | `f1_no_hardhat` ของโมเดลที่เทรน ≥ **0.800** บนชุดวัดผลลับ 82 ภาพ | `hw_checker` จาก `predictions.jsonl` |
| NFR-03 | ผลของการเทรน | `f1_no_hardhat`(trained) − `f1_no_hardhat`(baseline epoch 3) ≥ **0.050** | เทียบ 2 ไฟล์ predictions |
| NFR-04 | ความพร้อมใช้ (Failover) | ปิด GPU 1 ที่วินาที 30: error ของช่วง [40, 90) = **0** | `failover_timeline.json` + `nginx_error.log` |
| NFR-05 | ความถูกต้องของการทดสอบ | ชุด 30 รายการได้สถานะสุดท้ายครบภายใน **60 วินาที** (โหมด mock, `MOCK_DELAY_MS=200`) | Playwright V1–V16 |
| NFR-06 | การเปิดระบบ | `/api/health` ตอบ 200 ภายใน **600 วินาที** หลัง `docker compose up -d --build` โดยไม่แก้ไฟล์ | สคริปต์ตรวจ |
| NFR-07 | ความปลอดภัย | API key ไม่อยู่ใน repository ทุก branch · NGINX ตรวจ key · เปิดออกอินเทอร์เน็ตเฉพาะพอร์ต 8080 · ห้ามส่งภาพชุดลับออกนอกเครื่องเช่า | ตรวจ checklist ก่อนส่ง · K8 |
| NFR-08 | การตรวจสอบย้อนหลัง | ทุก `request_id` ในไฟล์ผล พบใน `nginx_access.log` 1 : 1 | K7 |
| NFR-09 | ความต่อเนื่องของข้อมูล | คำขอไม่สูญหายเมื่อเว็บรีสตาร์ต: รายการ `PROCESSING` ค้างเกิน timeout ถูกคืนเป็น `QUEUED` | ทดสอบ restart |
| NFR-10 | เวลาเทรน | ช่วง `train` ≤ **60 นาที** · epoch ≥ 10 | `train-log.csv` + heartbeat |
| NFR-11 | ความซ้ำได้ | seed = `int(sha256(NONCE)[:8], 16)` บันทึกใน `train-config.json` | K2 |
| NFR-12 | การเข้าถึงข้อมูล | staff ไม่เห็นข้อมูลของหน่วยอื่นไม่ว่าทาง UI หรือ API | V14 |

## 4. เมทริกซ์สิทธิ์ (G12)

| หน้า/ความสามารถ | staff (ของหน่วยตัวเอง) | reviewer | admin |
|---|---|---|---|
| `/submit` ส่งงาน | ✔ | ✘ | ✘ |
| `/results` ดู | ✔ เฉพาะหน่วยตัวเอง | ✔ ทุกหน่วย | ✘ |
| แก้ผล (`override-*`) | ✘ | ✔ | ✘ |
| `/report` + CSV | ✘ | ✔ | ✘ |
| `/telemetry` | ✘ | ✘ | ✔ |

## 5. ตาราง User Story → Requirement

| User Story | FR | BR | NFR |
|---|---|---|---|
| US-01 | FR-03 FR-06 FR-11 | G1 | NFR-05 |
| US-02 | FR-04 | G1 | — |
| US-03 | FR-04 | G2 | — |
| US-04 | FR-03 FR-04 FR-11 | G3 | — |
| US-05 | FR-07 | G4 | — |
| US-06 | FR-10 | R1 G7 | — |
| US-07 | FR-10 | R2 G7 | — |
| US-08 | FR-10 | R3 G7 | — |
| US-09 | FR-10 | R4 G7 | — |
| US-10 | FR-10 | G7 | — |
| US-11 | FR-12 | G8 G12 | — |
| US-12 | FR-12 FR-11 | G8 | — |
| US-13 | FR-02 FR-11 | G12 | NFR-12 |
| US-14 | FR-02 FR-15 | G12 | NFR-12 |
| US-15 | FR-13 | G9 | — |
| US-16 | FR-13 | G10 | — |
| US-17 | FR-14 | G11 | — |
| US-18 | FR-08 | — | NFR-01 |
| US-19 | FR-08 FR-10 | — | NFR-02 NFR-03 NFR-10 NFR-11 |
| US-20 | FR-05 | G6 | — |
| US-21 | FR-05 | G6 G3 | — |
| US-22 | FR-08 FR-15 | — | NFR-04 NFR-07 NFR-08 |
| US-23 | FR-09 FR-20 | G5 | NFR-09 |
| US-24 | FR-11 | — | — |

ทุก FR (FR-01…FR-21) ถูกอ้างจาก User Story หรือรองรับการตรวจ: FR-01 FR-16 FR-17 FR-18 FR-19 FR-21 เป็นข้อกำหนดของ "ข้อกำหนดของเว็บเพื่อการตรวจ" ในโจทย์กลาง
