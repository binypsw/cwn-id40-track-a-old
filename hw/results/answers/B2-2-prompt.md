# B2-2 · พรอมต์

> ไฟล์นี้เป็นสำเนาของ `B1-2` (พรอมต์/คำตอบชุดเดียวกัน ใช้กับหลายขั้น: B1, B2)

- ขั้น (รหัสเกณฑ์): B1, B2
- เวลา (UTC): 2026-12-22T07:33:27.266Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5)
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Agent tool_use ln 640 (session 787b703f) · agent a34f78c7
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

---

~~~~~~~~text
You are building the web app and plan for CWN Final Homework **Track A, problem 7 SiteGate** in `D:\workspace\videcode_exam\CWN_id40\cwn-id40-track-a\` (git repo, do NOT commit/push, do NOT touch any other directory except reading `D:\workspace\videcode_exam\CWN_id40\_kit\`). A sibling agent is building Track B in `..\cwn-id40-track-b` at the same time: never write there.

## Read first (source of truth)
- `hw/docs/REQUIREMENTS.md`, `hw/docs/DESIGN.md` (architecture, ER, API contract, data-testid spec, Outbox/Dispatcher algorithm, NGINX), `hw/docs/TEST-DATA.md`, `hw/docs/BUGS-SECRET.md` (all already written in the repo — implement exactly these).
- `_kit/README_central.md` sections "ข้อกำหนดของเว็บเพื่อการตรวจ", "รูปแบบล็อก NGINX", "กติกากลาง", "รูปแบบของไฟล์ผล"; `_kit/07_sitegate.md`.
- Do NOT read or copy from `CWN_AI_By_Problem` (another student's work; cross-student similarity is checked). Write your own implementation.

## Deliverables (all under `hw/`)
1. `app/docker-compose.yml` with services named exactly `web`, `db`, `nginx`, `mock-ai-0`, `mock-ai-1`; web host port `${WEB_PORT:-3430}`→3430; nginx access log mounted to `hw/app/logs/nginx_access.log` using log_format `hw` with tag `hw-40a-jfk4by`; `least_conn` + `proxy_next_upstream error timeout non_idempotent`; NGINX checks `Authorization: Bearer` (key from env, not hardcoded in committed nginx conf — use envsubst template or include generated at start); adds `X-Request-Id` and `X-Upstream`. Mock key default `mock-dev-key` only in `.env.example`.
2. `app/.env.example` (AI_MODE=mock, AI_BASE_URL=http://nginx:8080, AI_API_KEY=mock-dev-key, ENABLE_TEST_API=1, TEST_KEY=hw-test-key, BUG_MODE=0, MOCK_DELAY_MS=200, STUDENT_TAG=hw-40a-jfk4by, DATABASE_URL…). `.gitignore` at repo root excluding `.env`, node_modules, .next, hidden_eval/, weights, logs (create if missing, merge if exists).
3. `app/web/` Next.js (App Router, plain JS or TS) on port 3430: pages /login /submit /results /report /telemetry; all API routes; auth with the 4 accounts (password `Hw-test-pass`, hashed), cookie session; RBAC (G12); `lib/rules.js` (pure functions: computeStatus per R1–R4+G7, explain, computeOkRate with integer math + half-up rounding, isRed); Dispatcher with worker pool honouring G3–G6 exactly as DESIGN.md section 6 (4:1 via dispatch_state, seq on first pick, G5 retries max 3, 60 s timeout, advisory-lock G6 count, Retry-After formula, 90 s sweeper); test API (`/api/test/reset`, `/api/test/dispatcher`); `/api/health`; `build-stamp` on every page; every `data-testid`/`data-*` attribute in DESIGN.md §8.4; /results single page, no pagination, newest first; BUG_MODE hooks exactly per BUGS-SECRET.md (B1 R3, B2 G3, B3 G6) gated by one flag, off by default; telemetry upstream-row state rules.
4. `app/mock-ai/` (Node or Python) implementing the API contract in DESIGN.md §7: parse `p<P>_nh<NH>_nm<NM>_nv<NV>` from the uploaded filename (default p3_nh0_nm0_nv0; trailing text allowed), `poison` → always 500, `fail2` → 500 for first 2 calls of that item then OK (key by filename+item; define a stable way), delay MOCK_DELAY_MS.
5. `app/nginx/` config/template.
6. `test/rules-explain.test.mjs` (node --test) covering every edge row in TEST-DATA.md §1 and G9/G10 rows; plus a `test/smoke.mjs` (plain Node fetch script, no Playwright) that exercises against the running stack: login 4 accounts, submit 30-image batch finishes <60 s, G1/G2/G3 rejects, G6 429+Retry-After (use paused dispatcher via test API), G4 seq check (10 normal + 5+5 urgent), fail2/poison attempts=3, override G8 9/10/11, report values, CSV header, RBAC denials, upstream-row counts both >0. Generate test images with a tiny script `_tools`-style inside `test/` (minimal valid JPEG/PNG bytes; files named per TEST-DATA).
7. `plan/blocks.json` (10–14 blocks; fields id,title,size S/M/L,depends_on,skill,output,done; ≥4 distinct skills; ≥1 `review` block; acyclic) and `plan/PLAN.md` (riskiest block + reason, a What-if "one account quota exhausted"). Be honest: mark which blocks were executed by this build (done=true) vs future (GPU, E2E, etc.). Do not fabricate `agent-team/` logs.
8. GPU-side scripts in `app/ai/` (draft only, cannot be run here): `train/train_yolo.py` (yolo11s.pt fine-tune, seed from nonce `[NONCE-A-REDACTED]`: int(sha256(NONCE)[:8],16), ≥10 epochs, save epoch-3 checkpoint as baseline.pt via callback, log `train-log.csv`/`val-log.csv` in the central README schema, tag `hw-40a-jfk4by`, ≤60 min, write train-config.json), `serve/server.py` (FastAPI /detect per DESIGN.md §7, micro-batching, Bearer check optional since NGINX does it) + `serve/launch_2gpu.sh` + `serve/nginx.conf` template (ports 8101–8104 / 8201–8204, log path per README_central), `eval/run_eval.py` (hidden_eval via http://127.0.0.1:8080 in ORDER, 4 concurrent, writes baseline_predictions.jsonl/predictions.jsonl per schema incl. request_id/x_upstream/t_send/t_recv/raw.boxes conf>=0.10), `loadgen/run_loadgen.py` (closed-loop, levels 1,2,4,8,16,32,48,64,96,128,192,256, 10 s warm-up + 60 s measure, stop after 2 consecutive SLO fails, loadgen_raw.jsonl per schema, summary.json computing nearest-rank p95), failover mode. Syntax-check with `python -m py_compile`; mark clearly in file headers that they are unrun drafts.

## Verification you MUST do (report real output)
- `cd hw/app && cp .env.example .env && WEB_PORT=3440 docker compose -p sg40a up -d --build` ; wait for `http://127.0.0.1:3440/api/health`; run `node --test hw/test/rules-explain.test.mjs` and `node hw/test/smoke.mjs` (base URL via env, default 3440 for your run); fix failures; finally `docker compose -p sg40a down -v` so port/containers are freed. Use ports 3440 only (sibling uses 3450). Do not leave containers running.
- Never put real keys in files. `.env` must not be left committed (it is gitignored).

## Rules
- Thai for docs/comments in docs; code and identifiers in English. No emojis in code.
- If a requirement in DESIGN.md is impossible/ambiguous, choose the most conservative reading, note it in `hw/docs/DESIGN.md` under a short "Implementation notes" section.
- Final report (concise): files created, what you ran and its actual results (test counts pass/fail), anything not working, deviations from docs.
~~~~~~~~
