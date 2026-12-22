#!/usr/bin/env python3
"""probe.py - runs ON the rented machine (sent over ssh stdin: `ssh host python3 - MAXPTS < probe.py`).
Prints ONE json line: phase, GPUs, train/val log (downsampled), eval progress, short sha of ~/evidence.
Read-only. Standard library only. Never prints secrets (reads only logs under ~/hw/results)."""
import csv, glob, json, os, shutil, subprocess, sys
from datetime import datetime, timezone

H = os.path.expanduser("~")
RES = os.path.join(H, "hw", "results")
MAXPTS = int(sys.argv[1]) if len(sys.argv) > 1 else 360


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def read(p):
    try:
        with open(p, "r", errors="replace") as f:
            return f.read()
    except OSError:
        return None


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def gpus():
    q = "index,name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw"
    out, src = None, "nvidia-smi"
    smi = next((p for p in ("/usr/bin/nvidia-smi", "/usr/local/nvidia/bin/nvidia-smi", shutil.which("nvidia-smi")) if p and os.path.isfile(p)), None)
    if smi:
        try:
            out = subprocess.run([smi, "--query-gpu=" + q, "--format=csv,noheader,nounits"],
                                 capture_output=True, text=True, timeout=4).stdout
        except Exception as e:  # noqa: BLE001
            return [], "nvidia-smi failed: %s" % e, src
    else:
        out = read(os.path.join(H, ".fake_nvidia_smi.csv"))  # rehearsal only (mock_remote.mjs writes it)
        src = "FAKE(rehearsal)"
        if out is None:
            return [], "no nvidia-smi", src
    res = []
    for line in (out or "").strip().splitlines():
        p = [x.strip() for x in line.split(",")]
        if len(p) < 7:
            continue
        res.append({"index": int(p[0]), "name": p[1], "util": num(p[2]), "mem_used": num(p[3]),
                    "mem_total": num(p[4]), "temp": num(p[5]), "power": num(p[6])})
    return res, (None if res else "nvidia-smi returned no GPU"), src


def down(rows, n):
    if len(rows) <= n:
        return rows
    step = len(rows) / float(n - 1)
    idx = sorted({int(i * step) for i in range(n - 1)} | {len(rows) - 1})
    return [rows[i] for i in idx]


def csv_rows(path):
    txt = read(path)
    if not txt:
        return []
    try:
        return list(csv.DictReader(txt.splitlines()))
    except csv.Error:
        return []


def train():
    rows = csv_rows(os.path.join(RES, "train", "train-log.csv"))
    pts = []
    for r in rows:
        s, l = num(r.get("step")), num(r.get("train_loss"))
        if s is not None and l is not None:
            pts.append([s, num(r.get("epoch")), l])
    last = rows[-1] if rows else {}
    vrows = csv_rows(os.path.join(RES, "train", "val-log.csv"))
    val = [[num(r.get("step")), num(r.get("epoch")), num(r.get("val_loss")), num(r.get("val_metric"))] for r in vrows]
    return {"n": len(pts), "points": down(pts, MAXPTS), "last_ts": last.get("ts_utc"), "last_step": num(last.get("step")),
            "last_epoch": num(last.get("epoch")), "last_loss": num(last.get("train_loss")), "val": val}


def evalf(name):
    path = os.path.join(RES, "quality", name)
    txt = read(path)
    d = {"file": name, "exists": txt is not None, "answered": 0, "errors": 0, "upstreams": {}, "last_ts": None}
    if not txt:
        return d
    for line in txt.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            r = json.loads(line)
        except ValueError:
            continue
        d["answered"] += 1
        if r.get("error") or (r.get("status") not in (200, None)):
            d["errors"] += 1
        u = r.get("x_upstream")
        if u:
            d["upstreams"][u] = d["upstreams"].get(u, 0) + 1
        d["last_ts"] = r.get("t_recv") or d["last_ts"]
    return d


def sha():
    try:
        r = subprocess.run(["git", "-C", os.path.join(H, "evidence"), "rev-parse", "--short=7", "HEAD"],
                           capture_output=True, text=True, timeout=4)
        return r.stdout.strip() or None
    except Exception:  # noqa: BLE001
        return None


g, gerr, gsrc = gpus()
phase = (read(os.path.join(H, "hw", "PHASE")) or "unknown").strip() or "unknown"
out = {"ts_utc": now(), "phase": phase, "gpus": g, "gpu_error": gerr, "gpu_source": gsrc, "train": train(),
       "eval": {"baseline": evalf("baseline_predictions.jsonl"), "trained": evalf("predictions.jsonl")},
       "evidence_sha": sha(), "frames": len(glob.glob(os.path.join(H, "evidence", "evidence", "live", "timelapse", "frames", "*.jpg")))}
print(json.dumps(out, separators=(",", ":")))
