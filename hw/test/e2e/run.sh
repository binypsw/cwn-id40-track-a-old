#!/usr/bin/env bash
# One command to run the whole SiteGate E2E suite inside Docker (Playwright) and build the GIF evidence.
#   bash hw/test/e2e/run.sh            # normal run  -> hw/evidence/gif/TC-*.gif, hw/test/e2e/out/results*.json
#   bash hw/test/e2e/run.sh bughunt    # D5: same suite against a BUG_MODE=1 stack; failures -> hw/test/evidence/bughunt/
#   UP=1 bash hw/test/e2e/run.sh       # also build/start the stack first (WEB_PORT=3440, project sg40a)
# Needs: Docker Desktop. The stack must already be up on :3440 unless UP=1.
set -u
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
MODE="${1:-main}"
HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE/../../app" || exit 2
export WEB_PORT=3440
DC="docker compose -p sg40a -f docker-compose.yml -f docker-compose.e2e.yml"
HEALTH="http://127.0.0.1:3440/api/health"

T0=$SECONDS   # NFR-06 (QA-26): clock starts BEFORE 'docker compose up -d --build' and stops at the first 200 from /api/health
if [ "${UP:-0}" = "1" ]; then
  [ -f .env ] || cp .env.example .env
  docker compose -p sg40a up -d --build || exit 2
fi
for i in $(seq 1 300); do curl -fs "$HEALTH" >/dev/null 2>&1 && break; sleep 2; done
curl -fs "$HEALTH" >/dev/null 2>&1 || { echo "stack not healthy on :3440"; exit 2; }
HS=$((SECONDS - T0))
if [ "${UP:-0}" = "1" ]; then
  echo "NFR-06 startup: first healthy answer ${HS} s after compose up (limit 600 s)" | tee "$HERE/out/startup-time.txt"
  [ "$HS" -le 600 ] || { echo "NFR-06 violated: ${HS} s > 600 s"; exit 2; }
else
  echo "(stack was already running: startup time not measured; use UP=1 for NFR-06)"
fi
$DC --profile e2e build e2e || exit 2

if [ "$MODE" = "bughunt" ]; then
  RES1=/failures/results.json; RES2=/failures/results-failover.json; GIFS=/failures/gif; ONLY=1
  mkdir -p ../test/evidence/bughunt
else
  RES1=/app/out/results.json; RES2=/app/out/results-failover.json; GIFS=/gif; ONLY=0
fi
RUN="$DC --profile e2e run --rm -T"
echo "== phase 1: main ($MODE)"
$RUN -e PW_PHASE=main -e RESULTS_JSON=$RES1 e2e npx playwright test
RC1=$?
echo "== phase 2: failover (stop mock-ai-1, wait 10 s)"
$DC stop mock-ai-1 >/dev/null 2>&1
sleep 10
$RUN -e PW_PHASE=failover -e RESULTS_JSON=$RES2 e2e npx playwright test
RC2=$?
$DC start mock-ai-1 >/dev/null 2>&1
for i in $(seq 1 30); do curl -fs "$HEALTH" >/dev/null 2>&1 && break; sleep 2; done
echo "== gifs"
$RUN -e RESULTS_JSON=$RES1,$RES2 -e GIF_DIR=$GIFS -e ONLY_FAILED=$ONLY e2e node scripts/make-gifs.mjs | tail -3
echo "== summary"
$RUN -e RESULTS_JSON=$RES1,$RES2 e2e node scripts/summary.mjs > "$HERE/out/summary-$MODE.tsv"
tail -1 "$HERE/out/summary-$MODE.tsv"
[ $RC1 -eq 0 ] && [ $RC2 -eq 0 ]
