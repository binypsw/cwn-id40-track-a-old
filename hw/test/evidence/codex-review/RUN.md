# วิธีรันการตรวจไขว้ (D3) · OpenAI Codex CLI

> สร้างโดยผู้เขียนแผน (Claude Code) หลังการรัน · คำสั่งต้นฉบับ **พบแล้ว** ใน transcript ของ Claude Code (ดูหัวข้อ "คำสั่ง" ด้านล่าง) และสอดคล้องกับหัวล็อกของการรัน `run_a.txt` · ไม่มีรหัสลับ/โทเคนอยู่ในไฟล์ใดของโฟลเดอร์นี้

## ข้อมูลจากหัวล็อกจริง (`run_a.txt` บรรทัด 1–13) — ยืนยันจากไฟล์

| รายการ | ค่า |
|---|---|
| เครื่องมือ / รุ่น | `OpenAI Codex v0.179.0` · ข้อความเตือนในล็อกอ้างถึง `codex exec` (รันแบบไม่โต้ตอบ) |
| โมเดล · provider | `gpt-6.3-astra` · `openai` |
| sandbox | `read-only` |
| approval | `on-request` (ล็อกเตือนว่า `codex exec` ปฏิเสธคำขออนุมัติอัตโนมัติ) |
| reasoning effort / summaries | `none` / `none` |
| session id | `01a29d3a-4f27-7033-beca-15a9fe484e97` |
| workdir | `D:\workspace\videcode_exam\CWN_id40\_workspace\codex_review` |
| prompt | ตรงตัวตามด้านล่าง (อยู่ในล็อกและต้นไฟล์ `input_snapshot.txt`) · มีข้อความ "Do not use tools" |

## ข้อมูลที่มาจากคำสั่งงาน (task brief ของผู้ประสานงาน) — **ไม่ได้ยืนยันจากหัวล็อก**

| รายการ | ค่า |
|---|---|
| การล็อกอิน | บัญชี **ChatGPT** (ล็อกอินผ่าน Codex CLI) · ไม่ใช้ API key · ผู้เขียนเอกสารนี้ไม่ได้เปิดไฟล์ auth ของ Codex และไม่มีตัวระบุบัญชี |
| วันที่รัน | 2026-12-22 (UTC) ตามคำสั่งงาน · เวลาแก้ไขล่าสุดของไฟล์ผลลัพธ์คือ 17:09–17:10 ตามนาฬิกาเครื่อง (ไม่ระบุเขตเวลา) |
| วิธีป้อนอินพุต | ผ่าน stdin ไฟล์เดียว `in_a.txt` (72,895 ไบต์ · ขนาดตรวจจากไฟล์จริง) = prompt + 4 เอกสาร: `test/TEST-PLAN.md` (rev 1 ก่อนแก้) · `docs/REQUIREMENTS.md` · `docs/USER-STORIES.md` · `docs/TEST-DATA.md` (ชื่อไฟล์ดูจากตัวคั่น `===== FILE:` ใน `input_snapshot.txt`) · **ไม่ได้ส่ง** `DESIGN.md` และโค้ด spec |
| การใช้เครื่องมือ | "ไม่ได้ใช้เครื่องมือ" ตามคำสั่งงาน · ข้อจำกัดที่ยืนยันได้จากล็อก = sandbox อ่านอย่างเดียว + prompt ห้ามใช้เครื่องมือ |
| เอาต์พุต | `review_a.md` → สำเนาตรงตัวที่ `review_raw.md` (`cmp` เหมือนกันทุกไบต์) |

## Prompt (ตรงตัวจากต้นไฟล์ `input_snapshot.txt`)

> You are an independent QA reviewer from a different AI vendor than the author. Below are 4 documents: TEST-PLAN (under review), REQUIREMENTS, USER-STORIES, TEST-DATA. Do not use tools. Find: requirements/business rules (G1-G12, R1-R4, FR, NFR) with no or weak test coverage; missing or wrong boundary values; test cases whose expected result contradicts the requirements; ambiguous steps; flaky-prone designs. Output Markdown: table of findings (ID, severity high/medium/low, TC or requirement affected, problem, suggested fix), then a short summary. Be concrete and concise.

## คำสั่ง (พบข้อความจริงใน transcript ของ Claude Code · `ff896715-….jsonl` · tool call Bash เวลา 2026-12-22T10:09:28Z = 17:09 เวลาไทย)

```bash
cd /d/workspace/videcode_exam/CWN_id40/_workspace/codex_review && for t in a b; do (timeout 900 codex exec -s read-only --skip-git-repo-check -o review_$t.md - < in_$t.txt > run_$t.log 2>&1 &); done; sleep 100; wc -c review_a.md review_b.md; head -c 600 review_a.md
```

- รันพร้อมกัน 2 ข้อ (`a` = แทร็ก A ไฟล์ในโฟลเดอร์นี้ · `b` = แทร็ก B) · prompt อยู่ใน `in_$t.txt` ผ่าน stdin (`-`) · `-o review_$t.md` เก็บคำตอบสุดท้าย · `run_$t.log` เก็บล็อกเต็ม (ภายหลังเปลี่ยนชื่อเป็น `run_a.txt`)
- **ความพยายามครั้งแรก** (transcript tool call เวลา 2026-12-22T10:08:02Z) ส่ง prompt เป็น argument และให้ Codex อ่านไฟล์ใน repo เอง (`cd cwn-id40-track-$t && codex exec -s read-only --skip-git-repo-check -o ../_workspace/codex_review/review_$t.md "<prompt>"`) · ตามที่ผู้ประสานงานสรุปไว้ใน transcript sandbox read-only บน Windows อ่านไฟล์เองไม่ได้ จึงเปลี่ยนมาส่งเนื้อไฟล์ผ่าน stdin ในรอบข้างบน · ผลของความพยายามครั้งแรกไม่ได้ถูกเก็บเป็นหลักฐานในโฟลเดอร์นี้ และไม่ได้ใช้
- ตัวไฟล์ `in_a.txt` สร้างด้วยสคริปต์แยก (ไม่ได้เก็บคำสั่งสร้าง) · เนื้อหาตรวจได้จาก `input_snapshot.txt`

## ไฟล์ในโฟลเดอร์นี้

> ไฟล์ล็อกทั้งหมดใช้นามสกุล `.txt` (ต้นฉบับ `run_a.log` ถูกเปลี่ยนชื่อเป็น `run_a.txt` เพราะ `.gitignore` ของ repo ละเว้น `*.log` · เนื้อหาเหมือนต้นฉบับทุกไบต์ ตรวจด้วย `cmp`)

| ไฟล์ | เนื้อหา |
|---|---|
| `review_raw.md` | ผลตรวจดิบ 34 ข้อ (QA-01…QA-34) **ห้ามแก้** |
| `input_snapshot.txt` | อินพุตที่ส่งให้ Codex (= สำเนา `in_a.txt`) — ใช้ยืนยันว่าผู้ตรวจเห็นแผน rev 1 และเห็นเอกสารใดบ้าง |
| `run_a.txt` | ล็อกการรันดิบ (หัวล็อก + prompt + เอาต์พุต) |
| `hostchecks-run-1.txt` | สคริปต์โฮสต์ `all` (TC-HOST-1…7) · ล้ม 1 ข้อใน HOST-6 (ขั้นเก็บกวาด · ข้อผิดของสคริปต์) |
| `hostchecks-run-2.txt` | รันซ้ำ phase `failover-live` หลังแก้สคริปต์ · ผ่านทั้งหมด |
| `e2e-run-1.txt` … `e2e-run-4.txt` | ผลรัน `bash hw/test/e2e/run.sh` 4 รอบหลังแก้ (123/124 → 124/124 → 124/124 → 124/124 ; รอบ 4 = โค้ดสุดท้าย) |
| `e2e-summary-run-1.tsv` · `e2e-summary-run-3.tsv` · `e2e-summary-run-4.tsv` | สรุปรายตัวของรอบ 1 และรอบ 3 (สรุปของรอบ 2 ถูกเขียนทับโดยรอบ 3 · ใช้ล็อกแทน) |
| `startup-time.txt` | เวลาเริ่มระบบ (NFR-06) จาก `UP=1 run.sh` |
