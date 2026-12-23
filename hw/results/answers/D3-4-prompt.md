# D3-4 · พรอมต์

- ขั้น (รหัสเกณฑ์): D3
- เวลา (UTC): 2026-12-22T10:09:28.302Z
- เครื่องมือ/โมเดล: OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Bash tool_use ln 288/302 (session ff896715) · _workspace/codex_review/in_a.txt
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

**บริบท**

ข้อความที่ส่งทาง stdin = พรอมต์ด้านล่าง + แนบเอกสาร 4 ฉบับ (TEST-PLAN rev.1, REQUIREMENTS, USER-STORIES, TEST-DATA) ต่อท้ายด้วยตัวคั่น `===== FILE: <path> =====` (ไฟล์เต็ม in_a.txt เก็บใน hw/test/evidence/codex-review/input_snapshot.txt) · คำสั่งจริงจาก transcript:

cd /d/workspace/videcode_exam/CWN_id40/_workspace/codex_review && for t in a b; do (timeout 900 codex exec -s read-only --skip-git-repo-check -o review_$t.md - < in_$t.txt > run_$t.log 2>&1 &); done; sleep 100; wc -c review_a.md review_b.md; head -c 600 review_a.md

---

~~~~~~~~text
You are an independent QA reviewer from a different AI vendor than the author. Below are 4 documents: TEST-PLAN (under review), REQUIREMENTS, USER-STORIES, TEST-DATA. Do not use tools. Find: requirements/business rules (G1-G12, R1-R4, FR, NFR) with no or weak test coverage; missing or wrong boundary values; test cases whose expected result contradicts the requirements; ambiguous steps; flaky-prone designs. Output Markdown: table of findings (ID, severity high/medium/low, TC or requirement affected, problem, suggested fix), then a short summary. Be concrete and concise.
~~~~~~~~
