# P0-1 · คำตอบของ AI

- ขั้น: P0
- ผู้ตอบ: Claude Code (claude-sonnet-5-5) main session
- พรอมต์ที่ตอบ: [P0-1-prompt.md](P0-1-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)

---

[2026-12-22T06:44:21.758Z] กำลังอ่าน README กลางกับโจทย์ A7/B2 เพื่อทำแผน

[2026-12-22T06:44:57.865Z] ## ⚠️ ก่อนอื่น: เดดไลน์
README ระบุ **ส่งภายในอาทิตย์ 20 ธ.ค. 2569 เวลา 18:00** แต่วันนี้ 22 ธ.ค. ผู้สอนเก็บสำเนา repo ตอนถึงกำหนด และไม่นับการแก้หลังจากนั้น ต้องเช็กกับผู้สอนว่าขยายเวลาไหม ถ้าไม่ได้ขยาย งานที่ส่งช้าอาจไม่ถูกนับ ผมไม่เห็นประกาศขยายใน README

## ข้อมูลของคุณ (เลขผู้สอบ 40)
| | แทร็ก A | แทร็ก B |
|---|---|---|
| โจทย์ | ข้อ 7 SiteGate | ข้อ 2 VoiceOfCustomer |
| repo | `cwn-id40-track-a` | `cwn-id40-track-b` |
| nonce | `[NONCE-A-REDACTED]` | `[NONCE-B-REDACTED]` |
| ป้ายเครื่องเช่า | `hw-40a-jfk4by` | `hw-40b-0f4bd9` |
| โมเดล | `yolo11s.pt` fine-tune (ตรวจหมวก/หน้ากาก/เสื้อสะท้อนแสง) | `Qwen3-4B-Instruct-2507` + LoRA/QLoRA (จัดประเภทข้อความ `pos`/`neu`/`neg`/`q`) |
| ข้อมูล | Roboflow `construction-site-safety` v28 | `pythainlp/wisesight_sentiment` |
| เทรนบน | 1 GPU | 1 หรือ 2 GPU |
| ตัวชี้วัดหลัก | `f1_no_hardhat` ≥ 0.800 และดีกว่า baseline ≥ 0.050 | `macro_f1` ≥ 0.450 และดีกว่า baseline ≥ 0.030 |
| SLO | p95 `latency_ms` ≤ 500 ms | p95 `ttft_ms` ≤ 2000 ms และ p5 `speed_tps` ≥ 15 |
| test case ขั้นต่ำเฉพาะข้อ | 18 ข้อ | 17 ข้อ |
| ไฟล์ Release | `best.pt` + `baseline.pt` | `adapter.tar.gz` |

คะแนนรวม = (A + B) ÷ 2 แต่ละข้อทำครบแยกกัน ทั้ง repo, nonce, เครื่องเช่า, tag `hw-final` และ Release

## แผนทำงาน

**ขั้น 0: เตรียม (ไม่เสียเงิน)**
1. ลงทะเบียนเลขผู้สอบเสร็จแล้ว (คุณได้เลข 40)
2. โหลดจาก `t0_kit/`: `recorder.py` (เช็ก sha256 `954d3c36…4f3a`, ห้ามแก้) และ `hidden_eval_p07_*.zip`, `hidden_eval_p02_*.zip`
3. สร้าง repo Public 2 อัน ใส่ README บนสุดตามแบบ (ชื่อ, รหัสพนักงาน, เลขผู้สอบ 40, ข้อ A+B) และ `submission.json`
4. เตรียม `.env`: `VAST_API_KEY`, `ROBOFLOW_API_KEY` (A), `HF_TOKEN` (B)

**ขั้น 1: ทำบนเครื่องเรา (ไม่มีค่า GPU) ทำ A กับ B ขนานกันได้**
- **ระยะ A (เอกสาร):** USER-STORIES (≥15 เรื่อง อ้างบทสัมภาษณ์), REQUIREMENTS (G1–G12 + R1–R4 พร้อมค่าขอบ), DESIGN (Mermaid 4 ภาพ + Outbox/Dispatcher), TEST-DATA, `BUG_MODE=1` ที่ทำผิด 3 ข้อ
- **ระยะ B (build):** แตกงาน 10–14 บล็อก → `blocks.json`, DAG/Gantt, ให้ agent-team สร้างเว็บ Next.js พอร์ต 3430 + Postgres + Dispatcher + mock-ai
- **สร้างเว็บให้ได้ตาม spec:** `data-testid`, บัญชีทดสอบ (`staff1`, `staff2`, `reviewer1`, `admin1`), `/api/health`, `/telemetry`, เปิดด้วย 3 คำสั่ง
- **ระยะ D:** Test Charter ≥4, Test Plan ≥30 case, Playwright + GIF ทุก case, BUG-HUNT
- **ซ้อมสคริปต์บนข้อมูลชุดเล็กก่อนเช่าเครื่อง** (train 1 epoch, eval, loadgen, recorder) เพราะต้องเช่าต่อเนื่องครั้งเดียว

**ขั้น 2: เช่า GPU (เสียเงิน)**
- ทำทีละข้อ เครื่อง 1 node × 2 GPU, ตั้งเพดานราคา, ป้ายเครื่องตามตารางข้างบน
- เปิด `recorder.py` ก่อนเริ่ม ลำดับ `phase`: `setup → train → eval → serve → load → failover → teardown`
- push `evidence-live` ทุก ≤15 นาที (K3) ถ้าห่างเกินจะเป็นธงแดง
- **train ≤60 นาที:** ติด timelapse จับภาพทุก 20 วินาที
- วัด baseline และโมเดลที่เทรนผ่าน NGINX `127.0.0.1:8080` ตามลำดับ `ORDER` (4 คำขอพร้อมกัน, ห้ามเรียก upstream ตรง)
- loadgen 3 แบบ (`c1`/`c2`/`c3`) + Failover (หยุด GPU 1 ที่วินาทีที่ 30 จาก 90)
- ปิดงาน: ลบเครื่อง, เก็บ billing + วิดีโอย้อนตรวจ, ลบ token

**ขั้น 3: ปิดงาน**
- ทำ `COMPARE.md`, `SERVING.md`, `cost.md`, `DELIVERY.md`
- แนบ weights ใน Release `hw-final`
- ไล่ checklist "ตรวจตัวเองก่อนส่ง" (ไม่มี key/`.env` ใน repo ทุก branch)
- tag `hw-final` แล้วส่ง Google Form พร้อม URL และ commit ID ของทั้ง 2 repo

## จุดเสี่ยงของข้อคุณ
- **A7:** ภาพ train เป็น mosaic ส่วน validation/hidden เป็นภาพเดี่ยว ต้องเลือก `conf_threshold` จาก validation เท่านั้น ห้ามแตะ test set 82 ภาพ และห้ามใช้ `best.pt` ของบทเรียน
- **B2:** คลาส `q` มีน้อยมาก (57 จาก 2,671) แต่ macro F1 ให้น้ำหนักเท่ากันทุกคลาส ต้องกำหนด prompt ให้จับ `q` ได้ และ `conf_pct` ต้องคำนวณจาก logprobs ห้ามให้โมเดลพิมพ์เอง
- **ทั้งคู่:** hash ของ weights ต้องอยู่ใน heartbeat ก่อน `teardown` และ `split.json` ห้ามซ้ำกับชุดลับ (K6)
- **ค่าเช่า:** ประมาณ A $0.5–1.5 (1.5–2.5 ชม.), B $1.5–3 (2–3 ชม.) รวมเผื่อเครื่องเปิดไม่ขึ้น

เริ่ม scaffold repo ทั้ง 2 ก่อนไหม หรือจะเช็กเดดไลน์กับผู้สอนก่อน?
