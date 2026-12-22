#!/usr/bin/env bash
# Runs on the rented GPU node (1 node x 2 GPU). Safe to re-run (stops old server processes first).
#   AI_API_KEY=... MODEL_PATH=/root/hw/results/train/weights/best.pt ./launch_2gpu.sh [c3|c2|c1|gpu1|stop]
#   c3 (default): 4 procs on GPU 0 (8101-8104) + 4 on GPU 1 (8201-8204), NGINX least_conn on :8080
#   c2: 1 proc on GPU 0, MAX_BATCH=32      c1: 1 proc on GPU 0, MAX_BATCH=1
#   gpu1: only (re)start the GPU 1 group (use after failover)       stop: kill servers + NGINX
# Env knobs (defaults = the real run): HW_ROOT=/root/hw RUN_DIR=/root/run PYTHON=python NGINX_BIN=nginx DEVICE=0
#   GPU0_PORTS="8101 8102 8103 8104" GPU1_PORTS="8201 8202 8203 8204" UPSTREAM_HOST=127.0.0.1 LISTEN=8080
set -euo pipefail
MODE="${1:-c3}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${HW_ROOT:-/root/hw}"
RUN_DIR="${RUN_DIR:-/root/run}"
SERVING="${SERVING_DIR:-$ROOT/results/serving}"
MODEL_PATH="${MODEL_PATH:-$ROOT/results/train/weights/best.pt}"
PYTHON="${PYTHON:-python}"
NGINX_BIN="${NGINX_BIN:-nginx}"
DEVICE="${DEVICE:-0}"
GPU0_PORTS="${GPU0_PORTS:-8101 8102 8103 8104}"
GPU1_PORTS="${GPU1_PORTS:-8201 8202 8203 8204}"
UPSTREAM_HOST="${UPSTREAM_HOST:-127.0.0.1}"
LISTEN="${LISTEN:-8080}"
export TRAIN_CONFIG="${TRAIN_CONFIG:-$ROOT/results/train/train-config.json}"   # server.py reads conf_threshold and image_size from it
export DEVICE
mkdir -p "$RUN_DIR" "$SERVING"

start_proc() { # gpu port max_batch
  CUDA_VISIBLE_DEVICES="$1" MODEL_PATH="$MODEL_PATH" MAX_BATCH="$3" BATCH_WAIT_MS="${BATCH_WAIT_MS:-5}" \
    nohup "$PYTHON" "$HERE/server.py" --port "$2" > "$RUN_DIR/server_$2.log" 2>&1 &
  echo $! > "$RUN_DIR/server_$2.pid"
}
nginx_stop() {  # must use the SAME -c as the start: a bare "nginx -s stop" reads /etc/nginx/nginx.conf and its other pid file
  local conf="$RUN_DIR/nginx.live.conf" pidf="$RUN_DIR/nginx.pid"
  if [[ -f "$conf" ]]; then "$NGINX_BIN" -c "$conf" -s stop 2>/dev/null || true; else "$NGINX_BIN" -s stop 2>/dev/null || true; fi
  for _ in $(seq 1 100); do [[ -f "$pidf" ]] && kill -0 "$(cat "$pidf" 2>/dev/null)" 2>/dev/null || break; sleep 0.1; done   # wait until the old master is gone
}
csv() { echo "$*" | tr ' ' ','; }
stop_servers() { "$PYTHON" "$HERE/stop_group.py" --ports "$(csv $GPU0_PORTS $GPU1_PORTS)" >/dev/null || true; sleep 1; }
wait_health() {
  for p in "$@"; do
    for _ in $(seq 1 240); do curl -fs "http://127.0.0.1:$p/health" 2>/dev/null | grep -q '"status":"ok"' && break; sleep 1; done
    curl -fs "http://127.0.0.1:$p/health" 2>/dev/null | grep -q '"status":"ok"' || { echo "port $p did not become healthy, see $RUN_DIR/server_$p.log" >&2; exit 1; }
  done
}

case "$MODE" in
  stop) stop_servers; nginx_stop; exit 0 ;;
  gpu1)
    for p in $GPU1_PORTS; do start_proc 1 "$p" 32; done
    wait_health $GPU1_PORTS; exit 0 ;;
esac

stop_servers
case "$MODE" in
  c1) P0="${GPU0_PORTS%% *}"; start_proc 0 "$P0" 1;  PORTS="$P0"; CONF_NAME="nginx_c1.conf" ;;
  c2) P0="${GPU0_PORTS%% *}"; start_proc 0 "$P0" 32; PORTS="$P0"; CONF_NAME="nginx_c2.conf" ;;
  c3)
    for p in $GPU0_PORTS; do start_proc 0 "$p" 32; done
    for p in $GPU1_PORTS; do start_proc 1 "$p" 32; done
    PORTS="$GPU0_PORTS $GPU1_PORTS"; CONF_NAME="nginx.conf" ;;
  *) echo "unknown mode $MODE (c3|c2|c1|gpu1|stop)" >&2; exit 2 ;;
esac
wait_health $PORTS

# key include: generated here, mode 600, never committed
KEY_INC="$RUN_DIR/nginx_key.inc"
: "${AI_API_KEY:?set AI_API_KEY}"
umask 077
printf 'map $http_authorization $hw_auth_ok { default 0; "Bearer %s" 1; }\n' "$AI_API_KEY" > "$KEY_INC"
umask 022

render() { # $1 = key include path written into the config, $2 = output file
  "$PYTHON" "$HERE/render_nginx.py" --ports "$(csv $PORTS)" --upstream-host "$UPSTREAM_HOST" --listen "$LISTEN" --run-dir "$RUN_DIR" \
    --access-log "$SERVING/nginx_access.log" --error-log "$SERVING/nginx_error.log" --key-inc "$1" --out "$2" >/dev/null
}
render "$KEY_INC" "$RUN_DIR/nginx.live.conf"
render "$KEY_INC" "$SERVING/$CONF_NAME"   # committed copy: only the PATH of the key include file, never the key

"$NGINX_BIN" -t -c "$RUN_DIR/nginx.live.conf"
nginx_stop   # the access log is opened in append mode: it stays ONE continuous file across restarts
"$NGINX_BIN" -c "$RUN_DIR/nginx.live.conf"
echo "mode=$MODE up: NGINX :$LISTEN -> $UPSTREAM_HOST ports $PORTS"
