# B2-4 · พรอมต์

- ขั้น (รหัสเกณฑ์): B2
- เวลา (UTC): 2026-12-22T17:06:31.780Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5)
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Agent tool_use ln 706 (session ff896715) · agent abeab450
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

---

~~~~~~~~text
Task: produce `plan/dag.png` and `plan/gantt-plan.png` for BOTH repos `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\hw\plan\` and `...\cwn-id40-track-b\hw\plan\`. Each already has `blocks.json` (10–14 blocks with deps/skills/estimates) and `PLAN.md`. Rubric B2: "วาง DAG และ Gantt · บอกบล็อกที่เสี่ยงที่สุดพร้อมเหตุผล · What-if 1 กรณี (บัญชีหนึ่งโควตาหมด)" → files PLAN.md · dag.png · gantt-plan.png. See `D:\workspace\videcode_exam\CWN_id40\_kit\README_central.md` (grep B1/B2/B3/blocks.json/dag/gantt for the exact requirements & scoring rows, including any format required for blocks.json and what the checker expects from the images).

Do: (1) read blocks.json and PLAN.md; (2) validate: block ids unique, deps acyclic, 10–14 blocks, ≥4 distinct skills, ≥1 `review` block, per README rules; compute the critical path and per-block earliest start/finish from the estimates in blocks.json; check that PLAN.md's stated DAG, critical path, riskiest block and What-if are consistent with blocks.json (fix PLAN.md text only where it contradicts blocks.json, and say what you changed); (3) render dag.png (layered left-to-right, nodes labelled with id + title + skill, critical path highlighted, ≥1280px wide, readable) and gantt-plan.png (bars per block on a time axis per account/lane if blocks.json has assignee/account, critical path marked, title and axis in hours/minutes) using Python matplotlib (use `python -I`; install matplotlib/networkx into a scratch venv under `D:\workspace\videcode_exam\CWN_id40\_workspace\venv_plan` if missing — do not install globally) or Graphviz if available; Thai text must render (use a Thai-capable font found on Windows e.g. Tahoma/Leelawadee UI/Segoe UI — verify visually by opening the PNG with the Read tool) — keep labels short or English if the font fails; (4) view both PNGs per repo and verify no overlap/clipping; (5) PNG ≤ 1 MB each.

These plans describe the PLANNED team run only; do NOT create `gantt-actual.png`, `REPORT.md` or any `agent-team/` files (the agent-team run has not happened; never fabricate it). Do not commit/push; don't touch anything outside each repo's `hw/plan/` (plus a small reusable script `hw/plan/render_plan.py` committed-safe, no secrets). Final report: validation results per repo, critical path, changes to PLAN.md, file sizes.
~~~~~~~~
