#!/usr/bin/env bash
# Phase `setup` helper for the rented 2-GPU node (Vast.ai, image pytorch/pytorch:<ver>-cuda12.x-cudnn9-runtime).
# Installs the Python/NGINX dependencies and VERIFIES: 2 GPUs visible to torch and nvidia-smi, uuids recorded, nginx present.
# NOT yet run on a GPU machine (written/syntax-checked on a CPU-only laptop).   Usage:  bash setup_remote.sh [--no-apt]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
HW_ROOT="${HW_ROOT:-/root/hw}"
if [[ "${1:-}" != "--no-apt" ]]; then
  export DEBIAN_FRONTEND=noninteractive
  apt-get update -qq
  apt-get install -y -qq nginx libgl1 libglib2.0-0 curl git ffmpeg unzip procps >/dev/null   # libgl1/libglib: cv2 import; ffmpeg: timelapse mp4
fi
python3 -m pip install -q --upgrade pip
# torch comes with the image: do NOT reinstall it (a wrong wheel breaks CUDA)
python3 -m pip install -q "ultralytics==8.4.253" fastapi   # pinned: callbacks/tloss behaviour was rehearsed on this version
python3 -m pip install -q fastapi "uvicorn[standard]" python-multipart requests httpx pillow pyyaml matplotlib psutil numpy

python3 - <<'PY'
import sys, torch
n = torch.cuda.device_count()
print("torch", torch.__version__, "cuda available:", torch.cuda.is_available(), "devices:", n)
if not torch.cuda.is_available() or n != 2:
    sys.exit("EXPECTED torch.cuda.is_available() == True and 2 GPUs (see README_central: vastai/pytorch images break CUDA on GeForce). Fix before phase train.")
for i in range(n):
    print(i, torch.cuda.get_device_name(i))
import ultralytics; print("ultralytics", ultralytics.__version__)
PY
nvidia-smi --query-gpu=index,uuid,name,memory.total --format=csv   # uuids must stay the same for the whole job (K4)
test "$(nvidia-smi -L | wc -l)" -eq 2 || { echo "nvidia-smi does not list exactly 2 GPUs" >&2; exit 1; }
test -x /usr/bin/nvidia-smi || echo "WARNING: /usr/bin/nvidia-smi not found - recorder.py reads GPUs from that exact path" >&2
nginx -v
mkdir -p "$HW_ROOT/results/train/weights" "$HW_ROOT/results/quality" "$HW_ROOT/results/serving" /root/run
# fetch the base weights now (otherwise the download happens inside the timed `train` phase)
( cd "$HOME" && python3 -c "from ultralytics import YOLO; YOLO('yolo11s.pt')" )   # train_yolo.py looks for it in $HOME
python3 "$HERE/eval/../tests/test_metrics.py" >/dev/null && echo "metrics self-test ok"
echo "setup OK"
