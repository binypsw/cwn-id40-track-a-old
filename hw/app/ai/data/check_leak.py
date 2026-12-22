#!/usr/bin/env python3
"""K6 self-check: split.json must share no sha256 with the hidden evaluation set (and, optionally, with the forbidden test split).

  python data/check_leak.py --split results/train/split.json --manifest /root/hidden_eval/manifest.csv \
      [--hidden-dir /root/hidden_eval]            # also re-hash the files and compare with manifest.csv
      [--forbidden-dir <dataset>/test/images]      # hash-only comparison against the forbidden test split

Only reads manifest.csv and (optionally) hashes files locally; nothing is sent anywhere. Exit code 1 on any overlap.
"""
import argparse
import csv
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sitegate_common import IMG_EXT, sha256_file  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", required=True)
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--hidden-dir")
    ap.add_argument("--forbidden-dir")
    a = ap.parse_args()
    split = json.load(open(a.split, encoding="utf-8"))
    mine = {e["sha256"]: ("train/" if k == "train" else "val/") + e["id"] for k in ("train", "val") for e in split[k]}
    rows = list(csv.DictReader(open(a.manifest, encoding="utf-8", newline="")))
    bad = 0
    if a.hidden_dir:
        for r in rows:
            f = next(iter(Path(a.hidden_dir).glob(r["id"] + ".*")), None)
            if f is None or sha256_file(f) != r["sha256"]:
                print(f"manifest mismatch for {r['id']}")
                bad += 1
    hits = [(r["id"], mine[r["sha256"]]) for r in rows if r["sha256"] in mine]
    print(f"split items: {len(mine)} | hidden manifest rows: {len(rows)} | overlap with hidden: {len(hits)}")
    for h in hits:
        print("  LEAK hidden", h)
    if a.forbidden_dir:
        forb = [(p.name, mine[sha256_file(p)]) for p in sorted(Path(a.forbidden_dir).iterdir())
                if p.suffix.lower() in IMG_EXT and sha256_file(p) in mine]
        print(f"overlap with forbidden test split: {len(forb)}")
        for h in forb:
            print("  LEAK test", h)
        bad += len(forb)
    sys.exit(1 if (hits or bad) else 0)


if __name__ == "__main__":
    main()
