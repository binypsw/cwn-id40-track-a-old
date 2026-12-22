#!/usr/bin/env python3
"""CPU stand-in for launch_2gpu.sh, used ONLY for dry runs on a machine without GPUs (works on Windows too).

  python serve/rehearsal_cpu.py start --weights W.pt --train-config train-config.json --run-dir D [--group0 18101] [--group1 18201]
  python serve/rehearsal_cpu.py gpu1 ...same args...     # (re)start only the group-1 processes (failover recovery)
  python serve/rehearsal_cpu.py stop --run-dir D

Starts one server.py per port with DEVICE=cpu (no CUDA_VISIBLE_DEVICES), writes <run-dir>/server_<port>.pid/.log, waits for /health.
Real ports (8101-8104 / 8201-8204) stay the defaults of launch_2gpu.sh; here the ports are given explicitly.
"""
import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

import psutil
import requests

SERVER = Path(__file__).with_name("server.py")


def start_group(ports, a, max_batch):
    env = dict(os.environ, DEVICE="cpu", MODEL_PATH=a.weights, TRAIN_CONFIG=a.train_config, MAX_BATCH=str(max_batch),
               BATCH_WAIT_MS=os.environ.get("BATCH_WAIT_MS", "5"))
    run = Path(a.run_dir)
    run.mkdir(parents=True, exist_ok=True)
    for p in ports:
        log = open(run / f"server_{p}.log", "w")
        proc = subprocess.Popen([sys.executable, str(SERVER), "--port", str(p), "--host", a.host], env=env, stdout=log, stderr=log,
                                creationflags=getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0))
        (run / f"server_{p}.pid").write_text(str(proc.pid))
    for p in ports:
        for _ in range(180):
            try:
                if requests.get(f"http://127.0.0.1:{p}/health", timeout=1).json().get("status") == "ok":
                    break
            except Exception:  # noqa: BLE001
                pass
            time.sleep(1)
        else:
            raise SystemExit(f"port {p} never became healthy (see {run}/server_{p}.log)")
        print(f"port {p} healthy")


def stop_all(run_dir):
    for pidf in Path(run_dir).glob("server_*.pid"):
        try:
            psutil.Process(int(pidf.read_text())).kill()
            print("killed", pidf.name)
        except (psutil.Error, ValueError):
            pass
        pidf.unlink()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["start", "gpu1", "stop"])
    ap.add_argument("--weights")
    ap.add_argument("--train-config")
    ap.add_argument("--run-dir", required=True)
    ap.add_argument("--group0", default="18101")
    ap.add_argument("--group1", default="18201")
    ap.add_argument("--max-batch", type=int, default=32)
    ap.add_argument("--host", default="127.0.0.1")
    a = ap.parse_args()
    if a.mode == "stop":
        return stop_all(a.run_dir)
    g0 = [int(x) for x in a.group0.split(",") if x]
    g1 = [int(x) for x in a.group1.split(",") if x]
    start_group((g0 + g1) if a.mode == "start" else g1, a, a.max_batch)


if __name__ == "__main__":
    main()
