# PROMPTS-2 · พรอมต์

- ขั้น (รหัสเกณฑ์): PROMPTS
- เวลา (UTC): 2026-12-22T17:06:23.978Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5)
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Agent tool_use ln 705 (session ff896715) · agent a60c4f96
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

---

~~~~~~~~text
Task: create `hw/PROMPTS.md` and `hw/results/answers/` for BOTH CWN homework repos: `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (Track A, problem 7 SiteGate) and `...\cwn-id40-track-b\` (Track B, problem 2 VoiceOfCustomer). Rubric text: "พรอมต์ทุกขั้นที่ใช้จริงเก็บใน hw/PROMPTS.md · คำตอบของ AI แต่ละขั้นเก็บใน hw/results/answers/ · รหัสของขั้นตรงกับรหัสใน เกณฑ์คะแนน" (step codes A1–A4, B1–B3, M1–M4, C1–C5, D1–D5, E1–E3; see `D:\workspace\videcode_exam\CWN_id40\_kit\README_central.md` "งานที่ต้องทำ" and its scoring table).

HARD RULE: prompts must be the REAL prompts actually used — never invent, paraphrase into something that was not said, or backfill a fake history. Sources: Claude Code session transcripts (JSONL) in `C:\Users\PeeradechYiengprugsa\.claude\projects\D--workspace-videcode-exam-CWN-id40\` (several sessions; list the dir, they are large — parse with a Python script (`python -I`), do not cat them; the Agent tool_use inputs hold the exact prompts given to build/test/review subagents, and the human `user` turns hold the user's own requests; the subagents' final reports are in tool results / hand-back messages). Map each real prompt to the step code(s) it served (A1–A4 docs; B1–B2 plan/blocks; build of web/mock/NGINX; D1–D5 verification incl. the Codex cross-review prompt (sent via `codex exec`, text in `_workspace\codex_review\in_a.txt`/`in_b.txt` head + `hw/test/evidence/codex-review/RUN.md`); GPU-side script rehearsal; dashboard/timelapse). Be honest about which AI/tool ran each (Claude Code Sonnet 5.5 main + general-purpose subagents; OpenAI Codex CLI for the cross review) and mark steps with NO prompt yet (M1–M4, C1–C5, E1–E3 pending GPU rental; B3 agent-team run NOT done) as "not yet run" — do not fabricate.

Per repo, only include prompts relevant to that track (the prompts for the two tracks were often separate agent calls; the user's own chat messages that apply to both may appear in both). Keep exact text verbatim (long prompts may be stored verbatim in `hw/results/answers/<code>-<n>-prompt.md` and referenced from PROMPTS.md with a short summary + the first ~15 lines inline; PROMPTS.md must still stand alone as an index table: step code · date (UTC) · tool/model · who wrote it (user/Claude) · file or inline text · result file). For each step also store the AI's answer artifact: the subagent final report text (verbatim) as `hw/results/answers/<code>-<n>-answer.md` (the delivered files themselves already live elsewhere — link to them).

REDACT secrets and sensitive values in anything you write: API keys/tokens (the user once pasted a Playwright MCP extension token in chat — it must not appear), ssh keys, passwords, `.env` values, GH/HF/Roboflow/Vast tokens; replace with `[REDACTED]` and note it. Employee ID/name already appear in the repos' README so they may stay, but nothing else personal (no email address of the user). Run a grep over your output for `ghp[_]`, `github_pat[_]`, `gho[_]`, `hf[_]`, `sk[-]`, `PLAYWRIGHT_MCP_[...]`, 40+ char base64-ish strings and fix any hit.

Do NOT commit or push. Don't modify other files in the repos. Final report: file lists, counts of prompts per step code, any step codes lacking real prompts, redaction summary.
~~~~~~~~
