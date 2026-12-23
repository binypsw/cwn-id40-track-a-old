# B2-4 · คำตอบของ AI

- ขั้น: B2
- ผู้ตอบ: Claude Code subagent general-purpose (claude-sonnet-5-5)
- พรอมต์ที่ตอบ: [B2-4-prompt.md](B2-4-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../plan/dag.png` · `../../plan/gantt-plan.png` · `../../plan/PLAN.md` · `../../plan/render_plan.py`

---

ได้ `dag.png` และ `gantt-plan.png` ครบทั้งสอง repo แล้ว ผ่านการตรวจโครงสร้างตามกติกา B1 ทั้งคู่ ผมเปิดดูภาพทั้ง 4 ไฟล์แล้ว อ่านออกและไม่มีกล่องทับกัน แต่เส้นข้ามชั้นบางเส้นยังลอดหลังกล่อง (ดูหัวข้อ "ข้อจำกัด")

**ผลตรวจ blocks.json**
- Track A: 14 บล็อก, id ไม่ซ้ำ, deps ไม่วนเป็นวง, 13 skill ที่ต่างกัน, มีบล็อก `review` (B09)
- Track B: 14 บล็อก, id ไม่ซ้ำ, deps ไม่วนเป็นวง, 6 skill ที่ต่างกัน, มีบล็อก review 2 บล็อก (B08 และ B13 ใช้ skill `mattpocock-skills:code-review`)
- ข้อสังเกต Track B: ถ้า checker ตรวจว่า skill เท่ากับคำว่า `review` พอดี Track B จะไม่ผ่าน เพราะค่าจริงเป็น `mattpocock-skills:code-review` ไม่ใช่ `review` ล้วน ผมไม่ได้แก้ blocks.json
- blocks.json ไม่มีข้อมูลเวลาและไม่มี assignee มีแค่ `size` ผมจึงสมมติ S=30 นาที, M=60 นาที, L=120 นาที ไว้ใน `render_plan.py` และเขียนสมมติฐานนี้ลง PLAN.md
- Gantt จึงเรียงเป็นแถวต่อบล็อก ไม่ได้แยก lane ต่อบัญชี

**Critical path (ตามสมมติฐานข้างบน)**
- Track A: รวม 7:00 ชม. คือ B01→B02→B04→B05→B08→B12→B14 ส่วนสาย GPU (B02→B10→B11→B13→B14) ยาว 6:00 ชม. มี slack 60 นาที
- Track B: รวม 9:30 ชม. คือ B01→B09→B10→B11→B12→B14 ส่วนสายเว็บ (B02→B03→B04→B05→B07→B08→B14) ยาว 8:30 ชม. มี slack 60 นาที

**แก้ PLAN.md**
- Track A, หัวข้อ 4: เดิมเขียนว่าสาย GPU ยาวที่สุด ซึ่งขัดกับ blocks.json และเวลาประมาณการ ผมเขียนใหม่เป็นตารางเริ่ม–จบ, slack และ critical path ที่คำนวณได้ พร้อมลิงก์ไปรูปและสคริปต์ และคง B11 ไว้เป็นบล็อกเสี่ยงที่สุดด้วยเหตุผลเดิม (ทดสอบล่วงหน้าไม่ได้ ค่าเช่า GPU นับเป็นชั่วโมง)
- Track A, What-if: เดิมมีแต่บัญชี Vast.ai, Roboflow, GitHub ผมเพิ่ม 1 แถวสำหรับกรณีโควตาบัญชี AI agent (Claude/Codex) หมด
- Track B: แก้ข้อความที่บอกว่ายังไม่มี `dag.png` และ `gantt-*.png` ให้บอกว่ามีแล้ว และยังไม่มีแค่ `gantt-actual.png` กับ `REPORT.md` นอกจากนี้ใส่เวลา 9:30 ชม. ในส่วน critical path และเพิ่มเวลาเริ่ม–จบต่อบล็อกในหัวข้อ Gantt
- Track B: DAG แบบ mermaid, บล็อกเสี่ยงที่สุด (B10 ต่อด้วย B12) และ What-if ตรงกับ blocks.json อยู่แล้ว ไม่ได้แก้

**ขนาดไฟล์ PNG** (ทั้งหมดต่ำกว่า 1 MB)
- Track A: `dag.png` 190,800 B และ `gantt-plan.png` 120,033 B
- Track B: `dag.png` 183,667 B และ `gantt-plan.png` 118,543 B
- `dag.png` กว้างประมาณ 2,300–2,600 px ตัวหนังสือไทยแสดงผลได้ (ใช้ Tahoma)

**ข้อจำกัด**
- ใน `dag.png` เส้นข้ามชั้นบางเส้นลอดหลังกล่อง เช่น B12→B14 ใน Track B ลอดหลัง B13 และ B13→B14 ใน Track A ลอดหลัง B12 ยังอ่านทิศทางออก แต่ไม่ได้เรียบร้อยสมบูรณ์
- ผมไม่ได้สร้าง `gantt-actual.png`, `REPORT.md` หรือ `agent-team/` ไม่ได้ commit หรือ push และไม่ได้แตะไฟล์นอก `hw/plan/` ของแต่ละ repo (ยกเว้นสร้าง venv ที่ `_workspace/venv_plan` ตามที่สั่ง)

**ไฟล์**
- สคริปต์ที่ใช้ซ้ำได้ (ไม่มี secret ไม่ใช้ network ใช้ matplotlib) มีสำเนาเหมือนกันทั้งสอง repo เรียกด้วย `python -I render_plan.py <plan_dir> --title "..."`
  - `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\plan\render_plan.py`
  - `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-b\hw\plan\render_plan.py`
- Venv ที่ติดตั้ง matplotlib: `D:\workspace\videcode_exam\CWN_id40\_workspace\venv_plan`
- ผลลัพธ์และ PLAN.md อยู่ใน `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\plan\` และ `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-b\hw\plan\` (`dag.png`, `gantt-plan.png`, `PLAN.md`)
