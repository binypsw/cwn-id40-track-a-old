# D4-3 · พรอมต์

> ไฟล์นี้เป็นสำเนาของ `D3-5` (พรอมต์/คำตอบชุดเดียวกัน ใช้กับหลายขั้น: D3, D2, D4)

- ขั้น (รหัสเกณฑ์): D3, D2, D4
- เวลา (UTC): 2026-12-22T10:11:39.977Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5)
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Agent tool_use ln 320 (session ff896715) · agent a3a3ebed
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

---

~~~~~~~~text
Context: CWN Final Homework, Track A (SiteGate), repo `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\`. Rubric D3: `hw/test/PLAN-REVIEW.md` must name the reviewer account + CLI which is a DIFFERENT vendor from the Test Plan author, and every HIGH-severity finding must have a recorded resolution. The author of `hw/test/TEST-PLAN.md` is Claude (Anthropic, model Sonnet 5.5, Claude Code). The independent reviewer was OpenAI Codex CLI v0.179.0 (`codex exec`, logged in via ChatGPT account, model reported as gpt-6.3-astra, sandbox read-only, docs passed via stdin, no tools used), run on 2026-12-22. Raw review (do not edit): `D:\workspace\videcode_exam\CWN_id40\_workspace\codex_review\review_a.md` (34 findings QA-01..QA-34, 13 high). Raw run log: `run_a.log` in the same folder; input fed: `in_a.txt`.

Your job:
1. Read review_a.md, hw/test/TEST-PLAN.md, hw/docs/REQUIREMENTS.md, USER-STORIES.md, TEST-DATA.md, and (for deciding feasibility only) the existing E2E specs under hw/test/e2e and the web's actual behavior through hw/docs/DESIGN.md. Do NOT open hw/docs/BUGS-SECRET.md.
2. Triage EVERY finding honestly: Valid / Partly valid / Invalid (explain with evidence from the docs — e.g. verify the G10 89.9/90.1 arithmetic, the NFR-05 "<60 s vs ≤60 s" point, and the 66% label point yourself; do not just accept the reviewer). Reviewer can be wrong; reject with reasoning when so.
3. Resolve: for each Valid/Partly-valid finding either (a) fix TEST-PLAN.md / TEST-DATA.md (edit the plan, add or adjust TCs, keep TC ID/mapping tables, totals and Exit Criteria consistent), and where cheap add or adjust the matching Playwright spec in hw/test/e2e/tests (follow existing conventions, one test() per TC), or (b) defer/accept with a written reason (e.g. needs GPU/manual, out of scope per spec). All 13 HIGH findings must end as Fixed, or Rejected-with-evidence, or Deferred-with-justification (no silent skips). Prefer real fixes for plan-level issues; implementing new automated TCs is optional but if you add TCs to the plan you must either implement them or mark them clearly as "planned, not automated".
4. If you change/add automated specs, re-run them with the existing one-command runner (`bash hw/test/e2e/run.sh`, docker compose project `sg40a`, port 3440; see its README/header; no other stack is running on 3440 — check `docker ps` first, and do not touch containers named voc40b*, dash40*, or *-gpu*). If you can't run it, say so explicitly and do not claim the new specs pass. Clean up containers you start.
5. Write `hw/test/PLAN-REVIEW.md` (Thai prose OK, English identifiers): header with plan author (Claude Code · Anthropic · Sonnet 5.5) vs reviewer (OpenAI Codex CLI 0.179.0 · ChatGPT account login · model gpt-6.3-astra · read-only, 2026-12-22 UTC), how the review was run, a table of ALL findings (ID, severity, verdict, resolution status, where changed), a detailed section for each HIGH finding, the list of invalid/rejected findings with reasons, the summary counts, and an explicit "Limitations" section: the agent-team `ledger.jsonl` does not exist for this run (no agent-team skill/multi-account container on this machine), so the cross-reference to ledger.jsonl can't be provided — do not fabricate ledger entries or timestamps. Copy the raw review verbatim to `hw/test/evidence/codex-review/review_raw.md` and the run command (without secrets) to `.../RUN.md`.
Constraints: do not commit/push anything; don't touch hw/app/web, hw/app/mock-ai, hw/app/ai, hw/app/dashboard; no secrets in files. Final report: counts by verdict, what changed (files), what you ran + real results, what's still open.
~~~~~~~~
