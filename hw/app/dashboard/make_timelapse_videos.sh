#!/usr/bin/env bash
# Build train.mp4 / eval.mp4 from the timelapse frames. Run ON THE RENTED MACHINE before `echo teardown > ~/hw/PHASE`.
#   bash make_timelapse_videos.sh [timelapse_dir]      (default ~/evidence/evidence/live/timelapse)
# 1 fps, 1280x720 H.264 yuv420p, start crf 28; if > 10 MB (limit 9.5 MB used) the script retries crf 32, then width 960 crf 32,
# then width 960 crf 36. Duration is capped at 180 s (3 min). Uses a glob input so gaps in the numbering do not stop ffmpeg.
set -u
DIR="${1:-$HOME/evidence/evidence/live/timelapse}"
LIMIT=$((9500 * 1000))     # bytes (README cap: 10 MB)
MAXSEC=180
command -v ffmpeg >/dev/null || { echo "ffmpeg not found (apt-get install -y ffmpeg)"; exit 2; }
cd "$DIR" || { echo "no such dir: $DIR"; exit 2; }
rc=0
for kind in train eval; do
  n=$(ls frames/${kind}_*.jpg 2>/dev/null | wc -l)
  if [ "$n" -eq 0 ]; then echo "[$kind] no frames - skipped"; continue; fi
  [ "$n" -gt "$MAXSEC" ] && echo "[$kind] WARN $n frames > $MAXSEC: video is cut at $MAXSEC s"
  ok=0
  for try in "28 1280" "32 1280" "32 960" "36 960"; do
    set -- $try; crf=$1; w=$2
    # pad to exactly 1280x720 (or 960x540) so every frame has the same size even if a screenshot was off by a pixel
    h=$((w * 9 / 16))
    ffmpeg -y -v error -framerate 1 -pattern_type glob -i "frames/${kind}_*.jpg" -t "$MAXSEC" \
      -vf "scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2" \
      -c:v libx264 -crf "$crf" -preset slow -pix_fmt yuv420p -r 1 -movflags +faststart "${kind}.mp4.tmp.mp4" || { rc=1; break; }
    size=$(stat -c %s "${kind}.mp4.tmp.mp4" 2>/dev/null || stat -f %z "${kind}.mp4.tmp.mp4")
    echo "[$kind] crf=$crf width=$w -> $size bytes"
    if [ "$size" -le "$LIMIT" ]; then mv -f "${kind}.mp4.tmp.mp4" "${kind}.mp4"; ok=1; break; fi
  done
  rm -f "${kind}.mp4.tmp.mp4"
  [ "$ok" -eq 1 ] || { echo "[$kind] FAILED to get under 10 MB"; rc=1; continue; }
  if command -v ffprobe >/dev/null; then
    ffprobe -v error -show_entries format=duration:stream=width,height,codec_name -of default=nw=1 "${kind}.mp4" | tr '\n' ' '; echo
  fi
done
ls -l train.mp4 eval.mp4 2>/dev/null
exit $rc
