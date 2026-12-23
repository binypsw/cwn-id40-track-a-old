# DASH-4 · คำตอบของ AI

- ขั้น: DASH
- ผู้ตอบ: Claude Code subagent general-purpose (claude-sonnet-5-5)
- พรอมต์ที่ตอบ: [DASH-4-prompt.md](DASH-4-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../app/dashboard/`

---

## รายงาน: Live Training Dashboard + timelapse (Track A และ B)

ทำเสร็จและตรวจแล้วทั้งสอง repo ในแบบ mock และกับเว็บ mock จริง ส่วนหน้า Vast.ai จริง ssh ไปเครื่อง GPU จริง และการรันบน host Windows ยังไม่ได้ทดสอบ ไม่ได้ commit/push อะไร

### ไฟล์ที่ได้
- ทั้งสอง repo มีโค้ดชุดเดียวกันใน `hw/app/dashboard/` แตกต่างกันที่ `config.json` และ `README.md` (ภาษาไทย) เท่านั้น
  - Track A: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\app\dashboard\` (พอร์ต 19040, val mAP50, eval 82 รายการ)
  - Track B: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-b\hw\app\dashboard\` (พอร์ต 19041, macro_f1, eval 200 รายการ)
- ไฟล์หลัก: `dashboard_server.mjs`, `public/dashboard.html`, `probe.py`, `capture_timelapse.mjs`, `make_timelapse_videos.sh`, `record_vast_backcheck.mjs`, `save_vast_state.mjs`, `capture_gpu_scenes.mjs`, `lib/`, `rehearse.sh`, `selftest.mjs`, `mock_remote.mjs`, Dockerfile, `docker-compose.yml` (ชื่อ project `dash40`)
- แก้เฉพาะหัวข้อ dashboard/timelapse ใน `hw/app/ai/RUNBOOK.md` ของทั้งสอง repo (A หัวข้อ 11, B หัวข้อ 8 และบรรทัด checklist)

### สิ่งที่ผมแก้จากงานของ agent ที่ตายไป
1. **เบลอแล้วตารางในหน้า Billing หายทั้งตาราง**: ข้อความ "balance" ทำให้ตารางถัดไปถูกเบลอหมด วิดีโอ `vast_backcheck.mp4` จึงไม่เห็นแถว instance แก้ใน `lib/privacy.mjs` ให้เบลอเฉพาะเซลล์หรือข้อความที่มีคำนั้น และเพิ่มการทดสอบใน `selftest.mjs` ว่าป้ายเครื่อง เวลาจบ และยอดของแถว Billing ยังอ่านออก ส่วนยอด balance ต้องเบลอ
2. **ภาพ Vast ในช่อง 1 เล็กอ่านไม่ออก**: ปรับ viewport เป็น 900×412 จนตัวหนังสืออ่านได้
3. **`rehearse.sh` ไม่ build image ของ capture** จึงใช้ image เก่า เพิ่มขั้น build แล้ว
4. **`capture_gpu_scenes.mjs` ใช้กับ Track B ไม่ได้**: B ไม่ redirect ไป `/results` หลังส่งงาน จึงรอเปล่า 15 วินาที ตอนนี้รอทั้งสองแบบ
5. สร้างชุดของ Track B ทั้งหมด

### ผลการตรวจ (รันซ้ำครบทั้ง A และ B หลังแก้เสร็จ)
- **rehearsal ใน Docker** (`bash rehearse.sh` ใช้เวลาราว 6 นาทีต่อ repo): selftest ผ่านทั้ง 47 ข้อทั้งสอง repo ไม่มี FAIL
- **ภาพ timelapse** (interval 20 วินาทีเป็นค่า default): ได้ 8 ภาพ (train_0001–0005, eval_0001–0003) ขนาด 56–68 KB ต่อภาพ ต่ำกว่าเพดาน 150 KB มาก
  - ทุกภาพ 1280×720 JPEG q≈70 เลขต่อเนื่อง ห่างกัน 20 วินาที ±0.4 วินาที
  - อัปโหลดต่อภาพใช้ 0.1–0.16 วินาที และภาพไปอยู่ใน `evidence/evidence/live/timelapse/frames/` ของเครื่องปลอมจริง
- **นาฬิกาและ phase ใน overlay เปลี่ยนตามไฟล์ PHASE ปลอม**: ดูจากภาพ train และ eval เห็นนาฬิกา UTC เปลี่ยน, phase เปลี่ยน train → eval, sha, nonce และตัวชี้วัดของแต่ละ track ถูกต้อง
- **mp4**: train.mp4 5 วินาที 78 KB, eval.mp4 3 วินาที 56 KB เป็น 1280×720 h264 yuv420p ทดสอบเพิ่ม 200 ภาพที่เลขขาดช่วง ได้วิดีโอ 180.0 วินาที ไม่เกิน 3 นาที ขนาด 0.57 MB (A) และ 0.73 MB (B)
- **พิสูจน์ว่าเบลอ** (ใช้หน้า Vast ปลอมที่ใส่อีเมล ยอดเงิน และ API key ปลอม วัดความคมของแต่ละบริเวณ):
  - อีเมล 34.4 → 0.05
  - key 41.5 → 1.8
  - balance 27.6 → 0.5
  - ราคา $/hr ยังอ่านได้ (8.74 เท่าเดิม)
  - ทดสอบอีเมลที่แตกเป็นหลาย node ก็ผ่าน
  - ถ้าไม่มี privacy layer จะ fail closed
  - ผมดูภาพเบลอด้วยตาแล้วด้วย
- **`vast_backcheck.mp4`**: 54.1 วินาที 1280×720 h264 ขนาด 165 KB เห็นแถว Billing ของ instance, นาฬิกา UTC และ nonce ส่วนที่เหลือเบลอ
- **GIF 3 ฉากกับ web mock stack จริงของทั้งสอง track**: รันเว็บ mock เป็น project `dash40web` บนพอร์ต 19050/19051 ไม่แตะ 3440/3450 ผลคือ `gpu-e2e` และ `gpu-load` ผ่าน
  - request_id 10 รายการตรงกับ `nginx_access.log` และ `/telemetry` เห็น upstream ทั้ง 2 ตัวเป็น `up`
  - build-stamp อยู่ในภาพ
  - GIF 10 fps กว้าง 960 ขนาด 175–490 KB ยาว 10–15 วินาที
  - `gpu-failover` ทดสอบกับเว็บปลอมใน rehearsal เท่านั้น
- **ทดสอบกรณีผิดปกติ**:
  - ไม่มี state file: ช่อง 1 ขึ้น "no vast state" และไม่ crash
  - รีสตาร์ตโดยโฟลเดอร์ local ว่าง: เลขภาพต่อจากรายการบนเครื่องปลอม (4–6)
  - อัปโหลดล้มเหลว: log และเข้าคิว ไม่ crash
  - ssh ปลายทางล่ม: server ขึ้น `ok:false` และ capture ยังวิ่งต่อ
- `node --check` ผ่านทุก `.mjs`, `bash -n` ผ่านทุก `.sh`, `probe.py` ใช้งานได้ใน rehearsal
- **เก็บกวาด**: ไม่มี container หรือ volume `dash40*` เหลือ ลบ `out/` และ `.state/` ออกจากทั้งสอง repo แล้ว ไม่มี node_modules หรือ secret ใน repo

### ที่ยังพิสูจน์ไม่ได้ถ้าไม่มีของจริง
- หน้า Vast.ai จริง: ต้องล็อกอินจริง เลย์เอาต์อาจต่างจากหน้าปลอม และ **ยอด balance เบลอแบบ heuristic** ต้องดูภาพ/วิดีโอด้วยตาก่อนใช้ทุกครั้ง
- ssh และ `nvidia-smi` ไปเครื่อง Vast จริง รวมถึง latency จริง (ใน Docker วัดได้แค่ ~0.1 วินาที)
- การรันบน host Windows ผ่าน `npm install` + `node`: ผมไม่ได้ติดตั้ง Playwright บน host เพราะต้องดาวน์โหลด chromium ซึ่งต้องขออนุญาตก่อน ที่ทดสอบจริงคือใน Docker ด้วย image `mcr.microsoft.com/playwright:v1.49.1-jammy` ส่วนบน host ตรวจแค่ `node --check`
- ฉากที่ upstream เปลี่ยนเป็น `down` จริงของ `gpu-failover.gif`
- `recorder.py` จริง ผมไม่ได้รัน (อ่านอย่างเดียว) ภาพจะถูก hash ตอน heartbeat รอบถัดไป

### สิ่งที่คุณต้องทำเอง
1. ในแต่ละ `hw/app/dashboard/` รัน `npm install && npx playwright install chromium` (ต้องมี ffmpeg ใน PATH)
2. `node save_vast_state.mjs` ล็อกอิน Vast.ai เองครั้งเดียว (2FA เอง) แล้วกด Enter จะได้ `_private/vast_state.json` นอก repo ห้ามคัดลอกขึ้นเครื่องเช่า
3. `node capture_timelapse.mjs --vast-once` แล้วเปิด `.state/vast_latest.jpg` ดูว่าอีเมล ยอดเงิน และ key เบลอจริงและป้ายเครื่องยังอ่านได้ (ถ้าแถบเบลอด้านบนทับข้อมูลที่ต้องการ ปรับ `PRIVACY_BAND`)
4. ตั้ง env `REMOTE_HOST`, `REMOTE_PORT`, `REMOTE_USER`, `SSH_KEY` ช่วง `setup` เปิด 2 terminal: `node dashboard_server.mjs` กับ `node capture_timelapse.mjs` capture จะจับเองตาม `~/hw/PHASE` ในช่วง `train` และ `eval` ทุก 20 วินาที
5. **ก่อน** `echo teardown > ~/hw/PHASE` ให้รัน `make_timelapse_videos.sh` บนเครื่องเช่า (วิธีอยู่ใน README หัวข้อ 5)
6. ฉาก GPU: `node capture_gpu_scenes.mjs e2e|load|failover` ตอน phase `serve`/`load`/`failover` ตั้ง `ITEMS_DIR` (A) หรือ `ITEMS_FILE` (B) ส่วน `failover` ใช้ `--delay 25 --duration 20` และต้องซิงก์เวลากับ loadgen ด้วยมือ
7. ภายใน 60 นาทีหลังลบเครื่อง รัน `node record_vast_backcheck.mjs --out vast_backcheck.mp4` แล้วดูวิดีโอด้วยตาก่อน push

### หมายเหตุ
- Docker Desktop ผมเป็นคนเปิด แต่ยังปล่อยไว้เพราะ `voc40b-gpu-nginx-1` ของ agent อื่นรันอยู่ ไม่ได้ปิด
- image `dash40-dash`, `dash40-remote`, `dash40-capture` และ `dash40web-*` ยังอยู่ใน cache ของ Docker ลบได้ด้วย `docker rmi` ถ้าต้องการพื้นที่คืน
- ชื่อ image `dash40-dash` ใช้ร่วมกันทั้งสอง track (เหมือนกันยกเว้น config) ควรรัน `rehearse.sh` ของ A และ B ทีละอัน ไม่รันพร้อมกัน เพราะ project ชื่อเดียวกัน
- `_workspace\dash_src` ที่ได้รับแจ้งว่าเป็น scratch ไม่ใช่โค้ด dashboard (เป็นสคริปต์ train/serve) ผมไม่ได้ใช้
