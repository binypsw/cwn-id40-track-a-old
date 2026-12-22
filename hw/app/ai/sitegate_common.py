"""Shared constants and helpers for the SiteGate GPU-side scripts (track A, problem 7).

Everything here is dependency-free (stdlib only) so that metrics/unit tests run without torch.
Class mapping is done by NAME (never by index): the class ids in data.yaml may differ.
"""
import csv
import hashlib
import os
import time
from datetime import datetime, timezone
from pathlib import Path

NONCE = os.environ.get("HW_NONCE", "jfk4byxdle53")
TAG = "hw-40a-" + NONCE[:6]
SEED = int(hashlib.sha256(NONCE.encode()).hexdigest()[:8], 16)  # 2387194638 for jfk4byxdle53
CONF_FLOOR = 0.10  # every box with conf >= 0.10 is reported in raw.boxes

# dataset class NAME -> key used by the task (NH/NM/NV/P)
CLASS_TO_KEY = {"Person": "P", "NO-Hardhat": "NH", "NO-Mask": "NM", "NO-Safety Vest": "NV"}
KEYS = ("P", "NH", "NM", "NV")
IMG_EXT = (".jpg", ".jpeg", ".png")


def to_ms(t):
    """Epoch seconds -> integer milliseconds (floor). All timestamps we write are derived from this, so that latencies
    recomputed from the written ISO strings are bit-identical to the ones used for summary.json."""
    return int(t * 1000)


def utc_iso(t=None):
    """UTC ISO-8601 with millisecond precision, e.g. 2026-12-20T08:15:30.123Z."""
    ms = to_ms(time.time() if t is None else t)
    return datetime.fromtimestamp(ms // 1000, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S") + f".{ms % 1000:03d}Z"


def sha256_file(path, chunk=1 << 20):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(chunk), b""):
            h.update(b)
    return h.hexdigest()


def order_ids(ids):
    """ORDER from the central README: sorted by sha256(f"{NONCE}:{id}")."""
    return sorted(ids, key=lambda i: hashlib.sha256(f"{NONCE}:{i}".encode()).hexdigest())


def read_manifest_ids(manifest):
    with open(manifest, encoding="utf-8", newline="") as f:
        return [r["id"] for r in csv.DictReader(f)]


def load_data_yaml(data_yaml):
    import yaml

    with open(data_yaml, encoding="utf-8") as f:
        cfg = yaml.safe_load(f)
    names = cfg["names"]
    if isinstance(names, dict):
        names = [names[k] for k in sorted(names)]
    return cfg, list(names)


def dataset_dirs(data_dir):
    """(train_images, valid_images) of a Roboflow YOLO export. The test split is deliberately never returned."""
    root = Path(data_dir)
    return root / "train" / "images", root / "valid" / "images"


def label_path_for(image_path):
    p = Path(image_path)
    return p.parent.parent / "labels" / (p.stem + ".txt")


def truth_counts(label_file, names):
    """{"P","NH","NM","NV"} counts from a YOLO label file, mapping class id -> NAME via `names`."""
    ans = {k: 0 for k in KEYS}
    p = Path(label_file)
    if not p.exists():
        return ans
    for line in p.read_text().splitlines():
        parts = line.split()
        if not parts:
            continue
        key = CLASS_TO_KEY.get(names[int(float(parts[0]))])
        if key:
            ans[key] += 1
    return ans


def answer_from_boxes(boxes, threshold):
    """Count boxes with conf >= threshold per task class (0..999). Same rule as the server."""
    ans = {k: 0 for k in KEYS}
    for b in boxes:
        key = CLASS_TO_KEY.get(b["cls"])
        if key and b["conf"] >= threshold:
            ans[key] = min(999, ans[key] + 1)
    return ans


def require_class_names(names):
    missing = [n for n in CLASS_TO_KEY if n not in names]
    if missing:
        raise SystemExit(f"data.yaml has no class named {missing}; names={names}")
