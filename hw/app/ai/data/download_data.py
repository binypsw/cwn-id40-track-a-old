#!/usr/bin/env python3
"""Download construction-site-safety v28 (YOLO format) from Roboflow into --out.

  ROBOFLOW_API_KEY=... python data/download_data.py --out /root/data

The key is read from the environment only; it is never printed or written. After extraction the expected counts
(train 2605 / valid 114 / test 82) are verified. The test split is only COUNTED here, never opened by other scripts.
"""
import argparse
import os
import sys
import zipfile
from pathlib import Path

import requests

PROJECT = "roboflow-universe-projects/construction-site-safety"
VERSION = 28
EXPECT = {"train": 2605, "valid": 114, "test": 82}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--format", default="yolov11")
    a = ap.parse_args()
    key = os.environ.get("ROBOFLOW_API_KEY")
    if not key:
        raise SystemExit("set ROBOFLOW_API_KEY in the environment")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    r = requests.get(f"https://api.roboflow.com/{PROJECT}/{VERSION}/{a.format}", params={"api_key": key}, timeout=60)
    if r.status_code != 200:
        raise SystemExit(f"Roboflow API answered HTTP {r.status_code}: {r.text.replace(key, '***')[:200]}")
    link = r.json()["export"]["link"]
    zpath = out / "_download.zip"
    with requests.get(link, stream=True, timeout=600) as z:
        z.raise_for_status()
        with open(zpath, "wb") as f:
            for chunk in z.iter_content(1 << 20):
                f.write(chunk)
    with zipfile.ZipFile(zpath) as zf:
        zf.extractall(out)  # zipfile strips absolute paths / ".." members
    zpath.unlink()
    bad = False
    for split, want in EXPECT.items():
        got = len(list((out / split / "images").glob("*")))
        print(f"{split}: {got} images (expected {want})")
        bad |= got != want
    if bad:
        sys.exit("unexpected split sizes - wrong dataset version?")


if __name__ == "__main__":
    main()
