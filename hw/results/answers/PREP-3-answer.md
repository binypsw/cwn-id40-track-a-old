# PREP-3 · คำตอบของ AI

- ขั้น: PREP
- ผู้ตอบ: Claude Code subagent general-purpose (claude-sonnet-5-5)
- พรอมต์ที่ตอบ: [PREP-3-prompt.md](PREP-3-prompt.md)
- ข้อความด้านล่างคือคำตอบ/รายงานฉบับสุดท้ายของ AI ตรงตัว (ปกปิดเฉพาะ nonce)
- ไฟล์ที่ส่งมอบ (อยู่ที่อื่นใน repo): `../../app/ai/` · `../../app/ai/RUNBOOK.md`

---

## Report: CPU rehearsal of the GPU-side scripts, track A / SiteGate (tag hw-40a-jfk4by)

The scripts now run end to end on CPU. I did not commit or push anything. Nothing here has run on a GPU yet. The GPU-only gaps are listed below.

### What I ran, with results
- **Dataset.**
  - Downloaded Roboflow v28 in YOLO format (yolov11 export, 156 MB) with the user's key. It is in `_workspace\sitegate_data\`, outside the repo.
  - Counts match: train 2605, valid 114, test 82.
  - Class ids match the task table (NH=2, NM=3, NV=4, P=5). The code maps by class name only. The test split is never opened by any script.
  - The key does not appear anywhere in the repo or in `_workspace\dryrun_A` (grepped).
- **`data/prepare_data.py`.**
  - Produces `split.json`, `DATA-CARD.md` and a copy of `data.yaml`. Validation has 37 NO-Hardhat positive images out of 114.
  - Train and valid share 0 files.
- **`data/check_leak.py`.**
  - Extracted the hidden_eval zip into its own directory (82 images). The manifest hashes match the files.
  - Overlap with split.json is 0, and 0 with the test split (hash comparison only).
- **`train_yolo.py --smoke` on CPU.**
  - Produces every artifact in your list.
  - `baseline.pt` is saved at the end of epoch 3 and verified through `ckpt["epoch"]==2`.
  - The SEED is 2387194638.
  - `--max-minutes 0.4` stopped cleanly after 1 epoch (`stopped_early_by_guard` true; I did not grep the `[guard]` line).
  - The 8-epoch run (240 train and 30 val images, imgsz 320) reached val mAP50 0.394 and `f1_no_hardhat` 0.812 at conf 0.10 on the full 114 validation images.
  - Epochs under 10 are refused without `--smoke`.
- **`select_conf.py` and `eval/metrics.py`.**
  - `select_conf.py` searches 0.10…0.90 in steps of 0.05 on validation only and writes the best value into `train-config.json`.
  - 5 pytest tests pass, including the hand example (TP3 FP2 FN1 → recall 0.750, precision 0.600, F1 0.667) and the R1–R4 + G7 boundary table.
- **Serving rehearsal.**
  - Two `server.py` processes on CPU (ports 18101 and 18201) sat behind nginx 1.27 in Docker. That NGINX listens on host port 18080, reaches the servers through `host.docker.internal`, and is rendered by the new `render_nginx.py`.
  - `run_eval.py` sent 20 validation images through it as a stand-in for hidden_eval, 4 requests at a time, plus 24 more with truth.
  - A new `eval/check_results.py` found every request_id exactly once in the access log, with matching upstream and timestamps within 2 s. The two groups got 47% and 53%, boxes are all ≥0.10, and every answer matches a recount from `raw`.
- **Loadgen.**
  - `--levels 1,2 --warmup-s 2 --measure-s 5` ran for c1, c2 and c3.
  - Failover ran for 20 s with the stop at 8 s.
  - A new independent `check_summary.py` (nearest-rank, written separately from the loadgen code) reproduced the summary exactly: "SUMMARY MATCHES RAW".
  - K7 on `loadgen_raw` also passed.
- **`launch_2gpu.sh`** (c3, c1, c2, c3, gpu1, stop):
  - First run with a fake nginx under Git Bash and CPU.
  - Then with real nginx 1.27.5 in an alpine Linux container (`sg40a-gpu-lintest`, now removed), using a stub `server.py` on the real ports 8101–8104/8201–8204.
  - Restarts are clean and the access log stays one continuous file.
  - Spread was about 50/50 between the groups at concurrency 1, 4 and 16.

### Bugs found and fixed
1. **`proxy_next_upstream_tries 3` breaks failover.** With 8 upstreams and 4 killed, least_conn prefers idle (dead) servers. With 3 tries: 13 502s, 6 of them after the stop window, so failover fails. With 8 tries: 0 errors (also 0 in a repeat run). The template now uses 8.
2. **`launch_2gpu.sh` could not stop its own NGINX.** A bare `nginx -s stop` reads the default config and pid file. It now uses the same `-c` as the start and waits for the old master to exit. The real-nginx container test confirmed the restart cycles work.
3. **`.gitignore` was ignoring `nginx_access.log` and `nginx_error.log`** through `*.log`. I added `!hw/results/serving/*.log`.
4. **`on_fit_epoch_end` fires once more from Ultralytics' final eval.** That would have added a bogus extra row (val_loss 0) to `val-log.csv` and inflated `epochs`. Fixed with a per-epoch flag.
5. **`trainer.tloss` is a dict in the installed Ultralytics 8.4.253**, which crashed the draft's callback. Handled the dict, tensor and None cases.
6. **`optimizer=auto` silently ignored `lr0`.** The config said 0.01 while the log showed LR around 0.0007. Now `optimizer=AdamW lr0=0.000714` is explicit and recorded.
7. **Rows in `train-log.csv` were per batch, not per optimizer step.** `nbs=batch` removes the gradient accumulation. I verified the plumbing in the last smoke run (it used lr0=0.001; the default changed to 0.000714 afterwards).
8. **Smaller fixes:**
   - Rendered files must be LF only; CRLF breaks nginx.
   - `check_results.py` now computes the K8 group share per predictions file and per c3 loadgen rows, not over the whole log.
   - Failover error buckets now follow the central README: windows by `t_start` relative to t0, and requests still running at the stop count in [30,40).
   - Latency is computed from the same integer-millisecond timestamps that are written to the raw file, so `summary.json` and a recompute from raw agree exactly.

### Deliverables, all under `hw/app/ai/`
- **Training and data:** `train/train_yolo.py`, `train/select_conf.py`, `data/{download_data,prepare_data,check_leak}.py`, `sitegate_common.py`.
- **Serving:** `serve/{server.py,nginx.conf.template,render_nginx.py,stop_group.py,launch_2gpu.sh}`.
- **Rehearsal helpers:** `serve/rehearsal_cpu.py`, `serve/rehearsal_nginx.compose.yml`.
- **Eval and load:** `eval/{metrics,run_eval,check_results}.py`, `loadgen/{run_loadgen,check_summary}.py`, `tests/test_metrics.py`.
- **Remote scripts and docs:** `RUNBOOK.md` (Thai), `setup_remote.sh`, `run_all_remote.sh` (both pass `bash -n`, neither has been executed).
- **Weights location:** `train_yolo.py` writes weights to `results/train/weights/{best,baseline}.pt`, so recorder.py hashes them before teardown. Other paths, including the `launch_2gpu.sh` default, were updated to match.
- **Defaults:** the real-run port table, 127.0.0.1 upstreams and `--device 0` stay the defaults; the CPU/smoke settings are all flags.

### Not verifiable without a GPU or the real machine
- CUDA with `half=True` in `server.py`, and `CUDA_VISIBLE_DEVICES` splitting the two GPUs.
- Whether 4 processes per GPU fit in VRAM.
- Real epoch time and the 55-minute guard on a GPU.
- The AMP check, which downloads `yolo11n.pt`.
- The real p95 against the 500 ms SLO.
- `recorder.py` on the real machine (I did not run it, not even with `--no-push`).
- `setup_remote.sh` and `run_all_remote.sh` when executed.
- Wiring the web app (docker) through the SSH tunnel to the rented NGINX, and the GPU GIF scenes.
- `run_loadgen.py` was only exercised up to 8 users. At 128–256 users the single httpx client may itself cap c3 capacity.
- `run_loadgen.py` always writes `run=1`.
- `hw/app/dashboard/` does not exist and `recorder.py` does no timelapse. The RUNBOOK lists the dashboard, 20 s capture script and ffmpeg steps as TODO.
- The baseline pass of the rehearsal reused `best.pt`. I loaded the stripped `baseline.pt` once and ran one `predict` on one image (12 boxes), not through NGINX.

### Open questions
- `val_predictions.jsonl` currently holds the trained model only. The baseline goes to a separate `val_predictions_baseline.jsonl` for `COMPARE.md`. Does the instructor want both models in one file?
- Failover windows follow the central README literally, but K10 needs exact error counts. A request that times out gets `t_end=null`, and I don't know how the checker treats that.

### Disk and cleanup
- **Disk:** `_workspace` uses about 162 MB for the dataset, about 260 MB for `dryrun_A` (smoke weights and logs), 4.7 MB for the hidden extract, and a few GB for `venv_dryrun`. I did not re-measure after the last runs.
- **Containers and processes:** no `sg40a-gpu*` containers or networks remain, and nothing listens on ports 181xx/182xx/18080. I left the `sg40a`, `voc40b` and Playwright containers alone.
- **Repo contents:** `git status` shows only source files, with no `.pt`, `.env` or data files. I removed `__pycache__` from `hw/app/ai`.
- **Not removed:** `_workspace/venv_dryrun` and `_workspace/dryrun_A` stay for you to inspect.
