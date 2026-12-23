# D5-2 · พรอมต์

> ไฟล์นี้เป็นสำเนาของ `D1-2` (พรอมต์/คำตอบชุดเดียวกัน ใช้กับหลายขั้น: D1, D2, D4, D5)

- ขั้น (รหัสเกณฑ์): D1, D2, D4, D5
- เวลา (UTC): 2026-12-22T08:33:50.461Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5)
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Agent tool_use ln 828 (session 787b703f) · agent aebae1d4
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

---

~~~~~~~~text
Task: Verification phase (D1, D2, D4, D5) for CWN Final Homework **Track A problem 7 SiteGate** in `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (git repo; do NOT commit/push; write only inside this repo's `hw/test/`, `hw/evidence/gif/`, plus a new `hw/app/docker-compose.e2e.yml` and `hw/test/e2e/Dockerfile`; a sibling agent works on `..\cwn-id40-track-b` — never write there). The web app (Next.js + Postgres + mock-ai + nginx) already exists and passes unit/smoke tests. Read: `hw/docs/REQUIREMENTS.md`, `hw/docs/DESIGN.md` (esp. §8 testids and §11 implementation notes), `hw/docs/TEST-DATA.md`, `hw/test/smoke.mjs` (existing API-level checks), `_kit/README_central.md` sections "ข้อกำหนดของเว็บเพื่อการตรวจ" (V1–V17) and "งานที่ต้องทำ ระยะ D", `_kit/07_sitegate.md` §9 (minimum test cases).

**IMPORTANT: do NOT open `hw/docs/BUGS-SECRET.md` and do NOT read the BUG_MODE branches in the source until you have finished the D5 bug hunt run and written `hw/test/BUG-HUNT.md` (the exercise is to find the seeded bugs blind). After that you may open it to score yourself.**

## Environment
Playwright must run in Docker (the host Playwright MCP is unavailable). Build an image from `mcr.microsoft.com/playwright:v1.49.1-jammy` (or the newest tag that pulls) + `apt-get install -y ffmpeg gifsicle`(optional) with `@playwright/test` installed. Tests reach the stack at `http://host.docker.internal:3440` (Docker Desktop on Windows). Bring the app up with `cd hw/app && cp .env.example .env && WEB_PORT=3440 docker compose -p sg40a up -d --build`; for D5 restart with `BUG_MODE=1`. Always `docker compose -p sg40a down -v` at the end and delete the copied `.env`. Use port 3440 only. Docker Desktop may need starting; a transient `tls: bad record MAC` on build is fixed by retrying.

## Deliverables
1. D1: `hw/test/CHARTERS.md` (≥4 charters: Auth/RBAC, boundaries R1–R4/G7, queue/priority/retry G1–G6, override/report/failover) and `hw/test/EXPLORATION.md` — only write notes about exploration you actually performed (run an exploratory Playwright script/session in the container, record real observations, screenshots optional under `hw/test/evidence/`). Do not invent findings.
2. D2: `hw/test/TEST-PLAN.md`: ≥30 test cases with ids `TC-…`, covering every FR and BR in REQUIREMENTS.md and containing ALL minimum cases of problem file §9 (TC-R1-1..3, TC-R2-1..4, TC-R3-1..3, TC-R4-1..6, TC-PRI-1, TC-MOCK-1) plus central-rule cases (TC-G1…G12, V1–V16 coverage). Include a mapping table FR/BR → TC, and numeric Exit Criteria (e.g. 100% Must TC pass, 0 open severity-1 defects, 30-item batch <60 s).
3. D4: Playwright specs in `hw/test/e2e/` (TypeScript or JS) — one spec/test per TC, uses data-testid, resets state via `POST /api/test/reset` (header X-Test-Key) before each, uses the dispatcher pause API for G4/G6. Video recorded per TC; a script converts each to `hw/evidence/gif/TC-<id>.gif` (ffmpeg palettegen, ≤ ~10 fps, width ≤ 800, keep each GIF reasonably small). Run all; write `hw/test/TEST-REPORT.md` with pass/fail per TC and, for any failure, classify as web defect / plan defect / script defect (fix plan and script defects; for web defects report them, and fix only if trivial and clearly wrong versus REQUIREMENTS — state exactly what you changed). Also provide `hw/test/e2e/run.sh` (or compose service `e2e`) as one command to run everything.
4. D5: restart the stack with `BUG_MODE=1`, run the same suite WITHOUT looking at BUGS-SECRET.md, write `hw/test/BUG-HUNT.md` (which TCs failed, your inferred bug per failure, evidence paths under `hw/test/evidence/bughunt/`), then open BUGS-SECRET.md and add a final section stating how many of the 3 seeded bugs you detected (truthfully).
5. Do not fabricate: PLAN-REVIEW.md (D3 requires a different vendor's CLI cross-review — leave it out and say so in the report).

## Final report (concise, honest)
files created, TC count, pass/fail numbers, GIF count and total size, bug-hunt score, defects found, anything not done. Leave no containers running.
~~~~~~~~
