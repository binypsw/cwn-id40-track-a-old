# D3-3 · พรอมต์

- ขั้น (รหัสเกณฑ์): D3
- เวลา (UTC): 2026-12-22T10:08:02.527Z
- เครื่องมือ/โมเดล: OpenAI Codex CLI v0.179.0 (`codex exec -s read-only`; โมเดลตามหัวล็อก gpt-6.3-astra) · สั่งรันโดย Claude Code ผ่าน Bash
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Bash tool_use ln 269 (session ff896715)
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

**บริบท**

คำสั่งจริงจาก transcript:

mkdir -p _workspace/codex_review && for t in a b; do (cd cwn-id40-track-$t && timeout 900 codex exec -s read-only --skip-git-repo-check -o ../_workspace/codex_review/review_$t.md "<PROMPT ด้านบน>" > ../_workspace/codex_review/run_$t.log 2>&1 &) ; done; sleep 60; ls -la _workspace/codex_review; tail -3 _workspace/codex_review/run_a.log

---

~~~~~~~~text
You are an independent QA reviewer from a different AI vendor than the author. Review hw/test/TEST-PLAN.md against hw/docs/REQUIREMENTS.md, hw/docs/USER-STORIES.md and hw/docs/TEST-DATA.md (read-only; do NOT open hw/docs/BUGS-SECRET.md or any source under hw/app). Find: requirements/business rules (G1-G12, R1-R4, FR, NFR) with no or weak test coverage, boundary values missing or wrong, test cases whose expected result contradicts the requirements, ambiguous steps, flaky-prone designs. Output Markdown: a table of findings with columns ID, severity (high/medium/low), TC or requirement affected, problem, suggested fix; then a short summary. Be concrete and concise.
~~~~~~~~
