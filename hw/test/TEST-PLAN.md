# Test Plan · SiteGate (แทร็ก A · ข้อ 7) · ระยะ D2

tag `hw-40a-jfk4by` · อ้างอิง [REQUIREMENTS.md](../docs/REQUIREMENTS.md) · [DESIGN.md](../docs/DESIGN.md) · [TEST-DATA.md](../docs/TEST-DATA.md) · โจทย์ `07_sitegate.md` §9 · [CHARTERS.md](CHARTERS.md)

> **D3 ทำแล้ว:** Test Plan นี้ถูกตรวจไขว้โดย OpenAI Codex CLI (คนละค่ายกับผู้เขียนแผน = Claude Code · Anthropic) → ผลและการแก้ทุกข้ออยู่ใน [PLAN-REVIEW.md](PLAN-REVIEW.md) · หลักฐานดิบ `evidence/codex-review/` · ฉบับนี้คือฉบับ **หลังแก้ตามผลตรวจ (rev 2 · 2026-12-22)** · TC ใหม่ต่อท้ายหมายเลขเดิม ไม่เปลี่ยนเลข TC เดิม

## 1. ขอบเขตและแนวทาง

- **ในขอบเขต:** เว็บโหมด mock (`AI_MODE=mock`) ผ่านเบราว์เซอร์จริง (Playwright/Chromium ใน Docker) ครอบคลุม FR-01…FR-20, G1–G12, R1–R4 และข้อกำหนดหมวด V1–V16 ของโจทย์กลาง · FR-21 (`BUG_MODE`) ตรวจด้วยขั้นตอน D5 (ดู §7)
- **นอกขอบเขตของแผนนี้ (ระยะ M/C บน GPU เช่า):** NFR-01…NFR-04, NFR-07 (ส่วน key ใน repository / พอร์ต / ภาพลับ), NFR-10, NFR-11 และการทำงานของ `AI_MODE=gpu` · ตรวจในระยะนั้นตามเมทริกซ์ §5.7 (เกณฑ์ · หลักฐาน · เงื่อนไขปิดงาน)
- **ไม่ทดสอบโดยตั้งใจ:** US-24 (กรองหน้าผลตามสถานะ · ลำดับ *Could*) · หน้า `/results` ปัจจุบันไม่มีตัวกรอง จึงไม่มีสิ่งให้ทดสอบ · ถ้าเพิ่มตัวกรองภายหลังต้องเพิ่ม TC "กรอง/รีเซ็ตแล้ว `result-row` และ `data-*` ไม่เปลี่ยน" · ไม่นับในเกณฑ์ E6
- **กลยุทธ์:** ทุก TC เป็น E2E ผ่าน UI (`data-testid`) · ส่วน setup ที่ซ้ำและหนัก (เติมคิว 200 รายการ, สะสมข้อมูลรายงาน) ใช้ API ของเว็บเอง · ผลลัพธ์ที่ตรวจอ่านจากแอตทริบิวต์ `data-*` ในหน้า · ก่อนทุก TC เรียก `POST /api/test/reset` (header `X-Test-Key`) และเปิด Dispatcher · G4 G6 ใช้ `POST /api/test/dispatcher` หยุด→ส่ง→เปิด
- **เทคนิคออกแบบ:** Boundary Value Analysis 3 จุด (ต่ำกว่า/เท่ากับ/สูงกว่า) ทุกเส้นของ R1–R4, G1–G3, G6, G8, G10 · Equivalence Partitioning (บทบาท × หน้า) · Decision table (G7 ลำดับความสำคัญ) · State-based (QUEUED→PROCESSING→DONE/ERROR)
- **ลำดับความสำคัญ:** Must = มีคะแนน V1–V16 หรือเป็นกติกาในโจทย์ หรือเป็น User Story ระดับ Must · Should = ขยายความมั่นใจ/ UX · ทั้งสองระดับรันในทุกรอบ
- **log ของ NGINX ไม่ถูกล้างโดย reset:** TC ที่อ่าน `nginx_access.log` ต้องจดตำแหน่งเริ่มต้น (baseline) ก่อนส่งงาน แล้วตรวจเฉพาะบรรทัดที่เกิดหลังจุดนั้น (`logMark`/`logSince` ใน `lib/sg.ts`) เพื่อไม่ให้ทราฟฟิกของ TC ก่อนหน้าทำให้ผ่านโดยบังเอิญ
- **สิ่งที่ Playwright ทำไม่ได้ (หยุด/พักคอนเทนเนอร์ · รีสตาร์ต · psql · เปลี่ยน env):** สคริปต์โฮสต์ `hw/test/e2e/scripts/hostchecks.mjs` = TC-HOST-1…7 (§4.8) · **ไม่ใช่ Playwright** · ไม่มี GIF · นับแยกจากยอด TC อัตโนมัติ และไม่รวมใน `run.sh`

## 2. สภาพแวดล้อม

| รายการ | ค่า |
|---|---|
| เว็บ | `cd hw/app && cp .env.example .env && WEB_PORT=3440 docker compose -p sg40a up -d --build` (พอร์ต 3440 บนเครื่องทดสอบ · พอร์ตมาตรฐานโจทย์ 3430) |
| ตัวรันทดสอบ | Docker image `sg40a-e2e` (จาก `mcr.microsoft.com/playwright:v1.49.1-jammy` + ffmpeg + gifsicle) · `hw/test/e2e/Dockerfile` · `hw/app/docker-compose.e2e.yml` |
| คำสั่งเดียว | `bash hw/test/e2e/run.sh` (โหมดปกติ) · `bash hw/test/e2e/run.sh bughunt` (D5) |
| URL ที่ตัวรันใช้ | `http://host.docker.internal:3440` (ตั้งด้วย `BASE_URL`) |
| บัญชี | `staff1`(U1) `staff2`(U2) `reviewer1` `admin1` · รหัสผ่าน `Hw-test-pass` |
| config | `.env.example`: `AI_MODE=mock` `ENABLE_TEST_API=1` `TEST_KEY=hw-test-key` `BUG_MODE=0` `MOCK_DELAY_MS=200` |
| หลักฐาน | วิดีโอทุก TC → `hw/evidence/gif/TC-<id>.gif` (ffmpeg palettegen · 5 fps · กว้าง 800 px) · ภาพหน้าจอเมื่อล้ม → `out/artifacts` |
| สคริปต์โฮสต์ | `node hw/test/e2e/scripts/hostchecks.mjs <phase>…` (phase: `store audit g6proc testapi-off restart failover-live timeout` หรือ `all`) · ใช้เฉพาะ container ของโปรเจกต์ `sg40a` |
| เวลาเริ่มระบบ (NFR-06) | `UP=1 bash hw/test/e2e/run.sh` เริ่มจับเวลาก่อน `docker compose up -d --build` หยุดเมื่อ `/api/health` ตอบ 200 ครั้งแรก · พิมพ์และเก็บใน `out/startup-time.txt` · ล้มถ้า > 600 s |
| การรัน | worker เดียว (ระบบมีสถานะเดียว) · timeout ต่อ TC 120 วินาที (ยกเว้น TC-G10-7 = 240 วินาที เพราะเติม 209 รายการ) · ไม่ retry (ผลล้มห้ามถูกกลบด้วยการรันซ้ำ) |

## 3. ข้อมูลทดสอบ

ไฟล์ภาพเป็น JPG/PNG ขนาดเล็กที่สร้างในหน่วยความจำ (ไบต์เหมือน `hw/test/gen-images.mjs`) · ผลของโมเดลมาจากชื่อไฟล์ `p<P>_nh<NH>_nm<NM>_nv<NV>` ตาม TEST-DATA.md · ไฟล์ขนาดขอบเป็น 5×1024×1024 −1/0/+1 ไบต์ · วันที่ย้อนหลังใช้ header `X-Test-Time` (ต้องมี `X-Test-Key`)

ฟิกซ์เจอร์ที่ระบุตายตัว: เหตุผล G8 = `123456789` (9) · `ประชดค่ะ!` (ไทย 9 code point) · `ประชดค่ะ!!` (ไทย 10) · `12345678😀` (9 code point แต่ UTF-16 ยาว 10 → ต้องปฏิเสธ) · `123456789😀` (10 code point → รับ) · PNG ของ TC-MOCK-3 = ไบต์ PNG 1×1 ชื่อ `p5_nh1_nm0_nv0_x.png` (คาด `ALERT` ซึ่งไม่ใช่ `OK` จึงแยกออกจากการ fallback ของชื่อผิดรูปแบบ) · ชื่อ `fail2` = `p5_nh1_nm0_nv0_fail2` (คาด `ALERT`)

## 4. Test Case

### 4.1 Auth · สิทธิ์เริ่มต้น · API ทดสอบ (10 TC)

ขั้นตอนทั่วไป: เปิด `/login` → กรอกบัญชี → ตรวจหน้าที่เข้าถึง/ข้อความ `login-error` · ตรวจ `build-stamp` ทุกหน้า · เรียก API ทดสอบด้วย/ไม่มี key

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-AUTH-1 | four accounts can log in (FR-01, V1) | FR-01 V1 | Must |
| TC-AUTH-2 | wrong password is rejected with login-error (FR-01) | FR-01 V1 | Must |
| TC-AUTH-3 | unknown user and empty credentials are rejected (FR-01) | FR-01 | Should |
| TC-AUTH-4 | logout ends the session (FR-01, FR-02) | FR-01 FR-02 | Should |
| TC-HEALTH-1 | /api/health answers 200 {"status":"ok"} (FR-18, NFR-06) | FR-18 NFR-06 V1 | Must |
| TC-STAMP-1 | build-stamp on every page: tag, mode, commit, UTC time (FR-16) | FR-16 | Should |
| TC-API-1 | test API needs a valid X-Test-Key on both endpoints (none / wrong / empty); rejected calls change nothing: items kept, dispatcher still running (FR-17) | FR-17 | Must |
| TC-NGINX-1 | NGINX refuses `/detect` with no / wrong / non-Bearer Authorization (401) · เรียกตรงจาก runner ผ่าน network ของ compose · positive control = รายการจริงผ่าน Dispatcher ได้ผล (แทน TC-MAN-3) (FR-08, NFR-07) | FR-08 NFR-07 | Must |
| TC-API-2 | reset clears items and restarts seq at 1; users survive (FR-17) | FR-17 FR-07 | Should |
| TC-OK-1 | an ordinary item gets OK (V1, FR-10) | FR-10 FR-19 V1 | Must |

### 4.2 กติกา R1–R4 · G7 · ตัวจำลอง (โจทย์ §9) (27 TC)

ขั้นตอน: login `staff1` → `/submit` เลือกไฟล์ชื่อตามตาราง (1 ไฟล์) → `submit-send` → `/results` รอสถานะสุดท้าย → ตรวจ `data-status` = `data-original-status` = ผลที่คาด และ `data-attempts`=1

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-MOCK-3 | a PNG upload is classified the same way: `p5_nh1_nm0_nv0_x.png` -> ALERT, a non-OK result so a fallback to p3 would be caught (G2, FR-19) | FR-19 G2 | Should |
| TC-R1-1 | R1 NH=0 -> OK (file `p5_nh0_nm0_nv0.jpg`) | FR-10 R1 V2 | Must |
| TC-R1-2 | R1 NH=1 -> ALERT (file `p5_nh1_nm0_nv0.jpg`) | FR-10 R1 V2 | Must |
| TC-R1-3 | R1 NH=2 -> ALERT (file `p5_nh2_nm0_nv0.jpg`) | FR-10 R1 V2 | Must |
| TC-R2-1 | R2 NM=0 -> OK (file `p5_nh0_nm0_nv0_m.jpg`) | FR-10 R2 V3 | Must |
| TC-R2-2 | R2 NM=1 -> WARN (file `p5_nh0_nm1_nv0.jpg`) | FR-10 R2 V3 | Must |
| TC-R2-3 | R2 NM=2 -> ALERT (file `p5_nh0_nm2_nv0.jpg`) | FR-10 R2 V3 | Must |
| TC-R2-4 | R2 NM=3 -> ALERT (file `p5_nh0_nm3_nv0.jpg`) | FR-10 R2 V3 | Must |
| TC-R3-1 | R3 P=4 NV=1 (25%) -> WARN (file `p4_nh0_nm0_nv1.jpg`) | FR-10 R3 V4 | Must |
| TC-R3-2 | R3 P=4 NV=2 (50% exactly) -> WARN (file `p4_nh0_nm0_nv2.jpg`) | FR-10 R3 V4 | Must |
| TC-R3-3 | R3 P=4 NV=3 (75%) -> ALERT (file `p4_nh0_nm0_nv3.jpg`) | FR-10 R3 V4 | Must |
| TC-R3-4 | R3 P=3 NV=1 (33%) -> WARN (file `p3_nh0_nm0_nv1.jpg`) | FR-10 R3 V4 | Should |
| TC-R3-5 | R3 P=3 NV=2 (66⅔% = 2/3; NV×100=200 > 50×P=150) -> ALERT (file `p3_nh0_nm0_nv2.jpg`) | FR-10 R3 V4 | Should |
| TC-R3-6 | R3 P=1 NV=1 (100%) -> ALERT (file `p1_nh0_nm0_nv1.jpg`) | FR-10 R3 V4 | Should |
| TC-R4-1 | R4 P=0 -> INVALID (file `p0_nh0_nm0_nv0.jpg`) | FR-10 R4 V5 | Must |
| TC-R4-2 | R4 P=1 -> OK (file `p1_nh0_nm0_nv0.jpg`) | FR-10 R4 V5 | Must |
| TC-R4-3 | R4 P=2 -> OK (file `p2_nh0_nm0_nv0.jpg`) | FR-10 R4 V5 | Must |
| TC-R4-4 | R4 P=15 -> OK (file `p15_nh0_nm0_nv0.jpg`) | FR-10 R4 V5 | Must |
| TC-R4-5 | R4 P=16 -> INVALID (file `p16_nh0_nm0_nv0.jpg`) | FR-10 R4 V5 | Must |
| TC-R4-6 | R4 P=17 -> INVALID (file `p17_nh0_nm0_nv0.jpg`) | FR-10 R4 V5 | Must |
| TC-PRI-1 | G7 INVALID beats ALERT (file `p16_nh1_nm0_nv0.jpg`) | FR-10 G7 V6 | Must |
| TC-PRI-2 | G7 ALERT beats WARN (file `p5_nh0_nm1_nv3.jpg`) | FR-10 G7 V6 | Must |
| TC-PRI-3 | G7 P=0 beats NH (file `p0_nh1_nm0_nv0.jpg`) | FR-10 G7 V6 | Should |
| TC-PRI-4 | G7 NM=1 and NV=1 of P=4 are both WARN and stay WARN (file `p4_nh0_nm1_nv1.jpg`; ตัวอย่างใน REQUIREMENTS G7) | FR-10 G7 V6 | Must |
| TC-PRI-5 | G7 R1 ALERT (NH=1) beats R2 WARN (NM=1) (file `p5_nh1_nm1_nv0.jpg`) | FR-10 G7 V6 | Should |
| TC-MOCK-1 | mock: malformed file name -> p3_nh0_nm0_nv0 -> OK (file `gate.jpg`) · ค่าดิบ P=3 NH=NM=NV=0 ตรวจด้วย TC-HOST-1 | FR-19 FR-10 | Must |
| TC-MOCK-2 | mock: suffix after the pattern is ignored (NM=1 WARN, NV 4/6 ALERT) (file `p6_nh0_nm1_nv4_a.jpg`) | FR-19 FR-10 | Should |

### 4.3 ขนาดชุด/ไฟล์ G1–G3 · การบันทึก (20 TC)

ขั้นตอน: login `staff1` → `/submit` เลือกชุดตามหัวข้อ (ติ๊ก `submit-urgent` เมื่อเป็นชุดด่วน) → ส่ง → รับ: `submit-success` + แถวใน `/results` · ปฏิเสธ: `submit-error` มีข้อความ และ `GET /api/results` ของ `reviewer1` = 0 แถว (ไม่บันทึกรายการใดของชุดนั้น)

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-G1-1 | empty batch (0 files) is rejected, via UI and via API (G1, FR-04; US-02 เป็น Must) | FR-04 G1 V7 | Must |
| TC-G1-2 | batch of 1 is accepted (G1, FR-03) | FR-03 G1 | Must |
| TC-G1-3 | batch of 30 is accepted and all 30 distinct items are final within 60 s (**≤ 60 s** inclusive; timer starts at the send click) (G1, NFR-05, V1) | FR-03 FR-06 G1 NFR-05 V7 | Must |
| TC-G1-4 | batch of 31 is rejected as a whole (G1, FR-04) | FR-04 G1 V7 | Must |
| TC-G2-1 | image of exactly 5 MiB is accepted (G2) | FR-04 G2 V7 | Must |
| TC-G2-2 | image of 5 MiB - 1 byte is accepted (G2) | FR-04 G2 V7 | Must |
| TC-G2-3 | image of 5 MiB + 1 byte is rejected (G2) | FR-04 G2 V7 | Must |
| TC-G2-4 | one .gif among 5 good files rejects the whole batch (G2, FR-04) | FR-04 G2 V7 | Must |
| TC-G2-5 | a .png image is accepted (G2) | FR-04 G2 V7 | Must |
| TC-G2-6 | a .jpg name with GIF bytes is rejected (G2 magic bytes) | FR-04 G2 V7 | Must |
| TC-G2-7 | one oversized file among good ones rejects the whole batch (G2) | FR-04 G2 V7 | Should |
| TC-G2-8 | two valid 3 MiB images (6 MiB together) in one batch are accepted: the 5 MiB limit is per image (G2) | FR-04 G2 | Should |
| TC-G3-1 | urgent batch of 4 is accepted, data-urgent=true (G3) | FR-03 FR-04 G3 V8 | Must |
| TC-G3-2 | urgent batch of 5 is accepted (G3) | FR-03 G3 V8 | Must |
| TC-G3-3 | urgent batch of 6 is rejected as a whole (G3) | FR-04 G3 V8 | Must |
| TC-G3-4 | normal batch of 6 is accepted, data-urgent=false (G3) | FR-04 G3 V8 | Must |
| TC-G3-5 | urgent batch of 0 is rejected (G3 lower bound) | FR-04 G1 G3 V8 | Must |
| TC-G3-6 | urgent batch of 1 is accepted, data-urgent=true (G3 lower bound) | FR-03 FR-04 G3 V8 | Should |
| TC-G1-5 | the API itself rejects 31 files / 0 files / .gif / fake .jpg / 5 MiB+1 / urgent 6 / urgent 0 with HTTP 400 and stores nothing, with rows already present (FR-04: server-side validation) | FR-04 G1 G2 G3 | Must |
| TC-STORE-1 | Dispatcher paused first, then: every stored row QUEUED, unit, urgent, no seq, attempts 0, created_at ≈ now (UI + API); resume → rows get seq/upstream/request id (FR-06, FR-07) | FR-06 FR-07 G12 | Should |

### 4.4 คิว G4 · ลองซ้ำ G5 · เพดาน G6 · telemetry (22 TC)

ขั้นตอน: G4/G6 หยุด Dispatcher → ส่งชุดตามสถานการณ์ → (G4) เปิด → ดู `data-seq`/`data-urgent` ของทุกแถว · (G6) ตรวจ HTTP status + `Retry-After` จาก API และข้อความ `submit-error` จาก UI · G5 ใช้ชื่อไฟล์ `fail2`/`poison`

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-G4-1 | paused: 10 normal + 5 + 5 urgent (both groups wait the whole time), then resume: exact pick order `UUUUN UUUUN UU NNNNNNNN` by data-seq (U=urgent N=normal) plus <=4 urgent in a row, all urgent before 3rd normal (G4, V9) | FR-07 G4 V9 | Must |
| TC-G4-2 | 4 urgent in a row while normal waits -> next must be normal: exact order `UUUUNUUUUNNNNNNN` (G4) | FR-07 G4 V9 | Must |
| TC-G4-3 | 3 urgent in a row with normal waiting -> next may be urgent (G4) | FR-07 G4 V9 | Must |
| TC-G4-4 | no normal waiting: urgent items may follow each other without limit (G4) | FR-07 G4 V9 | Must |
| TC-G4-5 | same group is picked in received order (G4) | FR-07 G4 V9 | Should |
| TC-G4-6 | seq starts at 1, +1 each, no gaps or duplicates; reset restarts at 1 (FR-07, FR-17) | FR-07 G4 V9 | Should |
| TC-G5-1 | fail2 (file `p5_nh1_nm0_nv0_fail2`): two failures then success -> status **ALERT**, attempts=3, nginx saw exactly 3 `/detect` calls = 500,500,200, stored request_id = the 3rd call (G5, V10) | FR-09 FR-19 G5 V10 | Must |
| TC-G5-2 | poison: 3 failures -> ERROR, attempts stays 3, nginx received exactly 3 calls (all 500) and no 4th (G5, V10) | FR-09 FR-19 G5 V10 | Must |
| TC-G5-3 | a poison item does not drag the rest of its batch down (G5, V10) | FR-09 FR-19 G5 V10 | Must |
| TC-G5-4 | an ERROR item can be submitted again as a new item: new item id, new batch id, fresh calls; the first ERROR row is unchanged (FR-20) | FR-20 FR-09 G5 | Must |
| TC-G6-1 | P+n = 199 is accepted (G6, FR-05) | FR-05 G6 V11 | Must |
| TC-G6-2 | P+n = 200 is accepted (G6) | FR-05 G6 V11 | Must |
| TC-G6-3 | P+n = 201 -> 429 with Retry-After: 60, nothing stored (G6) | FR-05 G6 V11 | Must |
| TC-G6-4 | P=180, n=30 (210) -> 429 Retry-After: 120 (G6) | FR-05 G6 V11 | Must |
| TC-G6-5 | urgent batch is accepted even at P=200 (G6, G3) | FR-05 G6 V11 | Must |
| TC-G6-6 | urgent items are not counted in P: 199 normal + 5 urgent pending -> 1 normal is **accepted** (200); the next normal is 429 · telemetry-pending = 200 (ข้อนี้เดิมใช้ P=200 + 5 ด่วน แล้วส่ง 1 ปกติ ซึ่งได้ 429 ทั้งที่นับหรือไม่นับด่วน จึงจับข้อผิดไม่ได้ — แก้แล้ว) (G6) | FR-05 G6 V11 | Must |
| TC-G6-7 | Retry-After formula at P=200: P+n=208 -> 60, 209 -> 120, 216 -> 120, 217 -> 180, 230 -> 240 (no cap at 120/180) (G6) | FR-05 G6 V11 | Should |
| TC-G6-8 | after the queue drains, normal batches are accepted again (G6, FR-05) | FR-05 G6 V11 | Should |
| TC-G6-9 | concurrency: at P=199, six simultaneous 1-item batches from two accounts -> exactly one 201 and five 429; pending never above 200 (DESIGN §6.2 advisory lock) (G6, FR-05) | FR-05 G6 V11 | Must |
| TC-TEL-1 | telemetry-pending counts only normal QUEUED+PROCESSING items; admin only (FR-15) | FR-15 G6 | Should |
| TC-RES-1 | /results lists exactly the 300 expected items (10 batches × 30, each once), on one page, batches newest first (FR-11) | FR-11 | Should |
| TC-RES-2 | a later batch appears above an earlier one (FR-11) | FR-11 | Should |

### 4.5 แก้ผล G8 (11 TC)

ขั้นตอน: `staff1` ส่ง `p5_nh1_nm0_nv0` (ALERT) → `reviewer1` เปิด `/results` → `override-open` → เลือก `override-status` ใส่ `override-reason` → `override-submit` → ตรวจ `override-error` / `data-status` / `data-original-status`

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-G8-1 | reason of 9 characters is rejected, status unchanged (G8, FR-12, V12) | FR-12 G8 G12 V12 | Must |
| TC-G8-2 | reason of exactly 10 characters is accepted; original status kept (G8, FR-12) | FR-12 G8 G12 V12 | Must |
| TC-G8-3 | reason of 11 characters is accepted (G8) | FR-12 G8 G12 V12 | Must |
| TC-G8-4 | Thai reason of 9 code points is rejected (G8 Unicode count) | FR-12 G8 G12 V12 | Must |
| TC-G8-5 | Thai reason of 10 code points is accepted (G8 Unicode count) | FR-12 G8 G12 V12 | Should |
| TC-G8-6 | 8 characters padded with spaces is rejected: trim before counting (G8) | FR-12 G8 G12 V12 | Must |
| TC-G8-7 | two overrides: original_status is still the first model result, also after a reload; reviewer/time/old-new chain stored → TC-HOST-2 (G8, FR-12) | FR-12 G8 G12 V12 | Must |
| TC-G8-8 | only reviewer may override: staff1, admin1, anonymous get 403/401 and nothing changes (G8, G12, V12) | FR-12 G8 G12 V12 | Must |
| TC-G8-10 | reason `12345678😀` = 9 Unicode code points (UTF-16 length 10) is rejected (G8 code-point count) | FR-12 G8 G12 V12 | Must |
| TC-G8-11 | reason `123456789😀` = 10 code points is accepted (G8 code-point count) | FR-12 G8 G12 V12 | Should |
| TC-G8-9 | override-open is shown on finished items to reviewer, never to staff (G8, G12) | FR-12 G8 G12 V12 | Should |

### 4.6 รายงาน G9 G10 G11 (20 TC)

ขั้นตอน: ส่งไฟล์ตามจำนวนต่อสถานะ (OK=`p5_nh0_nm0_nv0` WARN=`p5_nh0_nm1_nv0` ALERT=`p5_nh1_nm0_nv0` INVALID=`p0_…` ERROR=`…_poison`) → `reviewer1` เปิด `/report` → ตรวจ `data-*` ของ `report-row` · CSV: คลิก `report-export-csv` แล้วอ่านไฟล์ที่ดาวน์โหลด

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-G9-1 | rate = OK/(OK+WARN+ALERT), INVALID/ERROR in total only: 7 OK 1 WARN 1 ALERT 1 INVALID 1 ERROR -> 77.8 (G9, FR-13) | FR-13 G9 V13 | Must |
| TC-G9-2 | only INVALID and ERROR -> ok_rate NA, total 7, not red (G9, G11) | FR-13 G9 V13 | Must |
| TC-G9-3 | INVALID and ERROR are not counted: 8 OK 5 INVALID 2 ERROR -> 100.0 (G9) | FR-13 G9 V13 | Must |
| TC-G9-4 | report follows overrides: 5 OK 5 ALERT = 50.0 red -> override 4 ALERT to OK -> 90.0 (G9, V13) | FR-13 G9 V13 | Must |
| TC-G9-5 | day boundary in Asia/Bangkok: 23:59:59+07 and 00:00:00+07 fall on different days; items finished and overridden TODAY stay attributed to their submission date (US-15 AC1) (G9) | FR-13 G9 V13 | Must |
| TC-G9-6 | rounding: 1 OK of 3 -> 33.3 (G9) | FR-13 G9 V13 | Must |
| TC-G9-7 | half-up rounding: 1 OK of 16 = 6.25 -> 6.3 (G9) | FR-13 G9 V13 | Must |
| TC-G9-8 | report-date defaults to today in Asia/Bangkok (clock read before and after the page load, so a midnight in between cannot fail it) (FR-13) | FR-13 | Should |
| TC-G9-9 | one report-row per unit (U1 and U2), each with its own counts (FR-13; US-15 AC1 เป็น Must) | FR-13 G9 | Must |
| TC-G10-1 | rate 89.0 (89 OK + 11 ALERT) is red (G10) | FR-13 G10 V13 | Must |
| TC-G10-2 | rate exactly 90.0 (9 OK + 1 ALERT) is NOT red (G10, V13) | FR-13 G10 V13 | Must |
| TC-G10-3 | rate above the line 90.9 (10 OK + 1 WARN) is not red (G10) | FR-13 G10 V13 | Must |
| TC-G10-4 | rate just below the line 88.9 (8 OK + 1 ALERT) is red (G10) | FR-13 G10 V13 | Should |
| TC-G10-5 | rate 89.9 (89 OK + 10 WARN = 89/99) is red (G10, line −0.1) | FR-13 G10 V13 | Must |
| TC-G10-6 | rate 90.1 (91 OK + 10 WARN = 91/101) is not red (G10, line +0.1) | FR-13 G10 V13 | Must |
| TC-G10-7 | rounded value is compared, not the raw one: 188 OK + 21 WARN = 89.952… → shown 90.0 → NOT red (G9, G10, US-16; DESIGN §11) | FR-13 G9 G10 V13 | Must |
| TC-G11-1 | CSV export has the exact header columns (G11, FR-14) | FR-14 G11 V13 | Must |
| TC-G11-2 | CSV numbers equal the report-row numbers AND the hand-calculated literals (U1 10 total, 66.7; U2 NA), NA when no denominator (G11, V13) | FR-14 G11 V13 | Must |
| TC-G11-4 | CSV of a selected date with 2 dates × 2 units seeded: exactly header + that date's U1 and U2 rows with literal expected values, nothing from the other date (G11, FR-14) | FR-14 G11 | Should |
| TC-G11-3 | CSV endpoint is reviewer-only (G11, G12) | FR-14 G12 | Should |

### 4.7 สิทธิ์ G12 · upstream · Failover (14 TC)

ขั้นตอน: ล็อกอินแต่ละบทบาท → เปิดหน้า/เรียก API ที่ไม่ควรเข้าได้ → ต้องได้ 403/401 หรือถูกพากลับ `/login` · Failover: ส่ง 30 รายการ → `/telemetry` + `nginx_access.log`

| TC | ผลที่คาดหวัง / รายละเอียด | ครอบคลุม | ระดับ |
|---|---|---|---|
| TC-G12-1 | staff2 does not see U1 items in /results (G12, NFR-12, V14) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-2 | staff1 sees only U1 through the API as well (G12, NFR-12) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-3 | admin1 cannot use /submit /results /report and cannot submit (G12, V14) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-4 | staff1 cannot open /telemetry or /report (G12, V14) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-5 | reviewer1 sees U1 and U2 rows with override-open (G12) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-6 | reviewer1 cannot submit work (G12, FR-03) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-7 | anonymous visitors are sent to /login and get 401 from the API (G12, FR-02) | FR-02 G12 NFR-12 V14 | Should |
| TC-G12-8 | admin1 sees /telemetry (FR-15, G12) | FR-02 G12 NFR-12 V14 | Should |
| TC-G12-9 | both staff accounts, both directions, both units seeded: staff1 sees only U1 and staff2 only U2 in UI and API; no route returns another unit's item/image; staff cannot override (G12, NFR-12) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-10 | reviewer1 cannot open the /telemetry page; staff2 cannot open /telemetry or /report (G12) | FR-02 G12 NFR-12 V14 | Must |
| TC-G12-11 | staff2 posts a batch with a spoofed `unit=U1` field: item stays in U2 (G12, FR-02) | FR-02 G12 NFR-12 V14 | Must |
| TC-FO-1 | 30 items use both upstreams: 2 upstream-rows with count>0, exactly 30 new nginx `/detect` lines (baseline taken first) spanning 2 addresses (V15, FR-08, FR-15) | FR-08 FR-15 V15 | Must |
| TC-NFR8-1 | 19 normal + 1 fail2 item: request_ids non-empty and unique across rows; each appears exactly once in the NEW nginx lines; one nginx line per attempt (22); stored upstream = the upstream nginx logged for that request id (NFR-08, FR-08) | FR-08 NFR-08 | Should |
| TC-FO-2 | @failover mock-ai-1 stopped: 20 items all finish non-ERROR, its upstream-row is down (V16) | FR-15 V16 | Must |

### 4.8 Test Case นอกชุด Playwright (สคริปต์โฮสต์ · ขั้นตอน D5)

**สคริปต์โฮสต์ (ไม่ใช่ Playwright · ไม่มี GIF · ไม่นับในยอด TC อัตโนมัติ)** — `node hw/test/e2e/scripts/hostchecks.mjs <phase>` · ใช้เมื่อต้องควบคุม stack เอง (`docker pause/stop/restart`, `psql`, เปลี่ยน env) · ผลรันจริงอยู่ใน `evidence/codex-review/hostchecks-run-1.txt` + `hostchecks-run-2.txt`

| TC | รายละเอียด | ครอบคลุม | ระดับ | phase · สถานะ |
|---|---|---|---|---|
| TC-HOST-1 | ค่าที่เก็บจริงใน DB: หยุด Dispatcher ก่อนส่ง → ทุกแถว QUEUED / unit / urgent / ไม่มี seq / attempts 0 / created_at ใหม่ · หลังเปิด: `model_result` ดิบของ `gate.jpg` = P3 NH0 NM0 NV0 และของ PNG = P5 NH1 · `item_attempts` ของ fail2 = 3 แถว 500,500,200 พร้อม upstream/request_id · `items.request_id/upstream` = ของ attempt สุดท้าย | FR-06 FR-08 FR-10 FR-19 | Must | `store` · ผ่านทั้งหมด (รัน 2026-12-22) |
| TC-HOST-2 | ประวัติการแก้ผล: แก้ 2 ครั้งแล้วดูตาราง `overrides` = 2 แถว ผู้แก้ `reviewer1` เวลาเรียงต่อเนื่อง สถานะเก่า→ใหม่ ALERT→OK→WARN เหตุผลครบ · `original_status` ยัง ALERT · **และบันทึกว่า API/UI ไม่ส่งผู้แก้และเวลากลับมา** | FR-12 G8 G12 | Must | `audit` · ผ่านทั้งหมด + NOTE: ผู้แก้/เวลาไม่ถูกแสดง/ส่งออก (US-12) |
| TC-HOST-3 | `PROCESSING` นับใน P: พัก mock ทั้งสองตัว → 1 รายการค้าง PROCESSING + 198 QUEUED → ส่ง 1 รับ (P=200) → ส่งอีก 1 ต้อง 429 `Retry-After: 60` ภายใน 60 s | FR-05 G6 V11 | Must | `g6proc` · ผ่านทั้งหมด |
| TC-HOST-4 | `ENABLE_TEST_API=0`: reset/dispatcher ที่ใช้ key ถูกต้องต้องถูกปฏิเสธ · `X-Test-Time` ถูกเมิน · สถานะไม่เปลี่ยน · คืนค่า `=1` แล้ว reset ใช้ได้ | FR-17 | Should | `testapi-off` · ผ่านทั้งหมด |
| TC-HOST-5 | NFR-09: พัก mock → 3 รายการค้าง PROCESSING → `docker compose restart web` → เปิด mock → 30 s ยังเป็น PROCESSING → ภายใน ~90 s ถูกกู้และเสร็จครบ ไม่หาย ไม่ซ้ำ (90 s จาก DESIGN §5/§6.4) | NFR-09 FR-07 | Should | `restart` · ผ่านทั้งหมด (กู้คืนที่ 90 s) |
| TC-HOST-6 | failover ระหว่างทราฟฟิก: ส่ง 150 รายการ แล้ว `docker stop mock-ai-1` ขณะยังประมวลผล → ครบ 150 ไม่มี ERROR · telemetry 1 down 1 up · รายการช่วงหลังใช้ตัวที่เหลือ · เปิดคืนและตรวจ | FR-15 FR-08 V16 | Should | `failover-live` · ผ่านทั้งหมดในรัน 2 (รัน 1 ล้มขั้นเก็บกวาดเพราะสคริปต์ไม่รอ fail_timeout 10 s ของ NGINX — ข้อผิดของสคริปต์ แก้แล้ว) |
| TC-HOST-7 | timeout 60 s ด้วยความหน่วงที่ควบคุมได้: mock ช้า 65 s → 3 ครั้ง → ERROR และ NGINX เห็นแค่ 3 คำขอ (ไม่มีครั้งที่ 4) · mock ช้า 55 s → สำเร็จครั้งแรก · `MOCK_DELAY_MS` ถูกคืนเป็น 200 · **ไม่ทดสอบที่ 60 s พอดี** เพราะวัดซ้ำไม่ได้แน่นอน | FR-09 G5 | Should | `timeout` · ผ่านทั้งหมด (65 s → ERROR ที่ 181 s · 55 s → สำเร็จ) |

**ที่เหลือจากแผนเดิม**

| TC | รายละเอียด | ครอบคลุม | ระดับ | สถานะ |
|---|---|---|---|---|
| TC-MAN-1 | FR-09 timeout 60 วินาที | FR-09 | Could | ถูกแทนด้วย TC-HOST-7 (เดิม "ไม่ได้ทำอัตโนมัติ") |
| TC-MAN-2 | NFR-09 restart ขณะมี PROCESSING | NFR-09 FR-07 | Should | ถูกแทนด้วย TC-HOST-5 |
| TC-MAN-3 | FR-08 NGINX ไม่มี/ผิด Bearer → 401 | FR-08 NFR-07 | Should | ถูกแทนด้วย TC-NGINX-1 (Playwright · runner อยู่ใน network ของ compose จึงเรียก `http://nginx:8080` ตรงได้) |
| TC-BUG-1 | FR-21 / V17: เปิดเว็บด้วย `BUG_MODE=1` แล้วรันชุดทดสอบเดิมต้องล้ม ≥ 3 กติกา (R1–R4/G3–G6) | FR-21 V17 | Must | ทำเป็นขั้นตอน D5 → `BUG-HUNT.md` (ผลรันก่อนแก้แผน = ชุด 107 TC · ต้องรันใหม่ถ้าจะอ้างชุด rev 2) |

**ยอดรวม (rev 2):** TC อัตโนมัติ Playwright **124** (เดิม 107 + ใหม่ 17) · Must **92** · Should **32** · สคริปต์โฮสต์ 7 · D5 1 (TC-BUG-1) · TC-MAN-1/2/3 ถูกแทนที่ (คงรหัสไว้เพื่อการตามรอย) → รหัส TC ทั้งหมด 135

## 5. ตารางตามรอย FR / BR / V → TC

### 5.1 Functional Requirements

| FR | เรื่อง | Test Case |
|---|---|---|
| FR-01 | ล็อกอิน 4 บัญชี / รหัสผิด | TC-AUTH-1, TC-AUTH-2, TC-AUTH-3, TC-AUTH-4 |
| FR-02 | สิทธิ์ตามบทบาท | TC-AUTH-4, TC-G12-1, TC-G12-2, TC-G12-3, TC-G12-4, TC-G12-5, TC-G12-6, TC-G12-7, TC-G12-8, TC-G12-9, TC-G12-10, TC-G12-11 |
| FR-03 | หน้า /submit | TC-G1-2, TC-G1-3, TC-G3-1, TC-G3-2, TC-G3-6 |
| FR-04 | ตรวจชุดก่อนบันทึก | TC-G1-1, TC-G1-4, TC-G2-1, TC-G2-2, TC-G2-3, TC-G2-4, TC-G2-5, TC-G2-6, TC-G2-7, TC-G2-8, TC-G3-1, TC-G3-3, TC-G3-4, TC-G3-5, TC-G3-6, TC-G1-5 |
| FR-05 | เพดานคิว 429 | TC-G6-1, TC-G6-2, TC-G6-3, TC-G6-4, TC-G6-5, TC-G6-6, TC-G6-7, TC-G6-8, TC-G6-9, TC-HOST-3 |
| FR-06 | บันทึก Outbox QUEUED | TC-G1-3, TC-STORE-1, TC-HOST-1 |
| FR-07 | Dispatcher G4 / seq | TC-API-2, TC-STORE-1, TC-G4-1, TC-G4-2, TC-G4-3, TC-G4-4, TC-G4-5, TC-G4-6, TC-HOST-5, TC-MAN-2 |
| FR-08 | เรียก upstream + header | TC-NGINX-1, TC-FO-1, TC-NFR8-1, TC-HOST-1, TC-HOST-6, TC-MAN-3 |
| FR-09 | ลองซ้ำ G5 | TC-G5-1, TC-G5-2, TC-G5-3, TC-G5-4, TC-HOST-7, TC-MAN-1 |
| FR-10 | คิดสถานะ R1–R4 G7 | TC-OK-1, TC-R1-1, TC-R1-2, TC-R1-3, TC-R2-1, TC-R2-2, TC-R2-3, TC-R2-4, TC-R3-1, TC-R3-2, TC-R3-3, TC-R3-4, TC-R3-5, TC-R3-6, TC-R4-1, TC-R4-2, TC-R4-3, TC-R4-4, TC-R4-5, TC-R4-6, TC-PRI-1, TC-PRI-2, TC-PRI-3, TC-PRI-4, TC-PRI-5, TC-MOCK-1, TC-MOCK-2, TC-HOST-1 |
| FR-11 | /results หน้าเดียว | TC-RES-1, TC-RES-2 |
| FR-12 | แก้ผล | TC-G8-1, TC-G8-2, TC-G8-3, TC-G8-4, TC-G8-5, TC-G8-6, TC-G8-7, TC-G8-8, TC-G8-10, TC-G8-11, TC-G8-9, TC-HOST-2 |
| FR-13 | /report | TC-G9-1, TC-G9-2, TC-G9-3, TC-G9-4, TC-G9-5, TC-G9-6, TC-G9-7, TC-G9-8, TC-G9-9, TC-G10-1, TC-G10-2, TC-G10-3, TC-G10-4, TC-G10-5, TC-G10-6, TC-G10-7 |
| FR-14 | CSV | TC-G11-1, TC-G11-2, TC-G11-4, TC-G11-3 |
| FR-15 | /telemetry | TC-TEL-1, TC-FO-1, TC-FO-2, TC-HOST-6 |
| FR-16 | build-stamp | TC-STAMP-1 |
| FR-17 | API ทดสอบ | TC-API-1, TC-API-2, TC-HOST-4 |
| FR-18 | /api/health | TC-HEALTH-1 |
| FR-19 | mock-ai | TC-OK-1, TC-MOCK-3, TC-MOCK-1, TC-MOCK-2, TC-G5-1, TC-G5-2, TC-G5-3, TC-HOST-1 |
| FR-20 | ส่ง ERROR ซ้ำ | TC-G5-4 |
| FR-21 | BUG_MODE | TC-BUG-1 |

### 5.2 Business Rules

| BR | Test Case |
|---|---|
| G1 | TC-G1-1, TC-G1-2, TC-G1-3, TC-G1-4, TC-G3-5, TC-G1-5 |
| G2 | TC-MOCK-3, TC-G2-1, TC-G2-2, TC-G2-3, TC-G2-4, TC-G2-5, TC-G2-6, TC-G2-7, TC-G2-8, TC-G1-5 |
| G3 | TC-G3-1, TC-G3-2, TC-G3-3, TC-G3-4, TC-G3-5, TC-G3-6, TC-G1-5 |
| G4 | TC-G4-1, TC-G4-2, TC-G4-3, TC-G4-4, TC-G4-5, TC-G4-6 |
| G5 | TC-G5-1, TC-G5-2, TC-G5-3, TC-G5-4, TC-HOST-7 |
| G6 | TC-G6-1, TC-G6-2, TC-G6-3, TC-G6-4, TC-G6-5, TC-G6-6, TC-G6-7, TC-G6-8, TC-G6-9, TC-TEL-1, TC-HOST-3 |
| G7 | TC-PRI-1, TC-PRI-2, TC-PRI-3, TC-PRI-4, TC-PRI-5 |
| G8 | TC-G8-1, TC-G8-2, TC-G8-3, TC-G8-4, TC-G8-5, TC-G8-6, TC-G8-7, TC-G8-8, TC-G8-10, TC-G8-11, TC-G8-9, TC-HOST-2 |
| G9 | TC-G9-1, TC-G9-2, TC-G9-3, TC-G9-4, TC-G9-5, TC-G9-6, TC-G9-7, TC-G9-9, TC-G10-7 |
| G10 | TC-G10-1, TC-G10-2, TC-G10-3, TC-G10-4, TC-G10-5, TC-G10-6, TC-G10-7 |
| G11 | TC-G11-1, TC-G11-2, TC-G11-4 |
| G12 | TC-STORE-1, TC-G8-1, TC-G8-2, TC-G8-3, TC-G8-4, TC-G8-5, TC-G8-6, TC-G8-7, TC-G8-8, TC-G8-10, TC-G8-11, TC-G8-9, TC-G11-3, TC-G12-1, TC-G12-2, TC-G12-3, TC-G12-4, TC-G12-5, TC-G12-6, TC-G12-7, TC-G12-8, TC-G12-9, TC-G12-10, TC-G12-11, TC-HOST-2 |
| R1 | TC-R1-1, TC-R1-2, TC-R1-3 |
| R2 | TC-R2-1, TC-R2-2, TC-R2-3, TC-R2-4 |
| R3 | TC-R3-1, TC-R3-2, TC-R3-3, TC-R3-4, TC-R3-5, TC-R3-6 |
| R4 | TC-R4-1, TC-R4-2, TC-R4-3, TC-R4-4, TC-R4-5, TC-R4-6 |

### 5.3 Non-Functional (เฉพาะที่ตรวจได้ในโหมด mock)

| NFR | วิธี | Test Case |
|---|---|---|
| NFR-05 | ชุด 30 รายการ **≤ 60 s** (REQUIREMENTS: "ภายใน 60 วินาที" = รวม 60 พอดี) · จับเวลาตั้งแต่กดส่งจนครบ 30 รายการที่ต่างกัน | TC-G1-3 |
| NFR-06 | `UP=1 bash run.sh` จับเวลาจาก `docker compose up -d --build` ถึง `/api/health` 200 ครั้งแรก ≤ 600 s (เก็บใน `out/startup-time.txt`) · TC-HEALTH-1 ตรวจแค่รูปแบบคำตอบ | TC-HEALTH-1 + run.sh |
| NFR-07 (ส่วน NGINX ตรวจ key) | `/detect` ไม่มี/ผิด key → 401 · ส่วนที่เหลืออยู่ §5.7 | TC-NGINX-1 |
| NFR-08 | request_id ↔ nginx log 1:1 (เฉพาะบรรทัดใหม่ของ TC) | TC-NFR8-1 |
| NFR-09 | restart web ขณะ PROCESSING → กู้คืนใน ~90 s (สคริปต์โฮสต์ ไม่ใช่ Playwright) | TC-HOST-5 |
| NFR-12 | staff ไม่เห็นหน่วยอื่น UI/API | TC-G12-1, TC-G12-2, TC-G12-3, TC-G12-4, TC-G12-5, TC-G12-6, TC-G12-7, TC-G12-8, TC-G12-9, TC-G12-10, TC-G12-11 |

NFR-01…04, 07 (ส่วนที่เหลือ), 10, 11 อยู่ในระยะ M/C (GPU) ไม่อยู่ในแผนนี้ → ดู §5.7

### 5.4 โจทย์กลาง หมวด V1–V17

| V | ตรวจ | Test Case |
|---|---|---|
| V1 | เปิดระบบ · health · ล็อกอิน 4 บัญชี · รหัสผิด · รายการปกติ OK | TC-AUTH-1, TC-AUTH-2, TC-HEALTH-1, TC-OK-1 |
| V2 | R1 | TC-R1-1, TC-R1-2, TC-R1-3 |
| V3 | R2 | TC-R2-1, TC-R2-2, TC-R2-3, TC-R2-4 |
| V4 | R3 | TC-R3-1, TC-R3-2, TC-R3-3, TC-R3-4, TC-R3-5, TC-R3-6 |
| V5 | R4 | TC-R4-1, TC-R4-2, TC-R4-3, TC-R4-4, TC-R4-5, TC-R4-6 |
| V6 | G7 | TC-PRI-1, TC-PRI-2, TC-PRI-3, TC-PRI-4, TC-PRI-5 |
| V7 | G1 G2 | TC-G1-1, TC-G1-3, TC-G1-4, TC-G2-1, TC-G2-2, TC-G2-3, TC-G2-4, TC-G2-5, TC-G2-6, TC-G2-7 |
| V8 | G3 | TC-G3-1, TC-G3-2, TC-G3-3, TC-G3-4, TC-G3-5, TC-G3-6 |
| V9 | G4 | TC-G4-1, TC-G4-2, TC-G4-3, TC-G4-4, TC-G4-5, TC-G4-6 |
| V10 | G5 | TC-G5-1, TC-G5-2, TC-G5-3 |
| V11 | G6 | TC-G6-1, TC-G6-2, TC-G6-3, TC-G6-4, TC-G6-5, TC-G6-6, TC-G6-7, TC-G6-8, TC-G6-9, TC-HOST-3 |
| V12 | G8 | TC-G8-1, TC-G8-2, TC-G8-3, TC-G8-4, TC-G8-5, TC-G8-6, TC-G8-7, TC-G8-8, TC-G8-10, TC-G8-11, TC-G8-9 |
| V13 | G9 G10 G11 | TC-G9-1, TC-G9-2, TC-G9-3, TC-G9-4, TC-G9-5, TC-G9-6, TC-G9-7, TC-G10-1, TC-G10-2, TC-G10-3, TC-G10-4, TC-G10-5, TC-G10-6, TC-G10-7, TC-G11-1, TC-G11-2 |
| V14 | G12 | TC-G12-1, TC-G12-2, TC-G12-3, TC-G12-4, TC-G12-5, TC-G12-6, TC-G12-7, TC-G12-8, TC-G12-9, TC-G12-10, TC-G12-11 |
| V15 | 2 upstream | TC-FO-1 |
| V16 | failover | TC-FO-2, TC-HOST-6 |
| V17 | BUG_MODE ล้ม ≥ 3 กติกา | TC-BUG-1 |

### 5.5 Test Case ขั้นต่ำของโจทย์ §9 (18 รายการ)

ครบทั้งหมด: TC-R1-1 · TC-R1-2 · TC-R1-3 · TC-R2-1 · TC-R2-2 · TC-R2-3 · TC-R2-4 · TC-R3-1 · TC-R3-2 · TC-R3-3 · TC-R4-1 · TC-R4-2 · TC-R4-3 · TC-R4-4 · TC-R4-5 · TC-R4-6 · TC-PRI-1 · TC-MOCK-1

### 5.6 User Story (Must) · เกณฑ์ยอมรับ AC → TC (ตอบ PLAN-REVIEW QA-30)

| US | AC | Test Case | หมายเหตุ |
|---|---|---|---|
| US-01 | AC1 ชุด 1 และ 30 รับ | TC-G1-2, TC-G1-3 | |
| US-01 | AC2 แถวละรูป เริ่มที่ QUEUED | TC-STORE-1 | |
| US-02 | AC1 ชุดว่างถูกปฏิเสธ | TC-G1-1, TC-G1-5 | UI + API |
| US-02 | AC2 31 รูปปฏิเสธ ไม่บันทึกเลย | TC-G1-4, TC-G1-5 | |
| US-03 | AC1 เฉพาะ JPG/PNG | TC-G2-4, TC-G2-5, TC-G2-6, TC-MOCK-3 | |
| US-03 | AC2 5 MiB พอดีรับ · +1 ปฏิเสธทั้งชุด | TC-G2-1, TC-G2-2, TC-G2-3, TC-G2-7, TC-G2-8 | |
| US-03 | AC3 ผิดชนิดรูปเดียวปฏิเสธทั้งชุด | TC-G2-4, TC-G2-6 | |
| US-04 | AC1 ด่วน 1–5 รับ · 6 ปฏิเสธ | TC-G3-1, TC-G3-2, TC-G3-3, TC-G3-5, TC-G3-6 | |
| US-04 | AC2 `data-urgent=true` | TC-G3-1, TC-G3-2, TC-G3-6 | |
| US-05 | AC1–AC3 ด่วนก่อน · 4:1 · ไม่มีปกติรอ | TC-G4-1, TC-G4-2, TC-G4-3, TC-G4-4, TC-G4-5 | G4-1/2 ตรวจลำดับตรงตัว |
| US-06…US-10 | R1 · R2 · R3 · R4 · G7 | TC-R1-*, TC-R2-*, TC-R3-*, TC-R4-*, TC-PRI-1…5 | ครบทุกค่าขอบ 3 จุด |
| US-11 | AC1 เฉพาะ reviewer · 9/10/11 ตัว (trim · code point) | TC-G8-1…6, TC-G8-8, TC-G8-10, TC-G8-11 | |
| US-11 | AC2 ปฏิเสธแล้วสถานะไม่เปลี่ยน | TC-G8-1, TC-G8-4, TC-G8-6, TC-G8-10 | |
| US-12 | AC1 เก็บสถานะเดิม | TC-G8-2, TC-G8-7 | |
| US-12 | AC1 เก็บผู้แก้ + เวลา ไม่ทับของเดิม | TC-HOST-2 (ตรวจใน DB) | **ช่องว่างที่เปิดอยู่:** ผู้แก้/เวลาถูกเก็บแต่ **ไม่ถูกแสดงใน `/results` และไม่อยู่ใน `GET /api/results`** · FR-12/G8 ต้องการแค่ "เก็บ" จึงไม่ผิดตามตัวอักษร แต่ถ้อยคำ US-12 "ย้อนดูได้" ยังไม่มีทางดูจากหน้าเว็บ → บันทึกเป็นข้อสังเกตใน PLAN-REVIEW |
| US-13 | AC1 staff1→U1 · staff2→U2 · reviewer ทั้งสอง | TC-G12-1, TC-G12-2, TC-G12-5, TC-G12-9 | |
| US-14 | AC1 admin เข้า `/telemetry` ได้ ส่งงาน/แก้ผล/เปิดรูปไม่ได้ | TC-G12-3, TC-G12-8, TC-G8-8 | ไม่มี route รูปในระบบ (ดู TC-G12-9) |
| US-14 | AC2 staff1 เปิด `/telemetry` ไม่ได้ | TC-G12-4, TC-G12-10 | |
| US-15 | AC1 รายวันแยกหน่วย ตามวันที่ส่ง Asia/Bangkok | TC-G9-5, TC-G9-8, TC-G9-9 | |
| US-15 | AC2 จำนวนต่อสถานะหลังแก้ผล | TC-G9-1, TC-G9-4 | |
| US-15 | AC3 สูตรอัตรา · ปัด · ไม่นับ INVALID/ERROR · NA | TC-G9-1, TC-G9-2, TC-G9-3, TC-G9-6, TC-G9-7 | |
| US-16 | AC1 89.9 แดง · 90.0 ไม่แดง · 90.1 ไม่แดง | TC-G10-5, TC-G10-2, TC-G10-6, TC-G10-7 | |
| US-17 (Should) | AC1 หัวคอลัมน์ · AC2 ตัวเลขตรงรายงาน | TC-G11-1, TC-G11-2, TC-G11-4 | |
| US-18, US-19 | ประสิทธิภาพ · F1 | — (M/C) | §5.7 |
| US-20 | AC1 P นับ QUEUED+PROCESSING ทั้งระบบ | TC-G6-1, TC-G6-2, TC-TEL-1, TC-HOST-3 | |
| US-20 | AC2 199/200 รับ · 201 → 429 `Retry-After: 60` | TC-G6-1, TC-G6-2, TC-G6-3, TC-G6-9 | |
| US-21 | AC1 ด่วนไม่นับใน P และไม่ถูก G6 | TC-G6-5, TC-G6-6 | |
| US-22 | AC1 ทุกคำขอมี Bearer · key ไม่อยู่ใน repo | TC-NGINX-1 (ส่วน NGINX บังคับ key) | ส่วน "ไม่อยู่ใน repo" → §5.7 NFR-07 |
| US-22 | AC2 ปิด GPU 1 ระหว่างทำงาน คำขอที่เริ่มหลังนั้นสำเร็จ | TC-FO-2, TC-HOST-6 | |
| US-23 (Should) | AC1 ลองซ้ำ ≤ 3 · ไม่มีครั้งที่ 4 | TC-G5-1, TC-G5-2, TC-G5-3, TC-HOST-7 | |
| US-23 (Should) | AC2 ส่ง ERROR ใหม่ได้ | TC-G5-4 | |
| US-24 (Could) | กรองตามสถานะ | — | ตัดออกโดยตั้งใจ (§1) |

### 5.7 เมทริกซ์การตรวจ NFR ที่อยู่ระยะ M/C (ตอบ PLAN-REVIEW QA-31 · **แผนเท่านั้น ยังไม่ได้ดำเนินการในรอบนี้**)

| NFR | เกณฑ์ (จาก REQUIREMENTS) | หลักฐานที่ต้องมี | เงื่อนไขปิดงาน |
|---|---|---|---|
| NFR-01 | p95 `latency_ms` ≤ 500 ms และ error rate < 1% ต่อขั้นผู้ใช้พร้อมกัน | `summary.json` จาก `loadgen` ทุกขั้นที่โจทย์กำหนด | ทุกขั้นผ่านเกณฑ์ · ไฟล์อยู่ใน repository |
| NFR-02 | `f1_no_hardhat` ≥ 0.800 บนชุดลับ 82 ภาพ | `predictions.jsonl` + ผล `hw_checker` | ค่า ≥ 0.800 · ไม่ใช้ test 82 ภาพของ Roboflow |
| NFR-03 | F1(trained) − F1(baseline epoch 3) ≥ 0.050 | predictions 2 ไฟล์ (trained / baseline) | ผลต่าง ≥ 0.050 |
| NFR-04 | ปิด GPU 1 ที่วินาที 30 · error ช่วง [40, 90) = 0 | `failover_timeline.json` + `nginx_error.log` | error = 0 ในช่วงดังกล่าว |
| NFR-07 | key ไม่อยู่ใน repository ทุก branch · NGINX ตรวจ key · เปิดออกอินเทอร์เน็ตเฉพาะพอร์ต 8080 · ไม่ส่งภาพชุดลับออกนอกเครื่องเช่า | ผลสแกนความลับทั้ง repository ทุก branch และประวัติ (เก็บเป็นไฟล์) · รายการพอร์ตที่ฟังบนเครื่องเช่าแสดงเฉพาะ 8080 · checklist K8 · ส่วน NGINX ตรวจ key = TC-NGINX-1 (mock) + เทียบซ้ำบนเครื่องเช่า | สแกนไม่พบ key · พอร์ตภายนอกมีเฉพาะ 8080 · checklist ครบ |
| NFR-10 | train ≤ 60 นาที · epoch ≥ 10 | `train-log.csv` + heartbeat | ทั้งสองเงื่อนไข |
| NFR-11 | seed = int(sha256(NONCE)[:8], 16) | `train-config.json` (K2) | seed ตรงสูตร |

## 6. Exit Criteria (ตัวเลข)

| # | เกณฑ์ | ค่า | วัดจาก |
|---|---|---|---|
| E1 | TC ระดับ Must ผ่าน | **100%** | `TEST-REPORT.md` |
| E2 | TC ระดับ Should ผ่าน | ≥ **95%** | `TEST-REPORT.md` |
| E3 | ข้อบกพร่องเว็บ severity 1 (ผิดกติกา R/G หรือรั่วข้อมูลข้ามหน่วย) ที่ยังเปิด | **0** | TEST-REPORT §ข้อบกพร่อง |
| E4 | ข้อบกพร่องเว็บ severity 2 ที่ยังเปิด | ≤ **2** พร้อมแผนแก้ | TEST-REPORT |
| E5 | ชุด 30 รายการได้สถานะสุดท้ายครบ (TC-G1-3) | ≤ **60 วินาที** (นับจากกดส่งถึงครบ 30 รายการที่ต่างกัน) | เวลาที่พิมพ์ในบันทึกการรัน |
| E6 | ทุก FR (21) และ BR (16) มี TC ที่ผ่าน · และทุก AC ของ User Story ระดับ Must มี TC ตาม §5.6 (ช่องว่างที่ระบุไว้ต้องปิดหรือบันทึกเหตุผล) | **100%** (FR-21 ผ่าน D5) | ตาราง §5 · §5.6 |
| E7 | TC ที่มี GIF หลักฐาน | **100%** ของ TC อัตโนมัติ | `hw/evidence/gif/` |
| E8 | TC ที่ล้มแล้วถูกจำแนก (เว็บผิด/แผนผิด/สคริปต์ผิด) | **100%** | TEST-REPORT |
| E9 | ความไม่เสถียร (flaky): TC ที่ผลเปลี่ยนเมื่อรันซ้ำโดยไม่แก้โค้ด | **0** | รันชุดปกติเต็ม **2 ครั้งทุกรอบส่งมอบ** แล้วเทียบผลรายตัวจาก `out/summary-main.tsv` ของทั้งสองรอบ (ไม่ใช่เฉพาะเมื่อมีความผิดปกติ) |
| E10 | D5: รันกับ `BUG_MODE=1` แล้วล้มอย่างน้อย | ≥ **3** กติกาที่ถูกบิดต่างกัน (V17) · นับ "กติกาที่ถูกบิด" ไม่ใช่จำนวน TC ที่ล้ม | `BUG-HUNT.md` |
| E11 | สคริปต์โฮสต์ TC-HOST-1…7 | ผ่านทั้งหมด หรือข้อที่ไม่ผ่านถูกจำแนกเหตุ (เว็บผิด/สคริปต์ผิด) | `evidence/codex-review/hostchecks-run-1.txt` + `hostchecks-run-2.txt` |

เกณฑ์หยุด: พบ severity 1 ที่แก้ไม่ได้ในรอบเดียว → ไม่ส่งมอบ (บันทึกใน `DELIVERY.md`)

## 7. D5 · Bug Hunt

รันชุดเดิมกับเว็บที่เปิด `BUG_MODE=1` โดยไม่เปิด `BUGS-SECRET.md` · TC ที่ล้ม = สัญญาณของกติกาที่ถูกบิด · สรุปใน `BUG-HUNT.md`

## 8. ความเสี่ยงและข้อจำกัดของแผน

- TC-G1-3 ใช้เวลาจริงซึ่งขึ้นกับเครื่อง (CPU ของ Docker Desktop) · ถ้า > 60 s ให้ตรวจก่อนว่าเป็นเว็บช้าหรือเครื่องช้า
- ~~G10 ที่ 89.9/90.1 ต้องใช้ ≥ 1,000 รายการ~~ **(ข้อความเดิมผิด แก้แล้วตาม PLAN-REVIEW QA-14)**: หลังปัดครึ่งขึ้น 1 ตำแหน่ง 89/99 = 89.899… → **89.9** และ 91/101 = 90.099… → **90.1** จึงใช้ 99 และ 101 รายการได้ (TC-G10-5, TC-G10-6) · และ 188/209 = 89.952… → **90.0** ใช้ตรวจว่าเทียบค่าที่ปัดแล้ว (TC-G10-7) · หน่วย `rules-explain.test.mjs` ยังตรวจ 899/901 ตามเดิม
- FR-09 timeout 60 วินาที และ NFR-09 (restart) ต้องควบคุม stack เอง จึงทำเป็นสคริปต์โฮสต์ TC-HOST-7 / TC-HOST-5 (ไม่ใช่ Playwright) · timeout ตรวจที่ 55 s (ผ่าน) และ 65 s (ล้ม) · ไม่ตรวจที่ 60 s พอดีเพราะเวลาจริงของ Docker/NGINX/Node คลาดเคลื่อนระดับวินาที จะได้ผลไม่นิ่ง
- NGINX log ถูกเขียนต่อท้ายตลอดและ reset ไม่ล้าง → TC ที่อ่านต้องใช้ baseline (§1) · TC ที่ส่งงานทิ้งไว้ไม่รอจบอาจทำให้คำขอของมันไปตกในหน้าต่าง log ของ TC ถัดไป (เคยพบจริงตอนเพิ่ม TC-G12-11 รอบแรก → แก้โดยให้รอจบ และกรองด้วย request_id ของ TC เอง)
- ช่องว่างของระบบที่พบจากการตรวจนี้ (ไม่ใช่ช่องว่างของแผน): ผู้แก้และเวลาแก้ผลถูกเก็บใน DB แต่ไม่แสดงและไม่ส่งออกทาง API (US-12) · อยู่ใน PLAN-REVIEW "ข้อสังเกตต่อระบบ"
- TC-FO-2 ต้องหยุด `mock-ai-1` จริง จึงรันเป็นเฟสแยก (`run.sh` หยุด→รอ 10 s→รัน→เปิดคืน)
- `X-Test-Time` เป็น hook เฉพาะการทดสอบของเว็บนี้ (บันทึกใน DESIGN §11) · ชุดผู้สอนอาจใช้วิธีอื่นตัดวัน
