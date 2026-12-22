#!/usr/bin/env bash
# SKELETON tying the phases together on the rented node. Each phase is a function; run them one by one (recommended, so you can
# look at the result) or in a row:   bash run_all_remote.sh setup train eval serve load failover
# `teardown` only prints the checklist: copying results back / killing the recorder / deleting the instance stay manual.
# NOT yet run on a GPU machine. Rehearsed pieces (CPU): data prep, train smoke, select_conf, serve+nginx, run_eval, loadgen, failover.
set -euo pipefail
AI="$(cd "$(dirname "$0")" && pwd)"
HW_ROOT="${HW_ROOT:-/root/hw}"
RES="$HW_ROOT/results"
DATA_DIR="${DATA_DIR:-/root/data}"
HIDDEN_DIR="${HIDDEN_DIR:-/root/hidden_eval}"
RUN_DIR="${RUN_DIR:-/root/run}"
EPOCHS="${EPOCHS:-12}"
export HW_ROOT RUN_DIR
KEYFILE="${KEYFILE:-/root/.hw_ai_key}"
if [[ ! -f "$KEYFILE" ]]; then (umask 077; head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n' > "$KEYFILE"); fi
export AI_API_KEY="$(cat "$KEYFILE")"        # never echoed, never written into results/

phase() { echo "$1" > "$HW_ROOT/PHASE"; echo "=== PHASE $1 $(date -u +%FT%TZ)"; sleep 2; }   # sleep: let recorder.py log the change

p_setup() {
  phase setup
  bash "$AI/setup_remote.sh" --no-apt || true      # run `bash setup_remote.sh` once by hand first (with apt)
  [[ -d "$DATA_DIR/train" ]] || ROBOFLOW_API_KEY="${ROBOFLOW_API_KEY:?export ROBOFLOW_API_KEY}" python3 "$AI/data/download_data.py" --out "$DATA_DIR"
  python3 "$AI/data/prepare_data.py" --data-dir "$DATA_DIR" --out "$RES/train"
  mkdir -p "$RES/quality" && cp "$HIDDEN_DIR/manifest.csv" "$RES/quality/manifest.csv"
  python3 "$AI/data/check_leak.py" --split "$RES/train/split.json" --manifest "$HIDDEN_DIR/manifest.csv" --hidden-dir "$HIDDEN_DIR"
}
p_train() {   # <= 60 min wall clock: train_yolo.py stops itself at --max-minutes (default 55)
  phase train
  python3 "$AI/train/train_yolo.py" --data-dir "$DATA_DIR" --out "$RES/train" --device 0 --epochs "$EPOCHS" --max-minutes 55
  ls -l "$RES/train/weights"                       # best.pt AND baseline.pt must both be here before `teardown`
  test -s "$RES/train/weights/baseline.pt" -a -s "$RES/train/weights/best.pt"
}
serve_with() { MODEL_PATH="$RES/train/weights/$1" bash "$AI/serve/launch_2gpu.sh" "${2:-c3}"; }
p_eval() {
  phase eval
  local common=(--hidden-dir "$HIDDEN_DIR" --manifest "$HIDDEN_DIR/manifest.csv")
  local val=(--source val --split "$RES/train/split.json" --val-dir "$DATA_DIR/valid/images" --data-yaml "$DATA_DIR/data.yaml")
  serve_with baseline.pt c3
  python3 "$AI/eval/run_eval.py" --model baseline "${common[@]}" --out "$RES/quality/baseline_predictions.jsonl"
  python3 "$AI/eval/run_eval.py" --model baseline "${val[@]}" --out "$RES/train/val_predictions_baseline.jsonl"
  serve_with best.pt c3
  python3 "$AI/eval/run_eval.py" --model trained "${common[@]}" --out "$RES/quality/predictions.jsonl"
  python3 "$AI/eval/run_eval.py" --model trained "${val[@]}" --out "$RES/train/val_predictions.jsonl"
  python3 "$AI/eval/check_results.py" --access-log "$RES/serving/nginx_access.log" --manifest "$RES/quality/manifest.csv" \
      --predictions "$RES/quality/baseline_predictions.jsonl" "$RES/quality/predictions.jsonl"
}
p_serve() { phase serve; serve_with best.pt c3; echo "now: connect the web (AI_MODE=gpu) through the SSH tunnel and do the C1 scene (10 items)"; }
p_load() {
  phase load
  local lg=(--hidden-dir "$HIDDEN_DIR" --manifest "$HIDDEN_DIR/manifest.csv" --out "$RES/serving")
  serve_with best.pt c1; python3 "$AI/loadgen/run_loadgen.py" --config c1 "${lg[@]}"
  serve_with best.pt c2; python3 "$AI/loadgen/run_loadgen.py" --config c2 "${lg[@]}"
  serve_with best.pt c3; python3 "$AI/loadgen/run_loadgen.py" --config c3 "${lg[@]}"
}
p_failover() {
  phase failover
  serve_with best.pt c3
  python3 "$AI/loadgen/run_loadgen.py" --config failover --hidden-dir "$HIDDEN_DIR" --manifest "$HIDDEN_DIR/manifest.csv" \
      --out "$RES/serving" --restart-cmd "bash $AI/serve/launch_2gpu.sh gpu1"
  python3 "$AI/loadgen/check_summary.py" --serving-dir "$RES/serving"
  python3 "$AI/eval/check_results.py" --access-log "$RES/serving/nginx_access.log" --manifest "$RES/quality/manifest.csv" \
      --predictions "$RES/quality/baseline_predictions.jsonl" "$RES/quality/predictions.jsonl" --loadgen "$RES/serving/loadgen_raw.jsonl"
}
p_teardown() {
  phase teardown
  cat <<'TXT'
Manual from here (see RUNBOOK.md section 10): make mp4 timelapse -> save vastai show instance --raw -> copy ~/hw/results to the laptop
-> kill <recorder pid> and wait for "exit on signal ... final_push=ok" -> delete the instance -> stop paying.
TXT
}

for ph in "$@"; do "p_$ph"; done
[[ $# -gt 0 ]] || echo "usage: $0 setup|train|eval|serve|load|failover|teardown ..."
