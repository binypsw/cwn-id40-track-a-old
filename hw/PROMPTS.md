# PROMPTS · SiteGate · แทร็ก A ข้อ 7

เลขผู้สอบ 40 · repo `cwn-id40-track-a`

ไฟล์นี้เป็นดัชนีของ **พรอมต์ที่ใช้จริง** ทุกขั้น พร้อมที่เก็บคำตอบของ AI (`results/answers/`). ข้อความทั้งหมดดึงตรงตัวจากบันทึก session ของ Claude Code (JSONL) และไฟล์ log ของ Codex CLI — **ไม่มีการเขียนย้อนหลังหรือเรียบเรียงใหม่** (มีเพียงการปกปิดค่าลับตามหัวข้อท้ายไฟล์)

## วิธีอ่าน

- **เครื่องมือ**: `Claude Code main` = session หลักของ Claude Code (โมเดล `claude-sonnet-5-5`) ที่คุยกับผู้ใช้ · `Claude Code subagent` = subagent แบบ general-purpose (โมเดลเดียวกัน) ที่ main ส่งไปทำงานย่อย พรอมต์ของมันเขียนโดย Claude · `OpenAI Codex CLI` = ค่ายอื่น ใช้เฉพาะการตรวจไขว้ D3
- **ผู้เขียนพรอมต์**: `ผู้ใช้` = ผู้สอบพิมพ์เอง · `Claude` = Claude เขียนพรอมต์ให้ subagent/Codex
- ไฟล์: `results/answers/<รหัสขั้น>-<ลำดับ>-prompt.md` (พรอมต์เต็ม) และ `...-answer.md` (คำตอบ/รายงานฉบับสุดท้ายของ AI) · ถ้าพรอมต์เดียวใช้กับหลายขั้น จะมีไฟล์สำเนาตามรหัสของแต่ละขั้น
- รหัสที่ **ไม่ใช่รหัสในเกณฑ์** (ใช้จัดหมวดเท่านั้น): `P0` = การวางแผนก่อนเริ่ม · `PREP` = ซ้อมสคริปต์ GPU/เตรียมเช่าเครื่อง (ไม่ใช่การรันขั้น M/C จริง) · `DASH` = เครื่องมือ dashboard/timelapse สำหรับระบบหลักฐาน · `NOTE` = การสนทนาที่ไม่ได้รันงาน · `PROMPTS` = การสร้างไฟล์นี้
- เวลาเป็น UTC (ISO-8601) ตามเวลาในบันทึก session

## สถานะรายขั้นของเกณฑ์

| ขั้น | สถานะ | พรอมต์ที่เกี่ยวข้อง |
|---|---|---|
| A1 | ทำแล้ว · Claude main เขียนเอกสารเองจากคำสั่งของผู้ใช้ (ไม่มี subagent) | `A1-1` |
| A2 | ทำแล้ว · พรอมต์เดียวกับ A1 | `A2-1` |
| A3 | ทำแล้ว · พรอมต์เดียวกับ A1 | `A3-1` |
| A4 | ทำแล้ว · พรอมต์เดียวกับ A1 | `A4-1` |
| B1 | ทำแล้ว (ผ่าน subagent build) | `B1-1`, `B1-2` |
| B2 | ทำแล้ว (PLAN.md โดย build agent · dag.png/gantt-plan.png โดย agent วาดภาพ) | `B2-1`, `B2-2`, `B2-3`, `B2-4` |
| B3 | **ยังไม่ได้ทำ** — ไม่ได้รัน agent-team จริง ไม่มี `agent-team/` `REPORT.md` `gantt-actual.png` · ไม่มีพรอมต์ให้เก็บ (ห้ามแต่งย้อนหลัง) | ดูบทสนทนาเรื่องนี้ที่ `NOTE` ด้านล่าง |
| M1 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| M2 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| M3 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| M4 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| C1 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| C2 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| C3 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| C4 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| C5 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| D1 | ทำแล้ว (รอบแรกโดย subagent verification; D2/D4 มีรอบแก้หลัง Codex review) | `D1-1`, `D1-2` |
| D2 | ทำแล้ว (รอบแรกโดย subagent verification; D2/D4 มีรอบแก้หลัง Codex review) | `D2-1`, `D2-2`, `D2-3` |
| D3 | ทำแล้ว · ตรวจไขว้ด้วย OpenAI Codex CLI (รอบ 1 ล้มเหลว, รอบ 2 สำเร็จ) + Claude คัดกรอง/แก้ | `D3-1`, `D3-2`, `D3-3`, `D3-4`, `D3-5` |
| D4 | ทำแล้ว (รอบแรกโดย subagent verification; D2/D4 มีรอบแก้หลัง Codex review) | `D4-1`, `D4-2`, `D4-3` |
| D5 | ทำแล้ว รอบ 1; รอบ 2 (rev.2) สั่งรันแล้ว — ผลจริงดู `test/BUG-HUNT.md` | `D5-1`, `D5-2`, `D5-3`, `D5-4` |
| E1 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| E2 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |
| E3 | **ยังไม่ได้รัน** (รอเช่า GPU/ระยะปิดงาน) — ยังไม่มีพรอมต์ของขั้นนี้ | — |

> ขั้น M และ C ต้องทำบนเครื่อง GPU ที่เช่า และ E ต้องทำตอนปิดงาน — ยังไม่ได้เริ่ม จึงไม่มีพรอมต์/คำตอบให้เก็บ · งานที่เตรียมไว้ก่อน (ซ้อมสคริปต์บน CPU, dashboard/timelapse) อยู่ในรหัส `PREP` และ `DASH` ด้านล่าง และไม่นับเป็นการทำขั้น M/C/E

## ดัชนีพรอมต์ทั้งหมด (เรียงตามเวลา)

| ID (ตามรหัสขั้น) | เวลา (UTC) | เครื่องมือ / โมเดล | ผู้เขียน | พรอมต์ | คำตอบของ AI |
|---|---|---|---|---|---|
| `P0-1` | 2026-12-22T06:44:02.716Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ฉันต้องทำการบ้าน ดังนี้<br><br>Id : 40 <br>Name : พีระเดชน์ เยี่ยงพฤกษาวัลย์	<br><br>Track A<br>ข้อ : 7	<br>โจทย์ : SiteGate	<br>repo : cwn-id40-track-a	<br>nounce : [NONCE-A-REDACTED]<br><br>Track B<br>ข้อ : 2	<br>โจทย์ : VoiceOfCustomer	<br>repo : cwn-id40-track-b<br>nounce : [NONCE-B-REDACTED]	<br><br>ช่วยวางแผนหน่อย" · [ไฟล์](results/answers/P0-1-prompt.md) | [P0-1-answer.md](results/answers/P0-1-answer.md) |
| `A1-1`<br>`A2-1`<br>`A3-1`<br>`A4-1` | 2026-12-22T07:03:13.371Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "เริ่มระยะ A ข้อ 7 เลย" · [ไฟล์](results/answers/A1-1-prompt.md) | [A1-1-answer.md](results/answers/A1-1-answer.md) |
| `B1-1`<br>`B2-1` | 2026-12-22T07:32:51.325Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ทำทั้งคู่ขนาน" · [ไฟล์](results/answers/B1-1-prompt.md) | [B1-1-answer.md](results/answers/B1-1-answer.md) |
| `B1-2`<br>`B2-2` | 2026-12-22T07:33:27.266Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [B1-2-prompt.md](results/answers/B1-2-prompt.md) (25 บรรทัด · สรุป: สร้างเว็บ Next.js + mock-ai + NGINX + สคริปต์ GPU ร่าง + plan/blocks.json + PLAN.md ของ Track A (เอเยนต์เดียวทำทั้ง build และ B1/B2)) | [B1-2-answer.md](results/answers/B1-2-answer.md) |
| `D1-1`<br>`D2-1`<br>`D4-1`<br>`D5-1` | 2026-12-22T08:33:18.665Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ส่วนจะทำ Playwright E2E + GIF ก่อน หรือเตรียมเช่า GPU (ซ้อมสคริปต์ + ตั้งค่า Vast.ai) ก่อน?<br><br>ส่วนของ Playwright E2E + GIF ให้ไปทำใน docker ได้ไหม" · [ไฟล์](results/answers/D1-1-prompt.md) | [D1-1-answer.md](results/answers/D1-1-answer.md) |
| `D1-2`<br>`D2-2`<br>`D4-2`<br>`D5-2` | 2026-12-22T08:33:50.461Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [D1-2-prompt.md](results/answers/D1-2-prompt.md) (16 บรรทัด · สรุป: Verification รอบแรก: Charters, Exploration, Test Plan, Playwright ใน Docker + GIF, Bug-hunt แบบไม่ดู BUGS-SECRET (D3 ไม่ได้ทำในรอบนี้)) | [D1-2-answer.md](results/answers/D1-2-answer.md) |
| `PREP-1` | 2026-12-22T08:38:01.350Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ทำเลย เช็กคีย์ Vast.ai กับราคา" · [ไฟล์](results/answers/PREP-1-prompt.md) | [PREP-1-answer.md](results/answers/PREP-1-answer.md) |
| `PREP-2` | 2026-12-22T08:42:34.382Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ซ้อมสคริปต์ก่อน" · [ไฟล์](results/answers/PREP-2-prompt.md) | [PREP-2-answer.md](results/answers/PREP-2-answer.md) |
| `PREP-3` | 2026-12-22T08:43:16.004Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [PREP-3-prompt.md](results/answers/PREP-3-prompt.md) (17 บรรทัด · สรุป: ซ้อมสคริปต์ฝั่ง GPU ของ Track A บน CPU (smoke mode) — เป็นการเตรียมสำหรับ M1–M3/C1–C4 ไม่ใช่การรันขั้นเหล่านั้นจริง) | [PREP-3-answer.md](results/answers/PREP-3-answer.md) |
| `DASH-1` | 2026-12-22T09:39:25.485Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ทำสคริปต์ timelapse ต่อ และสร้าง repo GitHub เลย" · [ไฟล์](results/answers/DASH-1-prompt.md) | [DASH-1-answer.md](results/answers/DASH-1-answer.md) |
| `DASH-2` | 2026-12-22T09:40:02.874Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [DASH-2-prompt.md](results/answers/DASH-2-prompt.md) (24 บรรทัด · สรุป: สร้าง Live Dashboard + เครื่องมือ timelapse (เตรียมสำหรับ M2c/E1) — เอเยนต์ตายกลางทาง ไม่มีรายงาน) | [DASH-2-answer.md](results/answers/DASH-2-answer.md) |
| `D3-1` | 2026-12-22T10:03:56.588Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ตรวจเลย ต่อ codex ฉันได้เลย" · [ไฟล์](results/answers/D3-1-prompt.md) | [D3-1-answer.md](results/answers/D3-1-answer.md) |
| `D3-2` | 2026-12-22T10:07:48.243Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ต่อ Codex แล้ว" · [ไฟล์](results/answers/D3-2-prompt.md) | [D3-2-answer.md](results/answers/D3-2-answer.md) |
| `D3-3` | 2026-12-22T10:08:02.527Z | OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash | Claude | [D3-3-prompt.md](results/answers/D3-3-prompt.md) (1 บรรทัด · สรุป: Codex รอบที่ 1: ให้ Codex อ่านไฟล์เองใน repo (sandbox read-only) → ล้มเหลว เพราะอ่านไฟล์ไม่ได้ (บันทึกไว้เพื่อความโปร่งใส)) | [D3-3-answer.md](results/answers/D3-3-answer.md) |
| `D3-4` | 2026-12-22T10:09:28.302Z | OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash | Claude | [D3-4-prompt.md](results/answers/D3-4-prompt.md) (1 บรรทัด · สรุป: Codex รอบที่ 2 (สำเร็จ): ส่งพรอมต์ + เอกสาร 4 ฉบับทาง stdin ไม่ให้ใช้เครื่องมือ → ได้ผลตรวจ QA-01…QA-34) | [D3-4-answer.md](results/answers/D3-4-answer.md) |
| `D3-5`<br>`D2-3`<br>`D4-3` | 2026-12-22T10:11:39.977Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [D3-5-prompt.md](results/answers/D3-5-prompt.md) (9 บรรทัด · สรุป: คัดกรองข้อค้นพบของ Codex ทีละข้อ (Valid/Invalid) แก้ Test Plan/ข้อมูล/สคริปต์ แล้วรัน E2E ซ้ำ + เขียน PLAN-REVIEW.md) | [D3-5-answer.md](results/answers/D3-5-answer.md) |
| `PREP-4`<br>`DASH-3` | 2026-12-22T15:25:51.883Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "ทำเลย ส่ง agent ไปทำทั้งสองอย่าง" · [ไฟล์](results/answers/PREP-4-prompt.md) | [PREP-4-answer.md](results/answers/PREP-4-answer.md) |
| `DASH-4` | 2026-12-22T15:43:58.952Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [DASH-4-prompt.md](results/answers/DASH-4-prompt.md) (9 บรรทัด · สรุป: ทำ Live Dashboard + timelapse/evidence capture ให้จบและทดสอบ (ใช้ร่วมกันทั้ง 2 repo)) | [DASH-4-answer.md](results/answers/DASH-4-answer.md) |
| `NOTE-1` | 2026-12-22T16:57:02.014Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "แล้วที่เราค้างยังไม่ได้ทำ เช่น agent team และ อื่นๆ เราไม่ต้องทำก่อนเช่า gpu หรอ" · [ไฟล์](results/answers/NOTE-1-prompt.md) | [NOTE-1-answer.md](results/answers/NOTE-1-answer.md) |
| `B2-3`<br>`D5-3`<br>`PROMPTS-1` | 2026-12-22T17:05:54.233Z | Claude Code (claude-sonnet-5-5) main session | ผู้ใช้ | "GH_EVIDENCE_TOKEN_A และ GH_EVIDENCE_TOKEN_B เพิ่มใน .env แล้ว<br>Vast state ฉันต้องทำยังไง ยังไม่ได้ทำ<br>และ ทำเลย ส่ง agent ไปทำทั้งสามอย่าง" · [ไฟล์](results/answers/B2-3-prompt.md) | [B2-3-answer.md](results/answers/B2-3-answer.md) |
| `PROMPTS-2` | 2026-12-22T17:06:23.978Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [PROMPTS-2-prompt.md](results/answers/PROMPTS-2-prompt.md) (9 บรรทัด · สรุป: พรอมต์ที่สร้างไฟล์ PROMPTS.md และโฟลเดอร์ answers/ ชุดนี้ (เอเยนต์ตัวนี้)) | [PROMPTS-2-answer.md](results/answers/PROMPTS-2-answer.md) |
| `B2-4` | 2026-12-22T17:06:31.780Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [B2-4-prompt.md](results/answers/B2-4-prompt.md) (5 บรรทัด · สรุป: ตรวจ blocks.json, คำนวณ critical path, วาด plan/dag.png และ plan/gantt-plan.png ของทั้ง 2 repo) | [B2-4-answer.md](results/answers/B2-4-answer.md) |
| `D5-4` | 2026-12-22T17:06:43.092Z | Claude Code subagent general-purpose (claude-sonnet-5-5) | Claude | [D5-4-prompt.md](results/answers/D5-4-prompt.md) (4 บรรทัด · สรุป: D5 รอบ 2: รัน suite rev.2 กับ BUG_MODE=1 โดยไม่เปิด BUGS-SECRET.md ของทั้ง 2 track) | [D5-4-answer.md](results/answers/D5-4-answer.md) |

## จำนวนพรอมต์ต่อรหัสขั้น

| รหัส | จำนวน |
|---|---|
| A1 | 1 |
| A2 | 1 |
| A3 | 1 |
| A4 | 1 |
| B1 | 2 |
| B2 | 4 |
| D1 | 2 |
| D2 | 3 |
| D3 | 5 |
| D4 | 3 |
| D5 | 4 |
| P0 | 1 |
| PREP | 4 |
| DASH | 4 |
| NOTE | 1 |
| PROMPTS | 2 |

## รายละเอียดแต่ละพรอมต์

### P0-1 — คำสั่งแรกของการบ้าน (ข้อมูลผู้สอบ + ขอให้วางแผน) — ก่อนเริ่มขั้นในเกณฑ์

- ขั้น: P0 · เวลา (UTC): 2026-12-22T06:44:02.716Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 6
- ไฟล์พรอมต์เต็ม: `results/answers/P0-1-prompt.md` · คำตอบ: `results/answers/P0-1-answer.md`

~~~~~~~~text
ฉันต้องทำการบ้าน ดังนี้

Id : 40 
Name : พีระเดชน์ เยี่ยงพฤกษาวัลย์	

Track A
ข้อ : 7	
โจทย์ : SiteGate	
repo : cwn-id40-track-a	
nounce : [NONCE-A-REDACTED]

Track B
ข้อ : 2	
โจทย์ : VoiceOfCustomer	
repo : cwn-id40-track-b
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### A1-1 · A2-1 · A3-1 · A4-1 — ผู้ใช้สั่งเริ่มระยะ A ของข้อ 7; Claude อ่าน _kit แล้วเขียนเอกสารเอง (ไม่มี subagent)

- ขั้น: A1, A2, A3, A4 · เวลา (UTC): 2026-12-22T07:03:13.371Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 303
- ไฟล์พรอมต์เต็ม: `results/answers/A1-1-prompt.md` · คำตอบ: `results/answers/A1-1-answer.md`
- ผลงานที่ส่งมอบ: `docs/USER-STORIES.md` · `docs/REQUIREMENTS.md` · `docs/DESIGN.md` · `docs/TEST-DATA.md` · `docs/BUGS-SECRET.md`

~~~~~~~~text
เริ่มระยะ A ข้อ 7 เลย
~~~~~~~~

### B1-1 · B2-1 — ผู้ใช้ตอบ "ทำทั้งคู่ขนาน" → Claude ส่ง subagent 2 ตัว (ดูรายการถัดไป)

- ขั้น: B1, B2 · เวลา (UTC): 2026-12-22T07:32:51.325Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 621
- ไฟล์พรอมต์เต็ม: `results/answers/B1-1-prompt.md` · คำตอบ: `results/answers/B1-1-answer.md`

~~~~~~~~text
ทำทั้งคู่ขนาน
~~~~~~~~

### B1-2 · B2-2 — สร้างเว็บ Next.js + mock-ai + NGINX + สคริปต์ GPU ร่าง + plan/blocks.json + PLAN.md ของ Track A (เอเยนต์เดียวทำทั้ง build และ B1/B2)

- ขั้น: B1, B2 · เวลา (UTC): 2026-12-22T07:33:27.266Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 640 (session 787b703f) · agent a34f78c7
- ไฟล์พรอมต์เต็ม: `results/answers/B1-2-prompt.md` · คำตอบ: `results/answers/B1-2-answer.md`
- ผลงานที่ส่งมอบ: `plan/blocks.json` · `plan/PLAN.md` · `app/`

~~~~~~~~text
You are building the web app and plan for CWN Final Homework **Track A, problem 7 SiteGate** in `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (git repo, do NOT commit/push, do NOT touch any other directory except reading `D:\workspace\videcode_exam\CWN_id40\_kit\`). A sibling agent is building Track B in `..\cwn-id40-track-b` at the same time: never write there.

## Read first (source of truth)
- `hw/docs/REQUIREMENTS.md`, `hw/docs/DESIGN.md` (architecture, ER, API contract, data-testid spec, Outbox/Dispatcher algorithm, NGINX), `hw/docs/TEST-DATA.md`, `hw/docs/BUGS-SECRET.md` (all already written in the repo — implement exactly these).
- `_kit/README_central.md` sections "ข้อกำหนดของเว็บเพื่อการตรวจ", "รูปแบบล็อก NGINX", "กติกากลาง", "รูปแบบของไฟล์ผล"; `_kit/07_sitegate.md`.
- Do NOT read or copy from `CWN_AI_By_Problem` (another student's work; cross-student similarity is checked). Write your own implementation.

## Deliverables (all under `hw/`)
1. `app/docker-compose.yml` with services named exactly `web`, `db`, `nginx`, `mock-ai-0`, `mock-ai-1`; web host port `${WEB_PORT:-3430}`→3430; nginx access log mounted to `hw/app/logs/nginx_access.log` using log_format `hw` with tag `hw-40a-jfk4by`; `least_conn` + `proxy_next_upstream error timeout non_idempotent`; NGINX checks `Authorization: Bearer` (key from env, not hardcoded in committed nginx conf — use envsubst template or include generated at start); adds `X-Request-Id` and `X-Upstream`. Mock key default `mock-dev-key` only in `.env.example`.
2. `app/.env.example` (AI_MODE=mock, AI_BASE_URL=http://nginx:8080, AI_API_KEY=mock-dev-key, ENABLE_TEST_API=1, TEST_KEY=hw-test-key, BUG_MODE=0, MOCK_DELAY_MS=200, STUDENT_TAG=hw-40a-jfk4by, DATABASE_URL…). `.gitignore` at repo root excluding `.env`, node_modules, .next, hidden_eval/, weights, logs (create if missing, merge if exists).
3. `app/web/` Next.js (App Router, plain JS or TS) on port 3430: pages /login /submit /results /report /telemetry; all API routes; auth with the 4 accounts (password `Hw-test-pass`, hashed), cookie session; RBAC (G12); `lib/rules.js` (pure functions: computeStatus per R1–R4+G7, explain, computeOkRate with integer math + half-up rounding, isRed); Dispatcher with worker pool honouring G3–G6 exactly as DESIGN.md section 6 (4:1 via dispatch_state, seq on first pick, G5 retries max 3, 60 s timeout, advisory-lock G6 count, Retry-After formula, 90 s sweeper); test API (`/api/test/reset`, `/api/test/dispatcher`); `/api/health`; `b
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### D1-1 · D2-1 · D4-1 · D5-1 — ผู้ใช้ให้เลือกลำดับและถามว่า Playwright E2E ทำใน docker ได้ไหม

- ขั้น: D1, D2, D4, D5 · เวลา (UTC): 2026-12-22T08:33:18.665Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 815
- ไฟล์พรอมต์เต็ม: `results/answers/D1-1-prompt.md` · คำตอบ: `results/answers/D1-1-answer.md`

~~~~~~~~text
ส่วนจะทำ Playwright E2E + GIF ก่อน หรือเตรียมเช่า GPU (ซ้อมสคริปต์ + ตั้งค่า Vast.ai) ก่อน?

ส่วนของ Playwright E2E + GIF ให้ไปทำใน docker ได้ไหม
~~~~~~~~

### D1-2 · D2-2 · D4-2 · D5-2 — Verification รอบแรก: Charters, Exploration, Test Plan, Playwright ใน Docker + GIF, Bug-hunt แบบไม่ดู BUGS-SECRET (D3 ไม่ได้ทำในรอบนี้)

- ขั้น: D1, D2, D4, D5 · เวลา (UTC): 2026-12-22T08:33:50.461Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 828 (session 787b703f) · agent aebae1d4
- ไฟล์พรอมต์เต็ม: `results/answers/D1-2-prompt.md` · คำตอบ: `results/answers/D1-2-answer.md`
- ผลงานที่ส่งมอบ: `test/CHARTERS.md` · `test/EXPLORATION.md` · `test/TEST-PLAN.md` · `test/e2e/` · `test/TEST-REPORT.md` · `test/BUG-HUNT.md`

~~~~~~~~text
Task: Verification phase (D1, D2, D4, D5) for CWN Final Homework **Track A problem 7 SiteGate** in `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (git repo; do NOT commit/push; write only inside this repo's `hw/test/`, `hw/evidence/gif/`, plus a new `hw/app/docker-compose.e2e.yml` and `hw/test/e2e/Dockerfile`; a sibling agent works on `..\cwn-id40-track-b` — never write there). The web app (Next.js + Postgres + mock-ai + nginx) already exists and passes unit/smoke tests. Read: `hw/docs/REQUIREMENTS.md`, `hw/docs/DESIGN.md` (esp. §8 testids and §11 implementation notes), `hw/docs/TEST-DATA.md`, `hw/test/smoke.mjs` (existing API-level checks), `_kit/README_central.md` sections "ข้อกำหนดของเว็บเพื่อการตรวจ" (V1–V17) and "งานที่ต้องทำ ระยะ D", `_kit/07_sitegate.md` §9 (minimum test cases).

**IMPORTANT: do NOT open `hw/docs/BUGS-SECRET.md` and do NOT read the BUG_MODE branches in the source until you have finished the D5 bug hunt run and written `hw/test/BUG-HUNT.md` (the exercise is to find the seeded bugs blind). After that you may open it to score yourself.**

## Environment
Playwright must run in Docker (the host Playwright MCP is unavailable). Build an image from `mcr.microsoft.com/playwright:v1.49.1-jammy` (or the newest tag that pulls) + `apt-get install -y ffmpeg gifsicle`(optional) with `@playwright/test` installed. Tests reach the stack at `http://host.docker.internal:3440` (Docker Desktop on Windows). Bring the app up with `cd hw/app && cp .env.example .env && WEB_PORT=3440 docker compose -p sg40a up -d --build`; for D5 restart with `BUG_MODE=1`. Always `docker compose -p sg40a down -v` at the end and delete the copied `.env`. Use port 3440 only. Docker Desktop may need starting; a transient `tls: bad record MAC` on build is fixed by retrying.

## Deliverables
1. D1: `hw/test/CHARTERS.md` (≥4 charters: Auth/RBAC, boundaries R1–R4/G7, queue/priority/retry G1–G6, override/report/failover) and `hw/test/EXPLORATION.md` — only write notes about exploration you actually performed (run an exploratory Playwright script/session in the container, record real observations, screenshots optional under `hw/test/evidence/`). Do not invent findings.
2. D2: `hw/test/TEST-PLAN.md`: ≥30 test cases with ids `TC-…`, covering every FR and BR in REQUIREMENTS.md and containing ALL minimum cases of problem file §9 (TC-R1-1..3, TC-R2-1..4, TC-R3-1..3, TC-R4-1..6, TC-PRI-1, TC-MOCK-1) plus central-rule cases (TC-G1…G12, V1–V16 coverage). Include a mapping table FR/BR
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### PREP-1 — ผู้ใช้สั่งเช็กคีย์ Vast.ai กับราคา (เตรียมเช่า GPU — ยังไม่ได้เช่า)

- ขั้น: PREP · เวลา (UTC): 2026-12-22T08:38:01.350Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 876
- ไฟล์พรอมต์เต็ม: `results/answers/PREP-1-prompt.md` · คำตอบ: `results/answers/PREP-1-answer.md`

~~~~~~~~text
ทำเลย เช็กคีย์ Vast.ai กับราคา
~~~~~~~~

### PREP-2 — ผู้ใช้สั่ง "ซ้อมสคริปต์ก่อน" → Claude ส่ง subagent 2 ตัว

- ขั้น: PREP · เวลา (UTC): 2026-12-22T08:42:34.382Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 949
- ไฟล์พรอมต์เต็ม: `results/answers/PREP-2-prompt.md` · คำตอบ: `results/answers/PREP-2-answer.md`

~~~~~~~~text
ซ้อมสคริปต์ก่อน
~~~~~~~~

### PREP-3 — ซ้อมสคริปต์ฝั่ง GPU ของ Track A บน CPU (smoke mode) — เป็นการเตรียมสำหรับ M1–M3/C1–C4 ไม่ใช่การรันขั้นเหล่านั้นจริง

- ขั้น: PREP · เวลา (UTC): 2026-12-22T08:43:16.004Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 967 (session 787b703f) · agent a4abfa96
- ไฟล์พรอมต์เต็ม: `results/answers/PREP-3-prompt.md` · คำตอบ: `results/answers/PREP-3-answer.md`
- ผลงานที่ส่งมอบ: `app/ai/` · `app/ai/RUNBOOK.md`

~~~~~~~~text
Task: CPU dry-run ("rehearsal") of the GPU-side scripts for CWN Final Homework **Track A problem 7 SiteGate** in `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` so that when the user rents 2 GPUs (limited budget, ~$1 per task) nothing breaks. No GPU is available locally (no nvidia-smi): you must make the scripts runnable with a small CPU/`--device cpu` smoke mode (add CLI flags like `--smoke`, `--device`, `--subset`, `--max-images` where needed; the default behaviour on the rented machine must stay the real one). Do NOT commit/push. A sibling agent does the same for `..\cwn-id40-track-b`; another pair of agents is running Playwright E2E against docker stacks `sg40a` (port 3440) and `voc40b` (3450) — do NOT touch those containers/ports and do not edit `hw/test/` or `hw/app/web/`, `hw/app/mock-ai/`. Use docker project name `sg40a-gpu`, host ports ≥ 18000.

Read first: `hw/docs/DESIGN.md` (§7, §9, §11), `_kit/README_central.md` (sections: ค่าที่ได้จาก nonce, การวัดคุณภาพบนชุดวัดผลลับ, การวัด Serving, ระบบหลักฐาน ขั้น 1–7, รูปแบบล็อก NGINX, schema ของ predictions.jsonl, รูปแบบของไฟล์ผล, สิ่งที่ hw_checker ตรวจ K1–K15), `_kit/07_sitegate.md`, `_kit/recorder.py` (READ-ONLY, never modify; learn its CLI/phases/heartbeat/timelapse/push behaviour), existing drafts in `hw/app/ai/`.

Secrets: `D:\workspace\videcode_exam\CWN_id40\_private\.env` has `ROBOFLOW_API_KEY` (user's own key, allowed to use for downloading the dataset). Never print, log, or write key values anywhere in the repo; load them from env at runtime only.

## Steps
1. Dataset: download Roboflow `roboflow-universe-projects/construction-site-safety` version 28 (YOLO format) into `D:\workspace\videcode_exam\CWN_id40\_workspace\sitegate_data\` (outside the repo; confirm .gitignore covers anything that could land in the repo). Verify counts: train 2605, valid 114, and note the test split (82) exists but MUST NOT be used by any script. Read `data.yaml`, map class names → NH/NM/NV/P by NAME (NO-Hardhat, NO-Mask, NO-Safety Vest, Person) and confirm the script does this by name not index.
2. Write/finish `hw/app/ai/data/prepare_data.py`: builds `results/train/DATA-CARD.md` stats (counts, class distribution) and `split.json` (`train`,`val` lists of `{id, sha256}` per central README), copies `data.yaml` to `results/train/data.yaml`, refuses to read the test dir, and a `check_leak.py` that verifies split.json has no sha256 overlap with the hidden_eval manifest (extract `_kit/hidden_eval/hidden_eval_p07_sit
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### DASH-1 — ผู้ใช้สั่งทำสคริปต์ timelapse ต่อ และสร้าง repo GitHub (ส่วน repo ไม่ผูกกับขั้นของเกณฑ์)

- ขั้น: DASH · เวลา (UTC): 2026-12-22T09:39:25.485Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session 787b703f ln 1132
- ไฟล์พรอมต์เต็ม: `results/answers/DASH-1-prompt.md` · คำตอบ: `results/answers/DASH-1-answer.md`

~~~~~~~~text
ทำสคริปต์ timelapse ต่อ และสร้าง repo GitHub เลย
~~~~~~~~

### DASH-2 — สร้าง Live Dashboard + เครื่องมือ timelapse (เตรียมสำหรับ M2c/E1) — เอเยนต์ตายกลางทาง ไม่มีรายงาน

- ขั้น: DASH · เวลา (UTC): 2026-12-22T09:40:02.874Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 1161 (session 787b703f) · agent a8a7b493
- ไฟล์พรอมต์เต็ม: `results/answers/DASH-2-prompt.md` · คำตอบ: `results/answers/DASH-2-answer.md`
- ผลงานที่ส่งมอบ: `app/dashboard/`

~~~~~~~~text
Task: build the "Live Training Dashboard" + timelapse capture tooling required by the CWN Final Homework evidence system, for BOTH repos: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\app\dashboard\` (tag hw-40a-jfk4by, nonce [NONCE-A-REDACTED], metric: train loss/val loss/val mAP50 or f1_no_hardhat, eval over 82 images) and `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-b\hw\app\dashboard\` (tag hw-40b-0f4bd9, nonce [NONCE-B-REDACTED], metric: train loss/val loss/val macro_f1, eval over 200 items). Share one implementation (copy into both; per-track values come from a small `config.json`/env). Do NOT commit/push. Don't edit anything outside those two `dashboard` dirs and the two `hw/app/ai/RUNBOOK.md` files (only to fix/complete the timelapse/dashboard section). Other agents may still be editing `hw/app/ai/` of track B; avoid touching other files there.

Read first: `D:\workspace\videcode_exam\CWN_id40\_kit\README_central.md` sections "ระบบหลักฐาน" ขั้นที่ 1–7 (esp. ขั้นที่ 4 timelapse, ขั้นที่ 6 GPU scenes, ขั้นที่ 7 teardown, size caps table) and `_kit/recorder.py` (READ-ONLY; understand `--watch`, `--phase-file`, what it hashes, `evidence/live/timelapse/frames/` expectations, 60 s freshness rule), plus each repo's `hw/app/ai/RUNBOOK.md` and log schemas (`train-log.csv` tag,ts_utc,step,epoch,train_loss,lr,gpu_mem_mb · `val-log.csv` tag,ts_utc,epoch,step,val_loss,val_metric).

## Spec (from the task)
The dashboard is a web page 1280×720 with 4 panels on a dark background, run on OUR machine (not the rented one) and reading the rented machine through an SSH tunnel:
1. top-left: latest screenshot of Vast.ai Instances page (`https://cloud.vast.ai/instances/`) showing instance label, GPU count, uptime, $/h — captured by Playwright using the user's own storage state; INJECT CSS that blurs email, credit/balance and API key BEFORE every capture;
2. top-right: `nvidia-smi` of both GPUs (util, memory), refreshed ≤ 5 s, fetched from the rented machine over the tunnel/ssh;
3. bottom-left: chart of train loss, val loss, val metric from `train-log.csv`/`val-log.csv` (fetched from rented machine `~/hw/results/train/`);
4. bottom-right: eval progress (answered/total, errors, count per upstream for `baseline_predictions.jsonl` and `predictions.jsonl` from `~/hw/results/quality/`);
corner overlay: UTC clock with seconds, nonce, short sha of latest commit in `~/evidence`, current `phase` (`~/hw/PHASE`).
Capture script (Playwright): every **20 s** during ph
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### D3-1 — ผู้ใช้อนุญาตให้ตรวจไขว้ด้วย Codex (ล็อกอิน Codex ของผู้ใช้) — คำตอบของ Claude คือตรวจว่าเครื่องมีกี่ CLI

- ขั้น: D3 · เวลา (UTC): 2026-12-22T10:03:56.588Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session ff896715 ln 190
- ไฟล์พรอมต์เต็ม: `results/answers/D3-1-prompt.md` · คำตอบ: `results/answers/D3-1-answer.md`

~~~~~~~~text
ตรวจเลย ต่อ codex ฉันได้เลย
~~~~~~~~

### D3-2 — ผู้ใช้แจ้งว่าต่อ Codex แล้ว → Claude รัน codex exec

- ขั้น: D3 · เวลา (UTC): 2026-12-22T10:07:48.243Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session ff896715 ln 256
- ไฟล์พรอมต์เต็ม: `results/answers/D3-2-prompt.md` · คำตอบ: `results/answers/D3-2-answer.md`

~~~~~~~~text
ต่อ Codex แล้ว
~~~~~~~~

### D3-3 — Codex รอบที่ 1: ให้ Codex อ่านไฟล์เองใน repo (sandbox read-only) → ล้มเหลว เพราะอ่านไฟล์ไม่ได้ (บันทึกไว้เพื่อความโปร่งใส)

- ขั้น: D3 · เวลา (UTC): 2026-12-22T10:08:02.527Z
- เครื่องมือ/โมเดล: OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Bash tool_use ln 269 (session ff896715)
- ไฟล์พรอมต์เต็ม: `results/answers/D3-3-prompt.md` · คำตอบ: `results/answers/D3-3-answer.md`

~~~~~~~~text
You are an independent QA reviewer from a different AI vendor than the author. Review hw/test/TEST-PLAN.md against hw/docs/REQUIREMENTS.md, hw/docs/USER-STORIES.md and hw/docs/TEST-DATA.md (read-only; do NOT open hw/docs/BUGS-SECRET.md or any source under hw/app). Find: requirements/business rules (G1-G12, R1-R4, FR, NFR) with no or weak test coverage, boundary values missing or wrong, test cases whose expected result contradicts the requirements, ambiguous steps, flaky-prone designs. Output Markdown: a table of findings with columns ID, severity (high/medium/low), TC or requirement affected, problem, suggested fix; then a short summary. Be concrete and concise.
~~~~~~~~

### D3-4 — Codex รอบที่ 2 (สำเร็จ): ส่งพรอมต์ + เอกสาร 4 ฉบับทาง stdin ไม่ให้ใช้เครื่องมือ → ได้ผลตรวจ QA-01…QA-34

- ขั้น: D3 · เวลา (UTC): 2026-12-22T10:09:28.302Z
- เครื่องมือ/โมเดล: OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Bash tool_use ln 288/302 (session ff896715) · _workspace/codex_review/in_a.txt
- ไฟล์พรอมต์เต็ม: `results/answers/D3-4-prompt.md` · คำตอบ: `results/answers/D3-4-answer.md`
- ผลงานที่ส่งมอบ: `test/evidence/codex-review/review_raw.md` · `test/evidence/codex-review/RUN.md`

~~~~~~~~text
You are an independent QA reviewer from a different AI vendor than the author. Below are 4 documents: TEST-PLAN (under review), REQUIREMENTS, USER-STORIES, TEST-DATA. Do not use tools. Find: requirements/business rules (G1-G12, R1-R4, FR, NFR) with no or weak test coverage; missing or wrong boundary values; test cases whose expected result contradicts the requirements; ambiguous steps; flaky-prone designs. Output Markdown: table of findings (ID, severity high/medium/low, TC or requirement affected, problem, suggested fix), then a short summary. Be concrete and concise.
~~~~~~~~

### D3-5 · D2-3 · D4-3 — คัดกรองข้อค้นพบของ Codex ทีละข้อ (Valid/Invalid) แก้ Test Plan/ข้อมูล/สคริปต์ แล้วรัน E2E ซ้ำ + เขียน PLAN-REVIEW.md

- ขั้น: D3, D2, D4 · เวลา (UTC): 2026-12-22T10:11:39.977Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 320 (session ff896715) · agent a3a3ebed
- ไฟล์พรอมต์เต็ม: `results/answers/D3-5-prompt.md` · คำตอบ: `results/answers/D3-5-answer.md`
- ผลงานที่ส่งมอบ: `test/PLAN-REVIEW.md` · `test/TEST-PLAN.md` · `test/TEST-REPORT.md` · `test/evidence/codex-review/`

~~~~~~~~text
Context: CWN Final Homework, Track A (SiteGate), repo `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\`. Rubric D3: `hw/test/PLAN-REVIEW.md` must name the reviewer account + CLI which is a DIFFERENT vendor from the Test Plan author, and every HIGH-severity finding must have a recorded resolution. The author of `hw/test/TEST-PLAN.md` is Claude (Anthropic, model Sonnet 5.5, Claude Code). The independent reviewer was OpenAI Codex CLI v0.179.0 (`codex exec`, logged in via ChatGPT account, model reported as gpt-6.3-astra, sandbox read-only, docs passed via stdin, no tools used), run on 2026-12-22. Raw review (do not edit): `D:\workspace\videcode_exam\CWN_id40\_workspace\codex_review\review_a.md` (34 findings QA-01..QA-34, 13 high). Raw run log: `run_a.log` in the same folder; input fed: `in_a.txt`.

Your job:
1. Read review_a.md, hw/test/TEST-PLAN.md, hw/docs/REQUIREMENTS.md, USER-STORIES.md, TEST-DATA.md, and (for deciding feasibility only) the existing E2E specs under hw/test/e2e and the web's actual behavior through hw/docs/DESIGN.md. Do NOT open hw/docs/BUGS-SECRET.md.
2. Triage EVERY finding honestly: Valid / Partly valid / Invalid (explain with evidence from the docs — e.g. verify the G10 89.9/90.1 arithmetic, the NFR-05 "<60 s vs ≤60 s" point, and the 66% label point yourself; do not just accept the reviewer). Reviewer can be wrong; reject with reasoning when so.
3. Resolve: for each Valid/Partly-valid finding either (a) fix TEST-PLAN.md / TEST-DATA.md (edit the plan, add or adjust TCs, keep TC ID/mapping tables, totals and Exit Criteria consistent), and where cheap add or adjust the matching Playwright spec in hw/test/e2e/tests (follow existing conventions, one test() per TC), or (b) defer/accept with a written reason (e.g. needs GPU/manual, out of scope per spec). All 13 HIGH findings must end as Fixed, or Rejected-with-evidence, or Deferred-with-justification (no silent skips). Prefer real fixes for plan-level issues; implementing new automated TCs is optional but if you add TCs to the plan you must either implement them or mark them clearly as "planned, not automated".
4. If you change/add automated specs, re-run them with the existing one-command runner (`bash hw/test/e2e/run.sh`, docker compose project `sg40a`, port 3440; see its README/header; no other stack is running on 3440 — check `docker ps` first, and do not touch containers named voc40b*, dash40*, or *-gpu*). If you can't run it, say so explicitly and do not claim the new specs pass. 
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### PREP-4 · DASH-3 — ผู้ใช้สั่งให้ส่ง agent ไปทำต่อ 2 อย่าง (ซ้อมสคริปต์ GPU ข้อ 2 ให้จบ + dashboard/timelapse ให้จบ) หลัง session รีสตาร์ต

- ขั้น: PREP, DASH · เวลา (UTC): 2026-12-22T15:25:51.883Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session ff896715 ln 404
- ไฟล์พรอมต์เต็ม: `results/answers/PREP-4-prompt.md` · คำตอบ: `results/answers/PREP-4-answer.md`

~~~~~~~~text
ทำเลย ส่ง agent ไปทำทั้งสองอย่าง
~~~~~~~~

### DASH-4 — ทำ Live Dashboard + timelapse/evidence capture ให้จบและทดสอบ (ใช้ร่วมกันทั้ง 2 repo)

- ขั้น: DASH · เวลา (UTC): 2026-12-22T15:43:58.952Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 473 (session ff896715) · agent a8208728
- ไฟล์พรอมต์เต็ม: `results/answers/DASH-4-prompt.md` · คำตอบ: `results/answers/DASH-4-answer.md`
- ผลงานที่ส่งมอบ: `app/dashboard/`

~~~~~~~~text
Task: finish and VERIFY the "Live Training Dashboard" + timelapse/evidence capture tooling required by CWN Final Homework, for BOTH repos: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\app\dashboard\` (tag hw-40a-jfk4by, nonce [NONCE-A-REDACTED]; metric val mAP50 / f1_no_hardhat; eval over 82 images) and `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-b\hw\app\dashboard\` (tag hw-40b-0f4bd9, nonce [NONCE-B-REDACTED]; metric macro_f1; eval over 200 items). A previous agent started this and died without reporting. Track A's dashboard dir already contains an UNVERIFIED implementation (dashboard_server.mjs, capture_timelapse.mjs, capture_gpu_scenes.mjs, record_vast_backcheck.mjs, save_vast_state.mjs, mock_remote.mjs, make_timelapse_videos.sh, rehearse.sh, selftest.mjs, Dockerfile, docker-compose.yml, config.json, README.md, lib/, public/, out/); Track B has no dashboard dir yet. Also scratch in `_workspace\dash_src`. Audit what exists, then finish: share ONE implementation copied into both repos with per-track `config.json`. Do NOT commit/push. Don't touch hw/app/web, hw/app/mock-ai, hw/app/ai (except you may fix the dashboard/timelapse section of each `hw/app/ai/RUNBOOK.md`), hw/test. Docker Desktop may be stopped: start it if needed; use compose project `dash40`, host ports >= 19000. Leftover containers named `dash40-*` belong to the dead agent: you may remove them. Leave `voc40b-gpu-*` alone (another agent owns it). Stop only what you start.

Read first: `_kit/README_central.md` evidence system steps 1–7 (esp. step 4 timelapse, step 6 GPU scenes, step 7 teardown, file-size caps table) and `_kit/recorder.py` (READ-ONLY: `--watch`, `--phase-file`, what it hashes, `evidence/live/timelapse/frames/`, the 60 s freshness rule).

Spec: web page 1280×720 dark, 4 panels — (1) latest screenshot of Vast.ai Instances page via Playwright with the user's own storage state, CSS injected to blur email/credit/API key BEFORE every capture; (2) nvidia-smi of both GPUs refreshed ≤5 s from the rented machine (ssh/tunnel); (3) chart of train loss/val loss/val metric from remote `train-log.csv`/`val-log.csv`; (4) eval progress (answered/total, errors, per-upstream counts of `baseline_predictions.jsonl` and `predictions.jsonl`); corner overlay: UTC clock with seconds, nonce, short sha of latest commit in `~/evidence`, current phase from `~/hw/PHASE`. Capture script: every 20 s (default must stay 20) during phases `train` and `eval`, JPEG q70 width 1280, ≤150 KB, name
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### NOTE-1 — ผู้ใช้ถามเรื่องงานค้าง (agent team ฯลฯ) — เป็นการสนทนา ไม่ใช่การรัน agent-team (B3 ยังไม่ได้ทำ)

- ขั้น: NOTE · เวลา (UTC): 2026-12-22T16:57:02.014Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session ff896715 ln 662
- ไฟล์พรอมต์เต็ม: `results/answers/NOTE-1-prompt.md` · คำตอบ: `results/answers/NOTE-1-answer.md`

~~~~~~~~text
แล้วที่เราค้างยังไม่ได้ทำ เช่น agent team และ อื่นๆ เราไม่ต้องทำก่อนเช่า gpu หรอ
~~~~~~~~

### B2-3 · D5-3 · PROMPTS-1 — ผู้ใช้สั่งให้ส่ง agent ไปทำ 3 อย่าง: สร้าง PROMPTS.md · วาดภาพ DAG/Gantt (B2) · bug hunt รอบ 2 (D5)

- ขั้น: B2, D5, PROMPTS · เวลา (UTC): 2026-12-22T17:05:54.233Z
- เครื่องมือ/โมเดล: Claude Code (claude-sonnet-5-5) main session · ผู้เขียนพรอมต์: ผู้ใช้
- แหล่งที่มา: session ff896715 ln 684
- ไฟล์พรอมต์เต็ม: `results/answers/B2-3-prompt.md` · คำตอบ: `results/answers/B2-3-answer.md`

~~~~~~~~text
GH_EVIDENCE_TOKEN_A และ GH_EVIDENCE_TOKEN_B เพิ่มใน .env แล้ว
Vast state ฉันต้องทำยังไง ยังไม่ได้ทำ
และ ทำเลย ส่ง agent ไปทำทั้งสามอย่าง
~~~~~~~~

### PROMPTS-2 — พรอมต์ที่สร้างไฟล์ PROMPTS.md และโฟลเดอร์ answers/ ชุดนี้ (เอเยนต์ตัวนี้)

- ขั้น: PROMPTS · เวลา (UTC): 2026-12-22T17:06:23.978Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 705 (session ff896715) · agent a60c4f96
- ไฟล์พรอมต์เต็ม: `results/answers/PROMPTS-2-prompt.md` · คำตอบ: `results/answers/PROMPTS-2-answer.md`
- ผลงานที่ส่งมอบ: `PROMPTS.md` · `results/answers/`

~~~~~~~~text
Task: create `hw/PROMPTS.md` and `hw/results/answers/` for BOTH CWN homework repos: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (Track A, problem 7 SiteGate) and `...\cwn-id40-track-b\` (Track B, problem 2 VoiceOfCustomer). Rubric text: "พรอมต์ทุกขั้นที่ใช้จริงเก็บใน hw/PROMPTS.md · คำตอบของ AI แต่ละขั้นเก็บใน hw/results/answers/ · รหัสของขั้นตรงกับรหัสใน เกณฑ์คะแนน" (step codes A1–A4, B1–B3, M1–M4, C1–C5, D1–D5, E1–E3; see `D:\workspace\videcode_exam\CWN_id40\_kit\README_central.md` "งานที่ต้องทำ" and its scoring table).

HARD RULE: prompts must be the REAL prompts actually used — never invent, paraphrase into something that was not said, or backfill a fake history. Sources: Claude Code session transcripts (JSONL) in `C:\Users\PeeradechYiengprugsa\.claude\projects\D--workspace-videcode-exam-CWN-id40\` (several sessions; list the dir, they are large — parse with a Python script (`python -I`), do not cat them; the Agent tool_use inputs hold the exact prompts given to build/test/review subagents, and the human `user` turns hold the user's own requests; the subagents' final reports are in tool results / hand-back messages). Map each real prompt to the step code(s) it served (A1–A4 docs; B1–B2 plan/blocks; build of web/mock/NGINX; D1–D5 verification incl. the Codex cross-review prompt (sent via `codex exec`, text in `_workspace\codex_review\in_a.txt`/`in_b.txt` head + `hw/test/evidence/codex-review/RUN.md`); GPU-side script rehearsal; dashboard/timelapse). Be honest about which AI/tool ran each (Claude Code Sonnet 5.5 main + general-purpose subagents; OpenAI Codex CLI for the cross review) and mark steps with NO prompt yet (M1–M4, C1–C5, E1–E3 pending GPU rental; B3 agent-team run NOT done) as "not yet run" — do not fabricate.

Per repo, only include prompts relevant to that track (the prompts for the two tracks were often separate agent calls; the user's own chat messages that apply to both may appear in both). Keep exact text verbatim (long prompts may be stored verbatim in `hw/results/answers/<code>-<n>-prompt.md` and referenced from PROMPTS.md with a short summary + the first ~15 lines inline; PROMPTS.md must still stand alone as an index table: step code · date (UTC) · tool/model · who wrote it (user/Claude) · file or inline text · result file). For each step also store the AI's answer artifact: the subagent final report text (verbatim) as `hw/results/answers/<code>-<n>-answer.md` (the delivered files themselves already live elsewhere — link t
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### B2-4 — ตรวจ blocks.json, คำนวณ critical path, วาด plan/dag.png และ plan/gantt-plan.png ของทั้ง 2 repo

- ขั้น: B2 · เวลา (UTC): 2026-12-22T17:06:31.780Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 706 (session ff896715) · agent abeab450
- ไฟล์พรอมต์เต็ม: `results/answers/B2-4-prompt.md` · คำตอบ: `results/answers/B2-4-answer.md`
- ผลงานที่ส่งมอบ: `plan/dag.png` · `plan/gantt-plan.png` · `plan/PLAN.md` · `plan/render_plan.py`

~~~~~~~~text
Task: produce `plan/dag.png` and `plan/gantt-plan.png` for BOTH repos `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\plan\` and `...\cwn-id40-track-b\hw\plan\`. Each already has `blocks.json` (10–14 blocks with deps/skills/estimates) and `PLAN.md`. Rubric B2: "วาง DAG และ Gantt · บอกบล็อกที่เสี่ยงที่สุดพร้อมเหตุผล · What-if 1 กรณี (บัญชีหนึ่งโควตาหมด)" → files PLAN.md · dag.png · gantt-plan.png. See `D:\workspace\videcode_exam\CWN_id40\_kit\README_central.md` (grep B1/B2/B3/blocks.json/dag/gantt for the exact requirements & scoring rows, including any format required for blocks.json and what the checker expects from the images).

Do: (1) read blocks.json and PLAN.md; (2) validate: block ids unique, deps acyclic, 10–14 blocks, ≥4 distinct skills, ≥1 `review` block, per README rules; compute the critical path and per-block earliest start/finish from the estimates in blocks.json; check that PLAN.md's stated DAG, critical path, riskiest block and What-if are consistent with blocks.json (fix PLAN.md text only where it contradicts blocks.json, and say what you changed); (3) render dag.png (layered left-to-right, nodes labelled with id + title + skill, critical path highlighted, ≥1280px wide, readable) and gantt-plan.png (bars per block on a time axis per account/lane if blocks.json has assignee/account, critical path marked, title and axis in hours/minutes) using Python matplotlib (use `python -I`; install matplotlib/networkx into a scratch venv under `D:\workspace\videcode_exam\CWN_id40\_workspace\venv_plan` if missing — do not install globally) or Graphviz if available; Thai text must render (use a Thai-capable font found on Windows e.g. Tahoma/Leelawadee UI/Segoe UI — verify visually by opening the PNG with the Read tool) — keep labels short or English if the font fails; (4) view both PNGs per repo and verify no overlap/clipping; (5) PNG ≤ 1 MB each.

These plans describe the PLANNED team run only; do NOT create `gantt-actual.png`, `REPORT.md` or any `agent-team/` files (the agent-team run has not happened; never fabricate it). Do not commit/push; don't touch anything outside each repo's `hw/plan/` (plus a small reusable script `hw/plan/render_plan.py` committed-safe, no secrets). Final report: validation results per repo, critical path, changes to PLAN.md, file sizes.
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

### D5-4 — D5 รอบ 2: รัน suite rev.2 กับ BUG_MODE=1 โดยไม่เปิด BUGS-SECRET.md ของทั้ง 2 track

- ขั้น: D5 · เวลา (UTC): 2026-12-22T17:06:43.092Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5) · ผู้เขียนพรอมต์: Claude
- แหล่งที่มา: Agent tool_use ln 707 (session ff896715) · agent a41c45e2
- ไฟล์พรอมต์เต็ม: `results/answers/D5-4-prompt.md` · คำตอบ: `results/answers/D5-4-answer.md`
- ผลงานที่ส่งมอบ: `test/BUG-HUNT.md` · `test/evidence/bughunt/`

~~~~~~~~text
Task (rubric D5): re-run the bug hunt against the current rev.2 Playwright suites for BOTH tracks and write up honestly. Track A: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (suite 124 TCs, stack project `sg40a`, port 3440). Track B: `...\cwn-id40-track-b\` (suite 97 TCs, project `voc40b`, port 3450). Each repo's `hw/test/e2e/run.sh` runs the suite; read its header and `hw/test/BUG-HUNT.md` (old, from the earlier suite) and `hw/test/TEST-REPORT.md` for how `BUG_MODE=1` and the bughunt mode are invoked (`BUG_MODE=1 bash hw/test/e2e/run.sh` or a `bughunt` argument — read the script to confirm).

RULES (blindness is part of the grade): you MUST NOT open, grep, or read `hw/docs/BUGS-SECRET.md` in either repo, nor grep the web source (`hw/app/web`, `lib/rules*.js`) or the unit-test names for hints like "BUG_MODE" before you have written your conclusions. Do not read the old `hw/test/BUG-HUNT.md` conclusions section either, beyond how to invoke the run (skim the first lines only and stop if it names the bugs). You may read TEST-PLAN.md and test output. Procedure per track: (1) check `docker ps` first, never touch other stacks (voc40b-gpu*, dash40*, the other track's sg40a/voc40b); run ONE track at a time to avoid port/CPU contention; (2) run the full suite with BUG_MODE=1; record per TC pass/fail (keep raw results JSON + logs under `hw/test/evidence/bughunt/` replacing/adding rev2 files, keep old ones in a `rev1/` subfolder if you move them); (3) from failing TCs only, infer which business rules (R1–R4, G3–G6) are broken and at which value (e.g. "boundary at exactly X"); distinguish cascade failures (TCs failing only because setup hit another bug) from direct ones, using black-box probes via the public API/UI of the running BUG_MODE=1 stack if needed (these are legit black-box); write your inferred bug list BEFORE the reveal into the file; (4) only AFTER writing the conclusions into `hw/test/BUG-HUNT.md` (new rev.2 content: method, run commands, counts, per-bug inference with TC ids, false positives, cascade analysis, honesty notes about what this suite could not catch and the fact that the suite was authored by the same Claude family that planted the bugs and knows boundary values), open `BUGS-SECRET.md` and append the comparison (hits/misses/false positives, score x of 3) as an "after reveal" section in BUG-HUNT.md and a short note at the end of BUGS-SECRET.md. If the earlier BUG-HUNT.md says the previous hunt was not fully blind, keep that disclos
…(ตัดเพื่อย่อ — ฉบับเต็มในไฟล์)
~~~~~~~~

## บทสนทนาอื่นที่ไม่ผูกกับขั้นของเกณฑ์ (ไม่มีไฟล์ answers)

ข้อความของผู้ใช้ที่เป็นคำถามสถานะ/งานโครงสร้างพื้นฐาน เช่น ขอโครงสร้างโฟลเดอร์ตามรูป · ถามว่างบ Vast.ai $3 พอไหม · ถามตำแหน่งไฟล์ `.env` · ถามความคืบหน้า checklist · ขอให้ติดตั้ง/ล็อกอิน `gh` และสร้าง repo GitHub · สั่ง commit แรกและตั้ง origin · ถามว่ามีหลายค่าย AI ครบหรือยัง — ไม่ได้สร้างผลงานของขั้นใดในเกณฑ์ จึงไม่เก็บเป็นพรอมต์ของขั้น (บันทึกเต็มอยู่ใน transcript)

## การปกปิดข้อมูลลับ

- ค่า **nonce** ของทั้ง 2 แทร็ก (ปรากฏในพรอมต์เดิม) แทนด้วย `[NONCE-A-REDACTED]` / `[NONCE-B-REDACTED]` — ค่าจริงอยู่ใน `_private/` ซึ่งห้าม commit
- ผู้ใช้เคยวางโทเคนส่วนขยาย Playwright MCP ในแชต — **ไม่นำมาใส่ในไฟล์ใดเลย** (ข้อความนั้นเป็นข้อความตั้งค่าเครื่องมือ ไม่ได้สร้างผลงานขั้นใด) · มีข้อความสั้นอีก 1 ข้อความที่มีสตริงแปลกปลอมคล้ายรหัสผ่านที่พิมพ์พลาด จึงไม่นำมาใส่
- ไม่มีคีย์/โทเคน/รหัสผ่าน/ค่าใน `.env` อยู่ในพรอมต์หรือคำตอบที่เก็บไว้ (ตรวจด้วย grep หารูปแบบโทเคนของ GitHub/HF/API key ชื่อตัวแปรโทเคนของ Playwright MCP และสตริงยาวคล้าย base64) · การกล่าวถึงคำนำหน้าโทเคนล้วนๆ (เช่น ชื่อรูปแบบที่ใช้ค้นหา) ถูกเขียนเป็น `xxx[_]` เพื่อไม่ให้ชนตัวตรวจ
- ชื่อและรหัสพนักงานปรากฏใน README อยู่แล้ว; ไม่เก็บอีเมลหรือข้อมูลส่วนตัวอื่น

## หมายเหตุความโปร่งใส

- เอกสาร A1–A4 ของทั้ง 2 แทร็กเขียนโดย **Claude main session โดยตรง** จากคำสั่งสั้นของผู้ใช้ ไม่มี subagent — พรอมต์ของขั้นเหล่านี้จึงเป็นข้อความของผู้ใช้
- เอเยนต์ build ตัวเดียวทำทั้งเว็บ/mock/NGINX/สคริปต์ GPU ร่าง และ `blocks.json`/`PLAN.md` จึงผูกกับ B1 และ B2 (รูป DAG/Gantt ทำทีหลังด้วยเอเยนต์แยก)
- เอเยนต์ที่ตายกลางทาง (ซ้อมสคริปต์ B รอบแรก, dashboard รอบแรก) ถูกบันทึกไว้ตามจริงว่า "ไม่มีรายงาน" และงานถูกส่งให้เอเยนต์ตัวใหม่ทำต่อ
- D3: Codex รอบแรกให้ Codex อ่านไฟล์เองและล้มเหลว; รอบที่สองส่งเอกสารทาง stdin จึงสำเร็จ — ทั้งสองรอบเก็บไว้ · คำสั่งจริงของทั้งสองรอบอยู่ในไฟล์พรอมต์ (`RUN.md` ใน `test/evidence/codex-review/` ระบุว่าคำสั่งต้นฉบับไม่ได้บันทึก แต่บันทึก session มีคำสั่งจริงครบ จึงนำมาใส่ที่นี่)

