# Design · SiteGate (แทร็ก A · ข้อ 7)

tag: `hw-40a-jfk4by` · อ้างอิง [REQUIREMENTS.md](REQUIREMENTS.md)

## 1. ภาพรวมและการตัดสินใจ

| เรื่อง | การตัดสินใจ | เหตุผล |
|---|---|---|
| เว็บ | Next.js (App Router) พอร์ต 3430 | สเปกโจทย์ |
| ฐานข้อมูล | PostgreSQL ตารางเดียวเป็น Outbox | หยิบงานด้วย `FOR UPDATE SKIP LOCKED` ไม่ต้องมีโบรกเกอร์ |
| Dispatcher | loop ใน process ของเว็บ (single instance) | ลดชิ้นส่วน · เลข `seq` เรียงได้ง่ายเมื่อมีตัวหยิบตัวเดียว |
| ใครคิดสถานะ | เว็บ (`lib/rules.js`) | ฝั่ง GPU ส่งเฉพาะผลโมเดล โค้ดกติกาชุดเดียวทั้ง mock/GPU |
| โมเดล | `yolo11s.pt` fine-tune 10 คลาส · FastAPI + micro-batching | แทร็ก A |
| โหลดบาลานซ์ | NGINX `least_conn` + `proxy_next_upstream error timeout non_idempotent` | สเปกโจทย์ |
| พอร์ต upstream | GPU 0: 8101–8104 · GPU 1: 8201–8204 · mock: 2 container | ตารางแทร็ก A |

## 2. สถาปัตยกรรม (Architecture)

```mermaid
flowchart LR
  subgraph OURS["เครื่องเรา (docker compose)"]
    B["เบราว์เซอร์"] -->|HTTP 3430| W["web (Next.js)<br>rules · auth · API"]
    W <--> DB[("db PostgreSQL<br>items = Outbox")]
    D["Dispatcher<br>(loop ใน web)"] <--> DB
    NM["nginx (mock mode)<br>least_conn"]
    M0["mock-ai-0"]
    M1["mock-ai-1"]
    NM --> M0
    NM --> M1
  end
  subgraph RENT["เครื่องเช่า 1 โหนด × 2 GPU (AI_MODE=gpu)"]
    NG["NGINX :8080<br>ตรวจ API key · least_conn · failover<br>X-Upstream · X-Request-Id"]
    G0["GPU 0 · FastAPI × 4<br>8101–8104"]
    G1["GPU 1 · FastAPI × 4<br>8201–8204"]
    NG --> G0
    NG --> G1
  end
  D -- "mock: AI_BASE_URL=http://nginx:8080" --> NM
  D -- "gpu: AI_BASE_URL=http://&lt;ip เช่า&gt;:8080<br>Bearer AI_API_KEY" --> NG
```

- เครื่องเช่าเรียกกลับเครื่องเราไม่ได้ → Dispatcher เป็นฝ่ายเรียกเสมอ
- สลับโหมดด้วย `.env` เท่านั้น (`AI_MODE` · `AI_BASE_URL` · `AI_API_KEY`)

## 3. ER Diagram

```mermaid
erDiagram
  USERS ||--o{ BATCHES : submits
  BATCHES ||--|{ ITEMS : contains
  ITEMS ||--o{ ITEM_ATTEMPTS : "tried as"
  ITEMS ||--o{ OVERRIDES : "edited by"
  USERS ||--o{ OVERRIDES : makes
  USERS {
    text username PK
    text password_hash
    text role "staff|reviewer|admin"
    text unit "U1|U2|null"
  }
  BATCHES {
    uuid id PK
    text submitted_by FK
    text unit
    bool urgent
    int size
    timestamptz created_at
  }
  ITEMS {
    uuid id PK
    uuid batch_id FK
    int item_no "ลำดับในชุด เริ่ม 1"
    text file_name
    text unit
    bool urgent
    text state "QUEUED|PROCESSING|DONE|ERROR"
    text original_status "OK|WARN|ALERT|INVALID|ERROR|null"
    text status "สถานะสุดท้ายหลังแก้ผล"
    int seq "เลขหยิบครั้งแรก null=ยังไม่หยิบ"
    int attempts "0-3"
    text upstream
    text request_id
    jsonb model_result "P NH NM NV + boxes"
    bytea image
    timestamptz created_at
    timestamptz processing_since
    timestamptz finished_at
  }
  ITEM_ATTEMPTS {
    bigint id PK
    uuid item_id FK
    int attempt_no
    int http_status
    text upstream
    text request_id
    int latency_ms
    timestamptz at
  }
  OVERRIDES {
    bigint id PK
    uuid item_id FK
    text old_status
    text new_status
    text reason
    text by_user FK
    timestamptz at
  }
  DISPATCH_STATE {
    int id PK "1 แถวเดียว"
    int urgent_streak
    int next_seq
    bool paused
  }
```

หมายเหตุ: `status` = ค่าที่ใช้นับรายงาน (หลังแก้) · `original_status` = ค่าที่เว็บคิดจากโมเดล · รูปเก็บเป็น `bytea` ใน DB เพื่อให้ Dispatcher อ่านตอนส่งได้โดยไม่พึ่งดิสก์ร่วม

## 4. Sequence Diagram

```mermaid
sequenceDiagram
  actor U as staff1
  participant W as web
  participant DB as PostgreSQL
  participant D as Dispatcher
  participant N as NGINX (least_conn)
  participant G as upstream (GPU 0/1)
  U->>W: POST /api/batches (ไฟล์ + urgent)
  W->>W: ตรวจ G1 G2 G3
  W->>DB: นับ P (ปกติ QUEUED+PROCESSING) [lock]
  alt ปกติและ P+n > 200
    W-->>U: 429 Retry-After
  else รับ
    W->>DB: INSERT items (QUEUED)
    W-->>U: 201 รับแล้ว
  end
  loop ทุกรายการ
    D->>DB: claim ตาม G4 (SKIP LOCKED) → PROCESSING, seq
    D->>N: POST /detect + Bearer key (≤ 60 s)
    N->>G: เลือก upstream least_conn
    G-->>N: JSON {boxes, answer}
    N-->>D: 200 + X-Upstream + X-Request-Id
    alt สำเร็จ
      D->>DB: บันทึกผล · rules.js → status (original_status = status)
    else ไม่ใช่ 200 / timeout
      D->>DB: attempts+1 · ถ้า < 3 → QUEUED อีกครั้ง · ครบ 3 → ERROR
    end
  end
  U->>W: GET /api/results
  W-->>U: แถวตามสิทธิ์
```

## 5. State Diagram ของรายการ

```mermaid
stateDiagram-v2
  [*] --> QUEUED: ชุดผ่าน G1–G3 G6
  QUEUED --> PROCESSING: Dispatcher หยิบ (G4) · seq
  PROCESSING --> DONE: HTTP 200 → คิด R1–R4 G7
  PROCESSING --> QUEUED: ล้มเหลว และ attempts < 3
  PROCESSING --> ERROR: ล้มเหลวครั้งที่ 3
  PROCESSING --> QUEUED: ค้างเกิน 90 s (web รีสตาร์ต)
  DONE --> DONE: reviewer แก้ผล (G8) เก็บ original_status
  ERROR --> [*]: ส่งรายการนั้นใหม่เป็นรายการใหม่
  DONE --> [*]
```

สถานะที่แสดง (`data-status`): `QUEUED` · `PROCESSING` · `OK` · `WARN` · `ALERT` · `INVALID` · `ERROR`

## 6. Outbox และ Dispatcher (G3–G6)

### 6.1 หยิบงานตาม G4 (4 : 1)
`dispatch_state.urgent_streak` เก็บจำนวนด่วนที่หยิบติดกัน ทำใน transaction เดียว:

```text
BEGIN;
  SELECT * FROM dispatch_state WHERE id=1 FOR UPDATE;          -- ตัวหยิบเดียวต่อครั้ง
  normal_waiting := EXISTS(QUEUED AND NOT urgent)
  urgent_waiting := EXISTS(QUEUED AND urgent)
  IF urgent_waiting AND (urgent_streak < 4 OR NOT normal_waiting) THEN pick = oldest urgent; urgent_streak += 1
  ELSE IF normal_waiting THEN pick = oldest normal; urgent_streak = 0
  ELSE nothing
  pick: SELECT … ORDER BY created_at, item_no FOR UPDATE SKIP LOCKED LIMIT 1
  UPDATE item SET state='PROCESSING', seq = COALESCE(seq, next_seq++), processing_since=now()
COMMIT;
```
- ในกลุ่มเดียวกันเรียงตาม `created_at` แล้ว `item_no`
- `seq` เพิ่มทีละ 1 ทั้งระบบ ตั้งครั้งแรกที่หยิบ (ลองซ้ำไม่เปลี่ยน) · `reset` คืนเป็น 0
- `dispatch_state.paused = true` → ไม่หยิบ (ใช้กับ `/api/test/dispatcher`)

### 6.2 เพดาน 429 (G6)
- ชุดปกติ: ใน transaction เดียวกับ INSERT ล็อกด้วย `pg_advisory_xact_lock(6)` แล้วนับ P = ปกติที่ `QUEUED`+`PROCESSING` ทั้งระบบ
- ถ้า P + n > 200 → ปฏิเสธทั้งชุด HTTP 429 · `Retry-After = max(60, ceil((P+n−200)/8)*60)` วินาที
- ชุดด่วน: ไม่นับ ไม่ตรวจ G6

### 6.3 ลองซ้ำ (G5)
- สำเร็จ = HTTP 200 และ JSON ตาม schema · ล้มเหลว = ไม่ใช่ 200 · เกิน 60 วินาที · JSON แปลงไม่ได้
- ทุกครั้งที่ส่ง `attempts += 1` และเพิ่มแถวใน `item_attempts` · ถ้าล้มเหลวและ attempts < 3 → กลับ `QUEUED` · ถึง 3 → `ERROR`
- ครั้งที่ลองซ้ำเข้าคิวตามลำดับเดิม ไม่ได้สิทธิ์ข้ามคิว

### 6.4 กู้คืน
ถ้ารายการ `PROCESSING` เกิน 90 วินาที (เว็บรีสตาร์ตกลางทาง) → sweeper คืนเป็น `QUEUED` โดยไม่เพิ่ม attempts

## 7. API Contract: Dispatcher → NGINX → upstream

**Request** (Dispatcher → `AI_BASE_URL`)

```http
POST /detect HTTP/1.1
Authorization: Bearer <AI_API_KEY>
Content-Type: multipart/form-data
  file=<ไบต์ภาพ JPG/PNG> ; filename=<ชื่อไฟล์เดิม>
```

**Response 200**

```json
{
  "boxes": [{"cls": "Person", "conf": 0.9134, "xyxy": [12, 40, 118, 96]},
            {"cls": "NO-Hardhat", "conf": 0.4410, "xyxy": [20, 40, 60, 70]}],
  "conf_threshold": 0.25,
  "imgsz": 640,
  "answer": {"P": 6, "NH": 1, "NM": 0, "NV": 3}
}
```

- `boxes` ทุกกรอบ `conf ≥ 0.10` · `answer` = จำนวนกรอบ `conf ≥ conf_threshold` ของ 4 คลาส (`Person`→P · `NO-Hardhat`→NH · `NO-Mask`→NM · `NO-Safety Vest`→NV) ค่า 0–999
- mock-ai ส่ง `answer` ตามชื่อไฟล์ และ `boxes` ว่าง

| กรณี | NGINX/upstream ตอบ | ผลที่ Dispatcher ทำ |
|---|---|---|
| ไม่มี/ผิด key | 401 (NGINX ตรวจ) | ล้มเหลว นับ attempt |
| upstream ล่ม | NGINX ลอง upstream อื่น (`proxy_next_upstream error timeout non_idempotent`) | ผู้เรียกไม่เห็นความผิดพลาด |
| `poison` (mock) | 500 | ล้มเหลวทุกครั้ง |
| ช้าเกิน 60 s | timeout ที่ผู้เรียก | ล้มเหลว |

**Header ที่ NGINX แนบและ Dispatcher บันทึก:** `X-Upstream` (→ `items.upstream`, ใช้ใน `data-upstream` และ `upstream-row`) · `X-Request-Id` (→ `items.request_id`, `data-request-id`)

### NGINX (สรุป config)
```nginx
log_format hw '$request_id|$msec|$upstream_addr|$upstream_response_time|$request_time|$status|$request_method|$uri|hw-40a-jfk4by';
access_log /root/hw/results/serving/nginx_access.log hw;     # mock: hw/app/logs/nginx_access.log
upstream gpu { least_conn; server 127.0.0.1:8101 max_fails=1 fail_timeout=10s; … 8104; 8201 … 8204; }
server { listen 8080; client_max_body_size 32m;
  # ตรวจ Authorization: Bearer ด้วย map ค่าจาก include ที่ไม่ commit (<AI_API_KEY>)
  location /detect { proxy_pass http://gpu; proxy_next_upstream error timeout non_idempotent; proxy_read_timeout 60s;
    add_header X-Request-Id $request_id always; add_header X-Upstream $upstream_addr always; } }
```
Mock mode ใช้ container `nginx` ชี้ `mock-ai-0:8000` และ `mock-ai-1:8000` ด้วยรูปแบบล็อกเดียวกัน

## 8. ข้อกำหนดของเว็บเพื่อการตรวจ (จากโจทย์กลาง)

### 8.1 การเปิดระบบ
```bash
cd hw/app
cp .env.example .env
docker compose up -d --build
```
- `GET http://127.0.0.1:3430/api/health` → 200 `{"status":"ok"}` ภายใน 600 วินาที
- `.env.example`: `AI_MODE=mock` · `ENABLE_TEST_API=1` · `TEST_KEY=hw-test-key` · `BUG_MODE=0` · `MOCK_DELAY_MS=200` · `STUDENT_TAG=hw-40a-jfk4by`
- service: `web` · `db` · `nginx` · `mock-ai-0` · `mock-ai-1` · ล็อก NGINX mount ที่ `hw/app/logs/nginx_access.log`
- ชุด 30 รายการได้สถานะสุดท้ายครบภายใน 60 วินาที (ต้องหยิบขนาน ≥ 4 รายการ: 30 × 0.2 s ÷ 4 ≈ 1.5 s)

### 8.2 บัญชีทดสอบ (รหัสผ่านทุกบัญชี `Hw-test-pass` เฉพาะโหมด mock)
`staff1` (U1) · `staff2` (U2) · `reviewer1` (ทุกหน่วย) · `admin1` (—)

### 8.3 API ทดสอบ (`ENABLE_TEST_API=1` + header `X-Test-Key: hw-test-key`)
| API | ผล |
|---|---|
| `POST /api/test/reset` | ล้างรายการ ผล รายงาน · คงผู้ใช้ · Dispatcher ทำงาน · `seq` = 0 |
| `POST /api/test/dispatcher` `{"paused": true|false}` | หยุด/เปิด Dispatcher |

### 8.4 หน้าและ `data-testid`
| หน้า | เส้นทาง | `data-testid` |
|---|---|---|
| เข้าสู่ระบบ | `/login` | `login-username` `login-password` `login-submit` `login-error` |
| ส่งงาน | `/submit` | `submit-files` (file, multiple) · `submit-urgent` · `submit-send` · `submit-error` |
| ผล | `/results` | `result-row` · ปุ่ม `override-open` (เฉพาะ reviewer) |
| แก้ผล | dialog | `override-status` `override-reason` `override-submit` `override-error` |
| รายงาน | `/report` | `report-date` · `report-row` (1 แถวต่อหน่วย) · `report-export-csv` |
| สถานะระบบ | `/telemetry` | `telemetry-pending` · `upstream-row` |
| ทุกหน้า | — | `build-stamp` |

| องค์ประกอบ | แอตทริบิวต์ |
|---|---|
| `result-row` | `data-item` · `data-unit` · `data-urgent` · `data-status` · `data-original-status` · `data-seq` · `data-attempts` · `data-upstream` · `data-request-id` |
| `report-row` | `data-unit` · `data-ok-rate` (`90.0`/`NA`) · `data-alert` (`red`/`none`) · `data-total` · `data-n-ok` · `data-n-warn` · `data-n-alert` · `data-n-invalid` · `data-n-error` |
| `upstream-row` | `data-upstream` · `data-state` (`up`/`down`) · `data-count` |

- `/results` หน้าเดียว ไม่แบ่งหน้า (≥ 300 แถว) รายการใหม่บนสุด
- `/report` เปิดเป็นวันนี้ Asia/Bangkok · `total` = OK+WARN+ALERT+INVALID+ERROR
- ปฏิเสธ → ข้อความใน `submit-error`/`override-error` และไม่บันทึกอะไร · G6 → HTTP 429 + `Retry-After`
- ไม่มีสิทธิ์ → กลับ `/login` หรือ 403
- `upstream-row.data-state = down` เมื่อคำขอล่าสุดไป upstream นั้นล้มเหลว หรือไม่มีคำตอบจากมันใน 30 วินาทีขณะที่ตัวอื่นมี
- `build-stamp`: `STUDENT_TAG` · `AI_MODE` · commit สั้น · เวลา UTC เซิร์ฟเวอร์ (gpu: เพิ่ม instance id)

## 9. ฝั่ง GPU (AI_MODE=gpu)

- เทรน: `yolo11s.pt` 10 คลาสตาม `data.yaml` · ≥ 10 epoch · ≤ 60 นาที · บันทึก checkpoint จบ epoch 3 เป็น `baseline.pt` · เลือก `best.pt` และ `conf_threshold` จาก validation 114 ภาพเท่านั้น
- Serving: FastAPI + micro-batching (`MAX_BATCH=32`, รอ 5 ms) · 4 process ต่อ GPU (`CUDA_VISIBLE_DEVICES=0` พอร์ต 8101–8104 · `=1` พอร์ต 8201–8204)
- วัด 3 แบบ: `c1` (1 process GPU 0, `MAX_BATCH=1`) · `c2` (1 process GPU 0 + micro-batching) · `c3` (ทั้ง 2 GPU หลัง NGINX)
- ทุกคำขอวัดผลและ loadgen ยิงที่ `http://127.0.0.1:8080` ผ่าน NGINX เท่านั้น

## 10. ความเสี่ยงของการออกแบบ

| ความเสี่ยง | การลด |
|---|---|
| Dispatcher ตัวเดียวเป็นคอขวดตอนชุด 30 | หยิบแล้วส่งขนาน (worker pool 4–8 ตัว) โดยล็อกการเลือกด้วย `dispatch_state` ขั้นเดียว |
| ลำดับ `data-seq` ผิดเมื่อ worker ขนาน | เลือกและกำหนด `seq` ใน transaction เดียวที่ serialize ด้วย `FOR UPDATE` |
| race ของ G6 ตอนส่งพร้อมกัน | advisory lock ใน transaction ที่นับและ INSERT |
| รูป 5 MB ใน `bytea` ทำ DB บวม | ล้างเมื่อ reset · จำกัดที่ G1×G2 (สูงสุด 150 MB ต่อชุด 30) ไม่กระทบเกณฑ์ |

## 11. Implementation notes (ผู้พัฒนา · ข้อที่ตีความหรือเบี่ยงจากเอกสาร)

| เรื่อง | ที่ทำ | เหตุผล |
|---|---|---|
| ตัวอย่าง `Retry-After` ใน REQUIREMENTS G6 | ใช้สูตร: P+n=208 → 60 · 209 → 120 · 210 → 120 | วงเล็บ "(P+n=209 → 60)" ใน REQUIREMENTS ขัดกับสูตร ⌈(P+n−200)÷8⌉×60 (⌈9/8⌉=2) · ยึดสูตรและ TEST-DATA D-G6-4 |
| G10 เทียบค่าไหน | เทียบ "ค่าที่ปัดแล้ว" (หน่วย 0.1%) กับ 900 | อัตราปกติตาม G9 คือค่าที่ปัดแล้ว · 89.95% จึงแสดง 90.0 และไม่แดง |
| mock `fail2` | Dispatcher ส่ง header `X-Attempt` (ครั้งที่) และ `X-Item-Id` · mock ตอบ 500 เมื่อ attempt ≤ 2 | mock มี 2 replica หลัง `least_conn` ตัวนับในหน่วยความจำของแต่ละตัวจะนับผิด · ถ้าไม่มี header จะใช้ตัวนับต่อ process ตาม `X-Item-Id` |
| `upstream-row` ที่ไม่เคยตอบ | `/telemetry` แสดงรายการ `KNOWN_UPSTREAMS` (resolve DNS เป็น IP:port ตามที่ NGINX รายงาน) รวมกับที่เคยตอบ | ให้ upstream ที่ปิดอยู่ยังมีแถว `down` · ตาราง `upstreams` ไม่ถูก reset |
| ความล้มเหลวของ upstream | นับ HTTP ไม่ใช่ 200 · timeout · และ upstream ที่ NGINX ลองแล้วข้าม (รายการก่อนตัวสุดท้ายใน `X-Upstream: a, b`) เป็นล้มเหลว · `data-count` = จำนวนแถวใน `item_attempts` ของ upstream นั้น | ตามข้อความ "คำขอล่าสุดล้มเหลว" ตรง ๆ |
| `X-Upstream` หลายค่า | `items.upstream` เก็บตัวสุดท้าย (ตัวที่ตอบจริง) | หลัง failover ภายใน NGINX header เป็น "a, b" |
| G2 ตรวจชนิดไฟล์ | นามสกุล `.jpg/.jpeg/.png` และ magic bytes ต้องตรงกัน | D-G2-5 |
| ปฏิเสธชุด | G1/G2/G3 ตอบ 400 · G6 ตอบ 429 · ไม่ล็อกอิน 401 · ผิดบทบาท 403 | — |
| หลังประมวลผลเสร็จ | ล้างไบต์ภาพ (`image`=NULL) ของรายการ DONE/ERROR | ลดขนาด DB (ส่ง ERROR ซ้ำต้องอัปโหลดใหม่ตาม FR-20) |
| `reset` | ล็อกแถว `dispatch_state` ก่อนลบ · `last_seq`=0 (รายการแรกที่หยิบได้ `seq`=1) · `paused`=false · ล้าง `upstream_events` | serialise กับตัวหยิบงาน |
| hook ทดสอบวัน (D-G9-8) | `POST /api/batches` รับ header `X-Test-Time` (ISO) ได้เมื่อ `ENABLE_TEST_API=1` และมี `X-Test-Key` | ทดสอบ 23:59:59+07 / 00:00:00+07 โดยไม่ต้องรอเวลาจริง · ไม่มีผลเมื่อไม่มี key |
| build-stamp commit | อ่านจาก `.git` ที่ mount อ่านอย่างเดียวที่ `/repo-git` (หรือ env `GIT_COMMIT`) · ถ้าไม่มี commit แสดง `nogit` | ไม่ต้องมี git ใน image |
| ปุ่ม `submit-send` สำเร็จ | แสดง `submit-success` และอยู่หน้าเดิม ไม่เปลี่ยนหน้า | ให้ส่งซ้ำหลายชุดต่อเนื่องได้ |
| รหัสผ่านบัญชีทดสอบ | seed เฉพาะ `AI_MODE=mock` (หรือเมื่อตั้ง `SEED_PASSWORD`) · เก็บแบบ scrypt | ตามข้อกำหนด "เฉพาะโหมดจำลอง" |
| `data-original-status` | ว่างขณะ `QUEUED`/`PROCESSING` | ยังไม่มีผลจากโมเดล |
