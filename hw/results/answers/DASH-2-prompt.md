# DASH-2 · พรอมต์

- ขั้น (รหัสเกณฑ์): DASH
- เวลา (UTC): 2026-12-22T09:40:02.874Z
- เครื่องมือ/โมเดล: Claude Code subagent general-purpose (claude-sonnet-5-5)
- ผู้เขียนพรอมต์: Claude (main session เป็นผู้เขียน)
- แหล่งที่มา: Agent tool_use ln 1161 (session 787b703f) · agent a8a7b493
- การปกปิดข้อมูลลับ: ค่า nonce ถูกแทนด้วย `[NONCE-A-REDACTED]` หรือ `[NONCE-B-REDACTED]` · นอกนั้นเป็นข้อความตรงตัว

---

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
Capture script (Playwright): every **20 s** during phases `train` and `eval`, JPEG quality 70, width 1280, files `train_0001.jpg…` / `eval_0001.jpg…` (≤150 KB each — tune), then IMMEDIATELY copy each frame to the rented machine into `~/evidence/evidence/live/timelapse/frames/` via scp (recorder must see it within 60 s of the timestamp in the image); the script should detect the phase from the remote `~/hw/PHASE` and stop/start per phase, keep frame numbering continuous across restarts, and log failures without crashing. A helper builds `train.mp4`/`eval.mp4` (ffmpeg, 1 fps, 1280×720 libx264 crf 28; automatically raise crf/lower width if >10 MB) on the rented machine before teardown (provide the exact command script `make_timelapse_videos.sh`).
Also: `record_vast_backcheck.mjs` (after instance deletion, within 60 min: continuous ≤60 s video of Billing page then empty Instances page with UTC clock + nonce overlay, blur email/balance/API key, output `vast_backcheck.mp4` ≤10 MB 1280×720 H.264), `save_vast_state.mjs` (headed login helper the USER runs once to produce a Playwright storage-state JSON stored OUTSIDE the repo, e.g. `_private/vast_state.json`; you can't log in for them), and `capture_gpu_scenes.mjs` for the three GPU GIF scenes (`gpu-e2e.gif`, `gpu-load.gif`, `gpu-failover.gif`: they capture the OUR web app `/telemetry` and `/results` with build-stamp visible; look at `hw/test/e2e` of each repo for existing conventions on video→GIF conversion; GIFs 10 fps, width ≤960, ≤3 MB, ≤20 s).

## Implementation guidance
- Node (ESM) + Playwright; run via Docker image `mcr.microsoft.com/playwright:v1.49.1-jammy` for local testing (host Playwright MCP is unavailable; the user's host has Node 22, Docker). The capture script must also be runnable on the user's host (`npx playwright`) because the Vast.ai storage state/login is host-side; document both.
- A small dashboard server (`dashboard_server.mjs`) that serves the HTML and JSON endpoints, and uses `ssh` with a ControlMaster (or the tunnel) to read remote files/nvidia-smi; configuration via env: `REMOTE_HOST`, `REMOTE_PORT`, `REMOTE_USER`, `SSH_KEY`, `STATE_FILE` (never hardcode secrets; never print them).
- **Mock mode** (`--mock`): serve fake nvidia-smi / logs / vast page so the whole pipeline can be rehearsed locally. USE THIS to test: run the server + capture script in Docker for ~2 minutes (or `--interval 5` fast mode, but default MUST remain 20), verify the frames: JPEG q70, width 1280, size ≤150 KB, numbering, blur CSS actually applied on a fake Vast page (build a fake Instances page with a fake email/balance to prove the blur works), clock visible, phase overlay changes when the fake PHASE file changes, ffmpeg produces mp4 ≤10 MB ≤3 min, and check recorder's expectations (frames placed into a fake `evidence/live/timelapse/frames/` dir; confirm file naming).
- Make the first panel degrade gracefully if the storage state is missing (show "no vast state" instead of crashing) so rehearsals work.
- Write `README.md` in each dashboard dir (Thai) with exact run commands, env, order of operations relative to recorder phases, and troubleshooting. Mention risks honestly.
- Keep file sizes modest; no node_modules committed (gitignore covers); no secrets.

## Verification you MUST do and report with real numbers
Run the mock rehearsal end to end; list produced frames (count, sizes, dims), mp4 size/duration, evidence the blur works (describe/inspect pixel region difference or screenshot), and `node --check` on all scripts. Clean up all containers/processes you started (use compose project name `dash40`, host ports ≥ 19000). Final report: files created, what you ran and results, what is unverifiable without the real machine, and the exact manual steps the user must do (login to Vast.ai once, etc.).
~~~~~~~~
