# Exploratory Testing Notes · SiteGate (แทร็ก A · ข้อ 7) · ระยะ D1

วันที่ทำ: 2026-12-22 · เว็บโหมด mock (`BUG_MODE=0`) ที่ `http://host.docker.internal:3440` (stack `sg40a`)
เครื่องมือ: Playwright 1.49.1 (Chromium) ใน Docker รันสคริปต์สำรวจ [`e2e/explore/explore.mjs`](e2e/explore/explore.mjs)
(ฝั่งนี้ `playwright-cli`/Playwright MCP บนเครื่องโฮสต์ใช้ไม่ได้ จึงใช้ Playwright library ใน container แทน)
บันทึกด้านล่างคือสิ่งที่สคริปต์พิมพ์ออกมาจริง ดิบอยู่ที่ `evidence/explore/observations.json` (60 รายการ) · ภาพหน้าจอ `evidence/explore/*.png`
การสำรวจทำตาม [CHARTERS.md](CHARTERS.md) CH-1…CH-5 · ไม่มีข้อมูลที่เขียนเพิ่มจากสิ่งที่ไม่ได้สังเกตจริง

## ผลสรุป

| ประเภท | จำนวน |
|---|---|
| พฤติกรรมตรงตาม REQUIREMENTS | ส่วนใหญ่ (รายละเอียดด้านล่าง) |
| ข้อสังเกต/ช่องว่างของสเปก (ไม่ใช่บั๊กชัดเจน) | 6 (O-1…O-6) |
| ข้อบกพร่องของสคริปต์ของฉันที่เจอระหว่างสำรวจ | 1 (S-1) · แก้แล้ว |
| บั๊กเว็บที่ชัดเจนผิดสเปก | 0 |

## CH-1 · Auth / RBAC

- หน้า `/login` มี `login-username` `login-password`(type=password) `login-submit` และ `build-stamp` · `build-stamp` = `hw-40a-jfk4by · mock · nogit · 2026-12-22T08:48:02.758Z`
  - ส่วน commit แสดง `nogit` เพราะ repository นี้ยังไม่มี commit (DESIGN §11 บอกไว้) · จะเปลี่ยนเป็นรหัสสั้นเมื่อมี commit
- หน้าแรกหลังล็อกอิน: `staff1/staff2` → `/submit` · `reviewer1` → `/results` · `admin1` → `/telemetry` · แถบเมนูแสดงเฉพาะลิงก์ที่มีสิทธิ์ (staff: ส่งงาน ผลตรวจ · reviewer: ผลตรวจ รายงาน · admin: สถานะระบบ) และ `ชื่อ (role · หน่วย)`
- เมทริกซ์หน้า (ผล `status@หน้าสุดท้าย` หลังตาม redirect):

| บทบาท | /submit | /results | /report | /telemetry |
|---|---|---|---|---|
| staff1, staff2 | 200 | 200 | 200→`/login` | 200→`/login` |
| reviewer1 | 200→`/login` | 200 | 200 | 200→`/login` |
| admin1 | 200→`/login` | 200→`/login` | 200→`/login` | 200 |
| ไม่ล็อกอิน | →`/login` | →`/login` | →`/login` | →`/login` |

  ทุกหน้าถูกพากลับ `/login` (ตรงกับ "กลับ `/login` หรือ 403") · `/` เปลี่ยนไปหน้าแรกของบทบาท · `/nope` ตอบ 404
- เมทริกซ์ API: staff1 `GET /api/results`=200, `/api/report`=`/api/report/csv`=`/api/telemetry`=403 · reviewer1 `results/report/csv`=200, `telemetry`=403 · admin1 `results/report/csv`=403, `telemetry`=200 · ไม่ล็อกอินทุก API (ยกเว้น health)=401 · `GET /api/health`=200 ทุกกรณี
- ล็อกอินล้ม 7 แบบ (รหัสผิด · ผู้ใช้ไม่มี · ว่างทั้งคู่ · ` staff1 ` มีช่องว่าง · `STAFF1` ตัวใหญ่ · รหัสตัวเล็ก · `' OR 1=1 --`) → ทั้งหมดแสดง `login-error` ข้อความเดียวกันคือ `ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง` (ไม่แยกว่าชื่อผิดหรือรหัสผิด = ไม่รั่วว่าบัญชีมีอยู่) ชื่อผู้ใช้ไวต่อตัวพิมพ์ใหญ่เล็กและช่องว่าง
- Logout แล้วกดปุ่มย้อนกลับของเบราว์เซอร์: อยู่ที่ `/login` ไม่เห็นแถวผลใด (0 แถว) · `GET /api/results` หลัง logout = 401

## CH-2 · ขอบเขตของชุดและไฟล์ (หน้า `/submit`)

ข้อความผิดพลาดจริงที่แสดงใน `submit-error`:

| การกระทำ | ผล |
|---|---|
| กดส่งโดยไม่เลือกไฟล์ | `ต้องเลือกไฟล์อย่างน้อย 1 ไฟล์` (ตรวจฝั่งหน้าเว็บ ไม่เรียก API) |
| 31 ไฟล์ | `ชุดละไม่เกิน 30 ไฟล์ (ส่งมา 31)` |
| ไฟล์ `a.gif` | `ไฟล์ a.gif ต้องเป็นภาพ JPG หรือ PNG ที่เปิดได้จริง` |
| 5×1024×1024+1 ไบต์ | `ไฟล์ big.jpg ใหญ่เกิน 5 MB` |
| ด่วน 6 ไฟล์ | `ชุดด่วนมีได้ไม่เกิน 5 ไฟล์ (ส่งมา 6)` |
| `notes.txt` (ไบต์เป็น JPEG) | `ไฟล์ notes.txt ต้องเป็นภาพ JPG หรือ PNG ที่เปิดได้จริง` (ตรวจนามสกุล) |

- หลังความพยายามที่ถูกปฏิเสธทั้ง 6 ครั้ง ไม่มีแถวใดถูกบันทึก (แถวใน `/results` มาจาก 5 ชุดที่ถูกรับเท่านั้น = 6 แถว) ✔ G1–G3 "ปฏิเสธทั้งชุด"
- ที่ถูก**รับ**: `.JPG` ตัวพิมพ์ใหญ่ (→ `p5_nh1_nm0_nv0_UP.JPG` = ALERT ถูกต้อง) · ชื่อไฟล์ภาษาไทย (`…_ไทย.jpg`) · ชื่อยาว 200 ตัวอักษร · ชื่อซ้ำกัน 2 ไฟล์ในชุดเดียว (ได้ 2 แถว คนละ `seq` 5 และ 6)
- ชื่อไฟล์ที่เป็น HTML `<img src=x onerror=alert(1)>.jpg` ถูกรับ และแสดงเป็นข้อความ (ตรวจแล้วไม่มี element `img[src=x]` เกิดใน DOM ของ `/results`) = ไม่มี XSS ผ่านชื่อไฟล์ในหน้านี้
- กด `submit-send` สองครั้งติด (`dblclick`) กับ 1 ไฟล์ → ได้ **1 แถว** (ปุ่มถูก disable ระหว่างส่ง)
- `seq` ของ 6 แถวที่รับ: 1–6 ไม่ซ้ำ ตามลำดับที่ส่ง

## CH-3 · คิวและลองซ้ำ (สำรวจเบา ๆ · ส่วนละเอียดอยู่ใน TC-G4/G5/G6)

- ชุด 5 รายการที่มี `poison` 1 รายการ เสร็จครบ (สถานะสุดท้ายทุกแถว) ใน **8.7 วินาที** จากส่งชุดจนครบ · `poison` = `ERROR` `attempts=3` · อีก 4 รายการ `attempts=1`
- `data-original-status` ของ `ERROR` = `ERROR`

## CH-4 · แก้ผล รายงาน CSV telemetry

- ปุ่ม `override-open` มีบน 4 จาก 5 แถว: **ไม่มีบนแถว `ERROR`** (แสดงเฉพาะรายการ `DONE`) · ตรงกับ state diagram (ERROR → จบ)
- กล่องแก้ผล: ค่าเริ่มต้นของ `override-status` = สถานะปัจจุบัน (`ALERT`) · ตัวเลือก `OK/WARN/ALERT/INVALID` (ไม่มี `ERROR/QUEUED`)
- กด `override-submit` โดยเหตุผลว่าง → `override-error` = `เหตุผลต้องยาวอย่างน้อย 10 ตัวอักษร (ไม่นับช่องว่างหัวท้าย)`
- รายงานเริ่มต้น: `report-date` = `2026-12-22` ตรงกับวันที่ Asia/Bangkok · มี `report-row` 2 แถว (`U1`, `U2`) เสมอ แม้ U2 ไม่มีข้อมูล (`total=0 ok-rate=NA alert=none`)
- ข้อมูล U1 = OK 1 · WARN 1 · ALERT 1 · INVALID 1 · ERROR 1 → `total=5 ok-rate=33.3 alert=red` (1/3 = 33.3 ถูกต้อง · INVALID/ERROR ไม่เข้าตัวหาร)
- เปลี่ยนวันเป็น `2020-01-01` → ทั้งสองหน่วย `total=0 ok-rate=NA alert=none`
- CSV (reviewer1): `date,unit,total,ok,warn,alert,invalid,error,ok_rate` + แถว `2026-12-22,U1,5,1,1,1,1,1,33.3` และ `2026-12-22,U2,0,0,0,0,0,0,NA` · staff1 → 403 · `GET /api/report?date=not-a-date` → 400
- `/telemetry` (admin1): `telemetry-pending`=0 · `upstream-row` 2 แถว (`172.19.0.2:8000`, `172.19.0.4:8000`)

## CH-5 · อื่น ๆ

- `GET /api/test/reset` (ผิด method) → 405 · `POST /api/test/dispatcher` ด้วย `{"paused":"maybe"}` → 400
- `POST /api/auth/login` ด้วย body ที่ไม่ใช่ JSON → 401 (ไม่ 500)
- `POST /api/batches` ไม่มี field `files` → 400
- header ตอบของ `/api/health` ไม่มี `Server`/`X-Powered-By` (ไม่เปิดเผยเวอร์ชัน)

## ข้อสังเกตที่ควรตัดสินใจ (ไม่ใช่บั๊กชัดเจน)

| # | สิ่งที่เห็น | หมายเหตุ / การจัดการ |
|---|---|---|
| O-1 | `upstream-row` ของทั้ง 2 upstream เป็น `down` หลังชุดที่มี `poison` (นับ 5 และ 2) | สเปกกำหนด `down` เมื่อ "คำขอล่าสุดที่ส่งไป upstream นี้ล้มเหลว" และ `poison` ตอบ 500 จึงตรงสเปก · ผลกระทบ: TC-FO-1 ต้องรันกับชุดที่ไม่มี `poison` (ทำแล้ว) |
| O-2 | `POST /api/batches` ฟิลด์ `urgent="yes"` ถูกรับและทำเป็นด่วน (`"urgent":t…` ในคำตอบ) · ไม่มีฟิลด์ `urgent` → ไม่ด่วน | สเปกไม่ได้กำหนดค่าที่ยอมรับ · UI ส่ง `true/false` เสมอ จึงไม่กระทบผู้ใช้ · ไม่ทำ TC |
| O-3 | แก้ผลเป็นสถานะเดิม (ALERT→ALERT) พร้อมเหตุผล 5,000 ตัวอักษร → ปิดกล่องโดยไม่มี error | G8 ไม่ได้ห้าม · ไม่มีเพดานความยาวเหตุผล · ไม่ทำ TC (ไม่มีกติการองรับ) |
| O-4 | `build-stamp` แสดง `nogit` | เพราะยังไม่มี commit ใน repository · ตรวจซ้ำหลัง commit (TC-STAMP-1 ยอม `nogit` หรือรหัสสั้น) |
| O-5 | `POST /api/items/<uuid ไม่มีจริง>/override` ด้วยบัญชี staff1 → 403 (ไม่ใช่ 404) | เป็นเพราะ staff ไม่มีสิทธิ์อยู่แล้ว ยังไม่ได้ลองกับ reviewer1 ที่ id ไม่มีจริง → ไม่สรุป |
| O-6 | ชื่อผู้ใช้ไวต่อตัวพิมพ์ใหญ่เล็ก/ช่องว่าง (`STAFF1`, ` staff1 ` ถูกปฏิเสธ) | สเปกไม่กำหนด · พฤติกรรมเข้มงวดปลอดภัย |

## ข้อบกพร่องของสคริปต์ที่พบระหว่างสำรวจ

- **S-1 (สคริปต์ผิด · แก้แล้ว):** การส่งชุดผ่าน `APIRequestContext.post({multipart})` ของ Playwright ใส่ field ชื่อ `files` ซ้ำหลายไฟล์ไม่ได้ ได้ HTTP 400 `ต้องเลือกไฟล์อย่างน้อย 1 ไฟล์` (เว็บถูกต้อง) · เปลี่ยนเป็น `fetch` + `FormData` ทั้งในสคริปต์สำรวจและ helper `Api.submit` ของชุด E2E ก่อนเขียนผลทดสอบ

## สิ่งที่ยังไม่ได้สำรวจ

ปุ่มย้อนกลับระหว่างส่งชุด · หลายแท็บพร้อมกัน · เบราว์เซอร์อื่นนอกจาก Chromium · มือถือ (viewport แคบ) · accessibility · ภาพขนาดใหญ่จริง (ใช้ไฟล์ 1×1 pixel + padding เท่านั้น)
