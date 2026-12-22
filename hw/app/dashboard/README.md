# Live Training Dashboard + timelapse · hw-40a-jfk4by

เครื่องมือหลักฐานขั้นที่ 4 / 6 / 7 ของ `_kit/README_central.md` — โค้ดชุดเดียวกันกับ repo แทร็กอื่น ต่างกันแค่ `config.json`
(tag `hw-40a-jfk4by` · nonce `jfk4byxdle53` · ตัวชี้วัด **val mAP50** · eval 82 รายการ · พอร์ต dashboard **19040**)

**ทำงานบน "เครื่องเรา" เท่านั้น** (ยกเว้น `make_timelapse_videos.sh` ที่รันบนเครื่องเช่า) · `recorder.py` ไม่แตะต้อง · ไม่มี secret ใน repo

| ไฟล์ | หน้าที่ |
|---|---|
| `dashboard_server.mjs` + `public/dashboard.html` + `probe.py` | หน้า 1280×720 4 ช่อง · server เรียก `ssh` ไปเครื่องเช่าทุก 3 วินาที (ครั้งเดียวต่อรอบ: ส่ง `probe.py` ทาง stdin) อ่าน `~/hw/PHASE` · nvidia-smi · `train-log.csv`/`val-log.csv` · `quality/*predictions.jsonl` · sha ของ `~/evidence` |
| `capture_timelapse.mjs` | Playwright จับภาพทุก **20 วินาที** ช่วง `train`/`eval` → `train_0001.jpg…` `eval_0001.jpg…` (JPEG q70 · 1280×720) แล้วอัปโหลดทันที · ตรวจ phase จากเครื่องเช่าเอง · เลขภาพต่อเนื่องแม้รีสตาร์ต (ดูทั้งโฟลเดอร์ local และ remote) · ล้มเหลวไม่ crash (เข้าคิว + log) · ยังจับภาพหน้า Vast.ai (เบลอ) ให้ช่อง 1 |
| `make_timelapse_videos.sh` | **รันบนเครื่องเช่า** ก่อน `teardown` → `train.mp4` `eval.mp4` (1 fps 1280×720 crf 28; เกิน 10 MB ลด crf/ความกว้างอัตโนมัติ; ตัดที่ 180 วินาที) |
| `record_vast_backcheck.mjs` | วิดีโอ `vast_backcheck.mp4` (Billing → Instances ว่าง · นาฬิกา UTC + nonce · เบลอ) |
| `save_vast_state.mjs` | **ผู้ใช้รันเอง 1 ครั้ง** ล็อกอิน Vast.ai แล้วเก็บ storage state นอก repo |
| `capture_gpu_scenes.mjs` | GIF 3 ฉาก `gpu-e2e.gif` `gpu-load.gif` `gpu-failover.gif` (10 fps · กว้าง ≤960 · ≤3 MB · ≤20 วินาที) |
| `lib/privacy.mjs` | ชั้นเบลอ + ตรวจรั่ว (fail closed) ใช้ร่วมกันทุกสคริปต์ที่แตะหน้า Vast.ai |
| `rehearse.sh` `Dockerfile` `docker-compose.yml` `mock_remote.mjs` `lib/mock_pages.mjs` `selftest.mjs` | ซ้อมทั้งสายใน Docker (project `dash40`) โดยไม่ใช้ GPU/บัญชี Vast |

## 1. เตรียมครั้งเดียว (เครื่องเรา · Node ≥ 20, ffmpeg ใน PATH สำหรับ backcheck/GIF)

```bash
cd hw/app/dashboard
npm install                      # playwright 1.49.1 (รุ่นเดียวกับ image mcr.microsoft.com/playwright:v1.49.1-jammy)
npx playwright install chromium
```

**ล็อกอิน Vast.ai (ต้องเป็นคุณเอง — สคริปต์ล็อกอินแทนไม่ได้):**

```bash
node save_vast_state.mjs         # เปิดเบราว์เซอร์จริง → ล็อกอิน (2FA เอง) → เห็นหน้า Instances → กลับมากด Enter
```
ได้ไฟล์ `../../../../_private/vast_state.json` (= `D:\workspace\videcode_exam\CWN_id40\_private\vast_state.json` นอก repo) หรือกำหนด `STATE_FILE`/อาร์กิวเมนต์ที่ 1 · สคริปต์ปฏิเสธพาธที่อยู่ในโฟลเดอร์ dashboard · ไฟล์นี้คือ session ล็อกอิน **ห้าม commit · ห้ามคัดลอกขึ้นเครื่องเช่า · ห้ามพิมพ์ลง log**

**ตรวจภาพเบลอด้วยตาตัวเอง 1 ครั้งก่อนใช้จริง (สำคัญ):**

```bash
node capture_timelapse.mjs --vast-once      # → .state/vast_latest.jpg  (เปิดดู: อีเมล/ยอดเงิน/API key ต้องเบลอ · label GPU uptime $/h ต้องอ่านออก)
```
ถ้าไม่เห็นป้ายเครื่อง (ต้องเช่าเครื่องก่อนถึงจะมีแถว) ให้ดูเฉพาะส่วนเบลอ · ถ้าอะไรยังอ่านออกที่ไม่ควร → แจ้ง/แก้ `lib/privacy.mjs` (ปรับ `PRIVACY_BAND` = ความสูงแถบเบลอบนสุด, ดีฟอลต์ 72 px)

## 2. ซ้อม mock ใน Docker (ไม่เสียเงิน · ~6 นาที)

```bash
bash rehearse.sh        # KEEP=1 bash rehearse.sh = ไม่ลบ container ตอนจบ (ล้างเอง: docker compose -p dash40 down -v)
```
สร้างเครื่องเช่าปลอม (sshd + `mock_remote.mjs`: PHASE เปลี่ยน setup→train→eval→teardown, log โตขึ้น, nvidia-smi ปลอม, git repo `~/evidence`) และหน้า Vast ปลอม **ที่มีอีเมล ยอดเงิน API key ปลอม** เพื่อพิสูจน์ว่าเบลอจริง → รัน capture ที่ interval 20 วินาทีจริง → ตรวจไฟล์ → รัน `make_timelapse_videos.sh` ผ่าน ssh → backcheck → GIF 3 ฉาก · ผลทั้งหมดอยู่ใน `out/` (ไม่ commit) · แก้ interval ตอนซ้อมได้ด้วย `CAPTURE_INTERVAL=5` (ค่าเริ่มต้นของสคริปต์จริงคือ 20)

## 2b. รันได้ 2 แบบ: บนเครื่องเรา (npx/node) หรือใน Docker

| | บนเครื่องเรา (host) | Docker image `mcr.microsoft.com/playwright:v1.49.1-jammy` |
|---|---|---|
| ใช้ทำอะไร | **งานจริงทั้งหมด** — ต้องใช้ host เพราะ `save_vast_state.mjs` เปิดเบราว์เซอร์จริงให้ล็อกอิน และ storage state อยู่บนเครื่องเรา | ซ้อม mock (`rehearse.sh`) · ทดสอบสคริปต์โดยไม่แตะเครื่องเรา |
| ติดตั้ง | `npm install && npx playwright install chromium` · ต้องมี `ffmpeg` (+ `gifsicle` ถ้ามี) ใน PATH สำหรับ `record_vast_backcheck.mjs`/`capture_gpu_scenes.mjs` | `docker compose -p dash40 build` (image มี ffmpeg gifsicle sshd python3 ครบ) |
| รันสคริปต์เดี่ยว | `node capture_timelapse.mjs` / `npx playwright …` | `docker compose -p dash40 run --rm --no-deps dash node <script>.mjs …` |

ไม่ต้องใช้ npx กับ Playwright โดยตรง — ใช้ `node <script>.mjs` หลัง `npm install` (`package.json` ล็อก playwright 1.49.1 ให้ตรงกับ image) · `node_modules/` และ `out/` ถูก `.gitignore` · ไม่มี secret ใดอยู่ใน repo (storage state อยู่ที่ `_private/` นอก repo)
**host เป็น Windows:** ssh คือ OpenSSH ของ Windows (ไม่มี ControlMaster) · ตั้ง `SSH_KEY` เป็นพาธไฟล์คีย์ที่ ACL ถูกต้อง · ใช้ PowerShell ตั้ง env ตามตัวอย่างข้างล่าง

## 3. ตัวแปร

| env | ความหมาย |
|---|---|
| `REMOTE_HOST` `REMOTE_PORT` `REMOTE_USER` (ดีฟอลต์ root) `SSH_KEY` | เครื่องเช่าจาก `vastai show instance` / `ssh-url` · **ไม่ hardcode · ไม่ถูกพิมพ์** |
| `STATE_FILE` | storage state ของ Vast (ดีฟอลต์ `_private/vast_state.json` นอก repo) |
| `DASH_PORT` (ดีฟอลต์ `19040`) `DASH_BIND` (127.0.0.1) `DASH_REFRESH_MS` (3000) | dashboard server |
| `PRIVACY_BAND` | ความสูง px ของแถบเบลอบนสุดหน้า Vast (72; 0 = ปิด) |
| `SSH_STRICT` (accept-new) `SSH_KNOWN_HOSTS` | โหมดตรวจ host key ของ ssh |

PowerShell: `$env:REMOTE_HOST='ssh5.vast.ai'; $env:REMOTE_PORT='12345'; $env:SSH_KEY="$HOME\.ssh\id_ed25519"`

> ทางเลือก tunnel: ไม่จำเป็นต้องมี `-L` สำหรับ dashboard (server เรียก `ssh` ตรง) · tunnel `-L 18080:127.0.0.1:8080` ของเว็บโหมด GPU แยกต่างหาก
> บน Windows OpenSSH ไม่มี ControlMaster → แต่ละรอบ probe ต้อง handshake ใหม่ (~0.5–1.5 วินาที) ยังอยู่ใน 3 วินาทีที่ตั้งไว้ · Linux/macOS/WSL ใช้ ControlMaster อัตโนมัติ

## 4. ลำดับการทำงานเทียบ phase ของ recorder

| เมื่อไร | ทำอะไร (เครื่องเรา ยกเว้นที่ระบุ) |
|---|---|
| ก่อนเช่า | ซ้อม `rehearse.sh` ผ่าน · `save_vast_state.mjs` · ตรวจภาพ `--vast-once` ด้วยตา |
| เช่าเครื่อง + เปิด recorder (`setup`) | ตั้ง env `REMOTE_*` · เปิด 2 terminal: <br>`node dashboard_server.mjs` (เปิด http://127.0.0.1:19040/ ดูว่า phase = setup, GPU ขึ้น)<br>`node capture_timelapse.mjs` (รอเฉย ๆ จนเห็น `phase: ... -> train`) |
| `echo train > ~/hw/PHASE` | capture เริ่มเองทันที (ภาพแรกทันที แล้วทุก 20 วินาที) → ดู `out/capture.log` ว่า `upload ... s` ไม่เกิน ~2 วินาที |
| `echo eval > ~/hw/PHASE` | capture สลับเป็น `eval_0001…` เอง (ภาพ `train_*` ภาพสุดท้ายจะอยู่ที่ที่เห็นก่อนสลับ) |
| `serve` ขึ้นไป | capture ว่าง (ไม่จับ) · ใช้ `capture_gpu_scenes.mjs` ตามหัวข้อ 6 |
| **ก่อน** `echo teardown > ~/hw/PHASE` | บนเครื่องเช่า: `bash make_timelapse_videos.sh` (หัวข้อ 5) |
| `teardown` → ลบเครื่อง | หยุด capture/dashboard (Ctrl+C) · ภายใน **60 นาทีหลังลบ** รัน `record_vast_backcheck.mjs` (หัวข้อ 7) |

ภาพที่อัปโหลด: เขียนที่ `~/.timelapse_incoming/<ชื่อ>.part` (นอก `evidence/` และ `results/` เพื่อไม่ให้ recorder hash ไฟล์ที่ยังไม่ครบ) แล้ว `mv` เข้า `~/evidence/evidence/live/timelapse/frames/` แบบ atomic — ใช้ `ssh … cat` แทน `scp` (ผลเหมือนกัน ใช้ connection เดียว) · **ไม่คงเวลาไฟล์เดิม** เพื่อให้ mtime = เวลาที่ไฟล์มาถึงจริง · recorder hash ภาพในรอบ heartbeat ถัดไป (≤ 60 วินาทีในช่วง `train`, ≤ 5 วินาทีใน `eval`) · `out/frames.tsv` เก็บเวลาถ่าย/ขนาด/ผลอัปโหลด/latency ของทุกภาพ

## 5. สร้าง train.mp4 / eval.mp4 (บนเครื่องเช่า ก่อน teardown)

```bash
scp -P <PORT> make_timelapse_videos.sh root@<HOST>:~/
ssh -p <PORT> root@<HOST> 'bash ~/make_timelapse_videos.sh'       # หรือส่งพาธโฟลเดอร์ timelapse เป็นอาร์กิวเมนต์
```
ผล: `~/evidence/evidence/live/timelapse/train.mp4` `eval.mp4` + พิมพ์ขนาดและ duration · สคริปต์ใช้ glob (เลขภาพขาดช่วงได้) · ต้องมี `ffmpeg` (`setup_remote.sh` ติดตั้งไว้) · อย่าลืมเช็กว่าไฟล์ `.sh` เป็น LF (`.gitattributes` บังคับให้แล้ว)

## 6. GIF 3 ฉากของเว็บ (`capture_gpu_scenes.mjs` · เครื่องเรา · เว็บ `AI_MODE=gpu` ต่อ tunnel แล้ว)

```bash
export WEB_URL=http://127.0.0.1:3430          # (ดีฟอลต์) ADMIN_PASS/STAFF_PASS ดีฟอลต์ = รหัสทดสอบสาธารณะของโจทย์
export ITEMS_DIR=<โฟลเดอร์ภาพ (jpg/png) อย่างน้อย 10 ไฟล์ — ส่ง 10 ไฟล์แรกตามชื่อ>
node capture_gpu_scenes.mjs e2e --out ../../evidence/gif                       # phase serve: ส่ง 10 รายการ → /results สถานะสุดท้าย → /telemetry (เก็บ request_id ใน gpu-e2e.request_ids.txt)
node capture_gpu_scenes.mjs load --duration 18 --out ../../evidence/gif        # สั่งพร้อมกับเริ่ม loadgen c3 (phase load)
node capture_gpu_scenes.mjs failover --delay 25 --duration 20 --out ../../evidence/gif   # สั่งพร้อมกับเริ่ม loadgen failover → อัดวินาทีที่ 25–45
```
ล็อกอินทำนอกวิดีโอ จึงเริ่มอัดที่หน้า `/telemetry` ตรงเวลา · ถ้า e2e ยาวเกิน 20 วินาทีจะเร่งความเร็วให้พอดี (พิมพ์เตือน · นาฬิกาใน build-stamp ยังเป็นเวลาจริง) · สคริปต์พิมพ์ `build-stamp` และสถานะ upstream ที่เห็น ให้ตรวจเทียบกับสิ่งที่โจทย์ต้องการ (ต้องเห็น `build-stamp` ทุกฉาก)

## 7. วิดีโอย้อนตรวจ (หลังลบเครื่อง ≤ 60 นาที)

```bash
node record_vast_backcheck.mjs --out vast_backcheck.mp4        # ~50 วินาที: Billing 28 วินาที → Instances ว่าง 20 วินาที
```
เปิดดูไฟล์ก่อนส่ง (เห็นแถว instance ของ `hw-40a-jfk4by` ในหน้า Billing? เบลออีเมล/ยอดเงิน/key? นาฬิกา+nonce มุมขวาล่าง?) แล้ววางที่ `evidence/live/vast_backcheck.mp4` · ต้องมี ffmpeg (libx264) ใน PATH — ถ้าเครื่องไม่มี รันใน Docker: `docker run --rm -v "$PWD:/w" -v <โฟลเดอร์_private>:/p:ro -w /w <image dash40-dash> node record_vast_backcheck.mjs --state-file /p/vast_state.json` (หลัง `docker compose -p dash40 build dash`)

## 8. ความเสี่ยง / ข้อจำกัดที่ต้องรู้ (พูดตรง ๆ)

- **หน้า Vast.ai จริงยังไม่เคยทดสอบ** (ทดสอบเฉพาะหน้า Vast ปลอมที่ใส่อีเมล/ยอดเงิน/API key ปลอม: เบลอผ่าน · แถวของ instance ในหน้า Billing ยังอ่านออก) (ต้องล็อกอินจริง) · โครง DOM เปลี่ยนได้ · การเบลอ = (1) แถบเบลอ `backdrop-filter` สูง 72 px ทับส่วนหัว (2) สแกนข้อความ: อีเมล · สตริงยาวคล้าย key · ข้อความที่มีคำ balance/credit/api key + จำนวนเงิน `$` ในส่วนหัว/แถบข้าง/เมนู (3) **fail closed**: ถ้าเจอข้อความอีเมล/key ที่ไม่ถูกเบลอ จะไม่บันทึกภาพ (ช่อง 1 ขึ้นข้อความเตือน) — แต่ **ยอดเงินคงเหลือเป็นแบบ heuristic** จึงต้องดูภาพแรกด้วยตา (หัวข้อ 1)
- แถบเบลอบนอาจทับข้อมูลที่ต้องการถ้า header ของ Vast สูงกว่า 72 px → ลด `PRIVACY_BAND` แล้วตรวจอีกครั้ง
- ถ้า storage state หมดอายุ ช่อง 1 ขึ้น `vast login expired` (ภาพเก่าค้างพร้อมคำเตือน) — เปิด `save_vast_state.mjs` ใหม่ระหว่างทางได้ ไม่ต้องหยุด capture
- ภาพที่อัปโหลดไม่สำเร็จจะเข้าคิวและส่งใหม่ภายหลัง (log `late upload`) แต่ภาพที่ถึงช้ากว่า 60 วินาทีไม่อยู่ในโซ่ K15 · ถ้า ssh ล่มยาว ให้แก้ network แล้วรอภาพถัดไป ห้ามสร้างภาพย้อนหลัง
- เครื่อง/เน็ตเราหลับ = ไม่มีภาพ: ตั้ง power plan ไม่ให้ sleep ตลอดช่วง train/eval (ขนาดภาพซ้อม ~60 KB ต่อภาพ ห่างจากเพดาน 150 KB มาก)
- phase ถูกอ่านจาก `~/hw/PHASE` ผ่าน server (อายุข้อมูล > 90 วินาทีถือว่าไม่รู้ phase และไม่จับภาพ)
- `rehearse.sh` ใช้ nvidia-smi **ปลอม** (ไฟล์ `~/.fake_nvidia_smi.csv` เมื่อไม่มีไบนารีจริง) — บนเครื่องจริงมี `/usr/bin/nvidia-smi` จึงไม่ถูกใช้ และช่อง 2 ไม่แสดง `[FAKE]`
- ในหน้า **Billing** จริง ชั้นเบลอจะเบลอเฉพาะเซลล์/ข้อความที่มีคำ balance/credit/api key (ไม่เบลอทั้งแถวหรือทั้งตาราง เพราะแถวของ instance คือหลักฐาน) — ถ้า Vast ใส่ยอดคงเหลือไว้ในตารางโดยไม่มีคำเหล่านี้ จะไม่ถูกเบลอ → **ดู `vast_backcheck.mp4` ด้วยตาก่อน push เสมอ** แล้วอัดใหม่ได้ (ภายใน 60 นาทีหลังลบเครื่อง)
- GIF ฉาก GPU ทดสอบกับเว็บโหมด mock จริงของแทร็กนี้เท่านั้น (ผ่าน `/telemetry`, `/results`, request_id ตรงกับ `nginx_access.log`) · ฉาก `failover` รันได้แต่ยังไม่เคยเห็น upstream เปลี่ยนเป็น `down` จริง (ต้องมี failover จริงบนเครื่องเช่า) · เวลาใน `--delay 25 --duration 20` ต้องซิงก์กับ loadgen ด้วยมือ
- ไม่ได้ทดสอบ: ssh ไปเครื่อง Vast จริง · nvidia-smi จริง · เวลา probe จริงผ่านอินเทอร์เน็ต (ซ้อมทำผ่าน sshd ใน Docker latency ~0.1 วินาที)
