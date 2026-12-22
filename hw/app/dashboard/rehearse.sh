#!/usr/bin/env bash
# Full MOCK rehearsal in Docker (compose project dash40). No GPU, no Vast.ai account, nothing leaves your machine.
#   bash rehearse.sh            ~4-5 min: starts fake rented machine (sshd) + dashboard, captures frames every 20 s during train/eval,
#                                uploads them over ssh, builds train.mp4/eval.mp4 with make_timelapse_videos.sh, runs the blur proof, cleans up.
#   KEEP=1 bash rehearse.sh     leave the containers running at the end (then: docker compose -p dash40 down -v)
set -u
export MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*'
cd "$(dirname "$0")"
export DASH_PORT="$(node -p "require('./config.json').port")"; export DASH_HOST_PORT="$DASH_PORT"
DC="docker compose -p dash40"
RUN="$DC run --rm --no-deps"
cleanup() { [ "${KEEP:-0}" = "1" ] || $DC --profile capture down -v --remove-orphans >/dev/null 2>&1; }
trap cleanup EXIT
rm -rf out; mkdir -p out
$DC --profile capture build || exit 2
$DC up -d --build remote dash || exit 2
for i in $(seq 1 40); do curl -fs "http://127.0.0.1:$DASH_PORT/api/state" >/dev/null && break; sleep 1; done
echo "== blur proof + fail-closed tests (fake Vast page with fake email/balance/API key)"
$RUN -v "$PWD/out:/app/out" dash node selftest.mjs privacy --base "http://dash:$DASH_PORT/mock" --out out/selftest || echo "SELFTEST PRIVACY FAILED"
echo "== capture (default interval 20 s) until the fake PHASE reaches teardown"
$DC --profile capture run --rm capture
echo "== frame checks"
$RUN -v "$PWD/out:/app/out" dash node selftest.mjs frames --dir out/frames
echo "== what arrived on the fake rented machine"
$DC exec -T remote bash -c 'ls -l ~/evidence/evidence/live/timelapse/frames | head -40; ls -la ~/.timelapse_incoming'
echo "== make_timelapse_videos.sh over ssh (exactly like on the rented machine)"
$DC exec -T dash bash -c 'ssh -i /keys/id -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@remote bash -s' < make_timelapse_videos.sh
$DC exec -T remote bash -c 'cd ~/evidence/evidence/live/timelapse && ls -l *.mp4 && for f in train eval; do ffprobe -v error -show_entries format=duration:stream=width,height,codec_name,pix_fmt -of default=nw=1 $f.mp4 | tr "\n" " "; echo; done'
$DC exec -T remote tar -C /root -c evidence/evidence/live/timelapse/train.mp4 evidence/evidence/live/timelapse/eval.mp4 | tar -x -C out/
echo "== stress: 200 frames with a numbering gap -> must be cut at 180 s and stay < 10 MB"
$DC exec -T remote bash -c 'rm -rf /tmp/tl && mkdir -p /tmp/tl/frames && i=0; for n in $(seq 1 200); do i=$((i+1)); [ $n -gt 100 ] && i=$((n+3)); cp ~/evidence/evidence/live/timelapse/frames/train_000$(( (n % 5) + 1 )).jpg /tmp/tl/frames/train_$(printf %04d $i).jpg; done; ls /tmp/tl/frames | wc -l'
$DC exec -T dash bash -c 'ssh -i /keys/id -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@remote "bash -s /tmp/tl"' < make_timelapse_videos.sh
echo "== backcheck video (mock Billing -> empty Instances, default 28+20 s)"
$RUN -v "$PWD/out:/app/out" dash node record_vast_backcheck.mjs --mock "http://dash:$DASH_PORT/mock" --out out/vast_backcheck.mp4
echo "== GPU scenes against the FAKE web app"
W="http://dash:$DASH_PORT/mock/web"
$DC up -d dash >/dev/null
for s in "e2e --items 10" "load --duration 12" "failover --delay 5 --duration 10"; do
  $RUN -v "$PWD/out:/app/out" dash node capture_gpu_scenes.mjs $s --web "$W" --out out/gif || echo "SCENE FAILED: $s"
done
$RUN -v "$PWD/out:/app/out" dash bash -c 'for f in out/gif/*.gif; do echo "$f $(stat -c %s $f) B"; ffprobe -v error -count_frames -show_entries stream=width,height,nb_read_frames,r_frame_rate,duration -of default=nw=1 $f | tr "\n" " "; echo; done; ffprobe -v error -show_entries format=duration:stream=width,height,codec_name,pix_fmt -of default=nw=1 out/vast_backcheck.mp4 | tr "\n" " "; ls -l out/vast_backcheck.mp4'
echo "== probe output sample"
$DC exec -T dash bash -c 'ssh -i /keys/id -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o LogLevel=ERROR root@remote python3 - 5' < probe.py | head -c 900; echo
echo "== artefacts in ./out (frames, frames.tsv, capture.log, selftest/*.png, evidence/.../timelapse/*.mp4)"
