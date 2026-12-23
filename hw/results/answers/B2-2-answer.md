# B2-2 · คำตอบของ AI

> ไฟล์นี้เป็นสำเนาของ `B1-2` (พรอมต์/คำตอบชุดเดียวกัน ใช้กับหลายขั้น: B1, B2)

- ขั้น: B1, B2
- ผู้ตอบ: Claude Code subagent general-purpose (claude-sonnet-5-5)
- พรอมต์ที่ตอบ: [B2-2-prompt.md](B2-2-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../plan/blocks.json` · `../../plan/PLAN.md` · `../../app/`

---

แทร็ก A ข้อ 7 SiteGate เสร็จตามที่สั่ง ยกเว้นสคริปต์ GPU ที่เป็นร่างและยังไม่เคยรัน ผมไม่ได้ commit/push อะไร และไม่ได้แตะโฟลเดอร์อื่น ยกเว้นอ่าน `_kit`

**ผลที่รันจริง**
- `node --test hw/test/rules-explain.test.mjs` → 41 ผ่าน 0 ไม่ผ่าน (ครบทุกแถวใน TEST-DATA §1 ทั้ง G7 และ mock, G9/G10 รวมปัดครึ่งขึ้น 6.3, G6 Retry-After, G8 นับ code point, G2 magic bytes, B1)
- ขึ้นสแตกด้วย `docker compose -p sg40a` พอร์ต 3440 แล้ว `/api/health` ตอบ `{"status":"ok"}`
- `node hw/test/smoke.mjs` ใน mode ปกติ (`BUG_MODE=0`) → 109 ผ่าน 0 ไม่ผ่าน รวมขั้นหยุด `mock-ai-1`
  - ชุด 30 รายการเสร็จใน 1.4 วินาที และ upstream ทั้ง 2 ตัวมี count มากกว่า 0
  - ทุก request_id ใน results พบใน `nginx_access.log`
  - G4 (ด่วน 4 ตัวแรกแล้วปกติ), G5 fail2/poison attempts=3, G8 9/10/11, G6 429 ที่ Retry-After 60 และ 120, RBAC, CSV, report ผ่านหมด
  - ขั้นหยุด `mock-ai-1` (D-FO-2): ส่ง 20 รายการไม่มี ERROR และ upstream-row ตัวหนึ่งเป็น `down`
- รันซ้ำด้วย `BUG_MODE=1` (ข้ามขั้น failover) → 94 ผ่าน 11 ไม่ผ่าน เป็นผลของ B1/B2/B3 ทั้งสามจุด:
  - B1: `p4_nv2` ได้ ALERT
  - B2: ชุดด่วน 5 รายการถูกปฏิเสธ
  - B3: P+n=200 ได้ 429

  ข้อที่เหลือที่ตก (G4 order, telemetry-pending) เป็นผลต่อเนื่องจากชุดด่วน 5 ถูกปฏิเสธ
- ตรวจหน้าเว็บจริงใน Browser pane: ล็อกอินผ่านหน้า UI → /results แสดง `result-row` พร้อม data-* ครบ, dialog แก้ผลแสดง `override-error` เมื่อเหตุผลสั้นไป ส่วน Playwright MCP เชื่อม extension ไม่ได้
- จบแล้ว `docker compose -p sg40a down -v` ไม่มี container ค้าง และลบ `.env` ที่ copy มาแล้ว

**ไฟล์ที่สร้าง** (ทั้งหมดใต้ `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\`)
- `.gitignore`
- `hw/app/docker-compose.yml`, `.env.example`
- `hw/app/web/` Next.js 15 + Postgres:
  - `lib/`: `rules.js`, `dispatcher.js`, `db.js`, `auth.js` และไฟล์อื่น
  - `app/api/*` ครบทุก route
  - หน้า /login /submit /results /report /telemetry
  - `Dockerfile`, `package-lock.json`
- `hw/app/mock-ai/server.js` (Node ไม่มี dependency) และ `Dockerfile`
- `hw/app/nginx/default.conf.template`
  - key มาจาก env ผ่าน envsubst ไม่ได้ hardcode
  - `least_conn`, `proxy_next_upstream error timeout non_idempotent`
  - log format `hw` พร้อมแท็ก
- `hw/test/rules-explain.test.mjs`, `smoke.mjs`, `gen-images.mjs`
- `hw/plan/blocks.json` (14 บล็อก, 13 skill, มี `review`, ไม่วน) และ `PLAN.md`
- `hw/app/ai/train/train_yolo.py`, `serve/server.py`, `serve/launch_2gpu.sh`, `serve/nginx.conf.template`, `eval/run_eval.py`, `loadgen/run_loadgen.py`
- `hw/docs/DESIGN.md` เพิ่มหัวข้อ §11 Implementation notes

**ที่ยังไม่ทำหรือยังไม่ได้ทดสอบ**
- สคริปต์ใน `hw/app/ai/` เป็นร่างที่รันไม่ได้ในเครื่องนี้ ผ่านแค่ `python -m py_compile` และ `bash -n` (ทดสอบ sed render ของ nginx template เฉพาะส่วน upstreams); ส่วนหัวไฟล์ระบุว่า "DRAFT - NOT RUN" แล้ว
- สิ่งที่ยังไม่แน่ใจใน `train_yolo.py` คือการ copy `baseline.pt` ผ่าน callback `on_model_save` ที่ epoch 3 ต้องตรวจบนเครื่องจริง มี `save_period=1` สำรองไว้
- PLAN.md: B09 (review) และ B10–B14 (GPU, E2E, ปิดงาน) ตั้ง `done=false`; B01/B02 ตั้ง true เพราะเป็นเอกสารที่มีอยู่ก่อนรอบนี้ ไม่ได้ทำในรอบ build
- ไม่ได้สร้าง `agent-team/`
- build-stamp ตอนนี้แสดง commit เป็น `nogit` เพราะ repo ยังไม่มี commit (อ่านจาก `.git` ที่ mount เข้า container) ต้องเช็กอีกครั้งหลัง commit แรก

**ที่ตีความหรือเบี่ยงจากเอกสาร** (รายละเอียดใน DESIGN.md §11)
- REQUIREMENTS G6 เขียน "P+n=209 → Retry-After 60" ซึ่งขัดกับสูตร ผมยึดสูตรและ TEST-DATA D-G6-4 คือ 208 → 60, 209 → 120
- `fail2` ใช้ header `X-Attempt` ที่ Dispatcher ส่งไป เพราะ mock มี 2 replica ตัวนับในหน่วยความจำแยกกันจะนับผิด
- upstream ที่ปิดอยู่ยังมีแถว `down` เพราะ web รู้ addr ล่วงหน้าจาก `KNOWN_UPSTREAMS` ที่ resolve ผ่าน DNS
- G10 เทียบกับค่าที่ปัดแล้ว (หน่วย 0.1%)
- เพิ่ม header `X-Test-Time` (ต้องมี `X-Test-Key`) ใน `POST /api/batches` เพื่อทดสอบขอบวัน D-G9-8
- ผมสั่ง `docker compose up --build` ซ้ำหนึ่งครั้งเพราะรอบแรกเจอ TLS error ชั่วคราวตอนดึง image
