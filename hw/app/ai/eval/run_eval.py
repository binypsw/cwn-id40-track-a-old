#!/usr/bin/env python3
"""Quality measurement (phase `eval`). Sends every image through NGINX in ORDER, 1 request per image, 4 in flight,
and writes predictions in the central schema. Failed requests are kept (answer=null, error set) and never retried.

Hidden set (M3/C2; start NGINX + serve with baseline.pt for the first run, best.pt for the second; same threshold/imgsz):
  AI_API_KEY=... python eval/run_eval.py --model baseline --out results/quality/baseline_predictions.jsonl
  AI_API_KEY=... python eval/run_eval.py --model trained  --out results/quality/predictions.jsonl
Own validation set (M3; adds `truth`; ids come from split.json["val"]; run once per model, write val_predictions.jsonl for `trained`):
  AI_API_KEY=... python eval/run_eval.py --source val --model trained --split results/train/split.json \
      --val-dir /root/data/valid/images --data-yaml /root/data/data.yaml --out results/train/val_predictions.jsonl
Rehearsal: --url http://127.0.0.1:18080/detect --limit 20 --manifest <fake manifest> --hidden-dir <dir with <id>.jpg>
"""
import argparse
import json
import os
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

AI_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_DIR))
from sitegate_common import CONF_FLOOR, TAG, answer_from_boxes, label_path_for, load_data_yaml, order_ids, read_manifest_ids, truth_counts, utc_iso  # noqa: E402


def find_image(directory, item_id):
    hits = sorted(Path(directory).glob(f"{item_id}.*"))
    if not hits:
        raise FileNotFoundError(f"{item_id} in {directory}")
    return hits[0]


def one(session, url, key, path, item_id, model_name, threshold, truth):
    rec = {"tag": TAG, "id": item_id, "model": model_name, "request_id": None, "x_upstream": None, "t_send": None,
           "t_recv": None, "status": 0, "raw": {}, "answer": None, "error": None}
    if truth is not None:
        rec["truth"] = truth
    t0 = time.time()
    rec["t_send"] = utc_iso(t0)
    try:
        with open(path, "rb") as f:
            r = session.post(url, headers={"Authorization": f"Bearer {key}"}, files={"file": (path.name, f)}, timeout=60)
        rec["status"] = r.status_code
        rec["request_id"] = r.headers.get("X-Request-Id")
        rec["x_upstream"] = r.headers.get("X-Upstream")
        if r.status_code == 200:
            body = r.json()
            boxes = [b for b in body["boxes"] if b["conf"] >= CONF_FLOOR]
            thr = threshold if threshold is not None else body["conf_threshold"]
            rec["raw"] = {"boxes": boxes, "conf_threshold": thr, "imgsz": body["imgsz"]}
            rec["answer"] = answer_from_boxes(boxes, thr)  # recomputed from the raw boxes, never copied from the server
        else:
            rec["error"] = f"HTTP {r.status_code}"
    except Exception as e:  # noqa: BLE001  (timeout, connection, bad JSON): kept as a wrong answer, not retried
        rec["error"] = f"{type(e).__name__}: {e}"[:200]
    rec["t_recv"] = utc_iso()
    return rec


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", choices=["baseline", "trained"], required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--source", choices=["hidden", "val"], default="hidden")
    ap.add_argument("--hidden-dir", default="/root/hidden_eval")
    ap.add_argument("--manifest", default="/root/hidden_eval/manifest.csv")
    ap.add_argument("--split", help="split.json (source=val)")
    ap.add_argument("--val-dir", help="<dataset>/valid/images (source=val)")
    ap.add_argument("--data-yaml", help="<dataset>/data.yaml (source=val; class names for the truth)")
    ap.add_argument("--url", default=os.environ.get("DETECT_URL", "http://127.0.0.1:8080/detect"))
    ap.add_argument("--conf-threshold", type=float, default=None, help="default: the value the server reports")
    ap.add_argument("--concurrency", type=int, default=4)
    ap.add_argument("--limit", type=int, default=None, help="rehearsal only: first N ids of ORDER (the real run must send ALL)")
    args = ap.parse_args()
    key = os.environ["AI_API_KEY"]

    truths = {}
    if args.source == "hidden":
        order, img_dir = order_ids(read_manifest_ids(args.manifest)), args.hidden_dir
    else:
        order, img_dir = order_ids([e["id"] for e in json.load(open(args.split))["val"]]), args.val_dir
        _, names = load_data_yaml(args.data_yaml)
        truths = {i: truth_counts(label_path_for(find_image(img_dir, i)), names) for i in order}
    if args.limit:
        order = order[: args.limit]

    local = threading.local()

    def worker(item_id):
        if not hasattr(local, "s"):
            local.s = requests.Session()
        return one(local.s, args.url, key, find_image(img_dir, item_id), item_id, args.model, args.conf_threshold, truths.get(item_id))

    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        results = list(pool.map(worker, order))  # submission order == ORDER
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        for r in results:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    bad = sum(1 for r in results if r["error"])
    print(f"wrote {len(results)} lines to {args.out} ({bad} errors)")
    if args.source == "val":
        from metrics import compute_metrics

        print(json.dumps(compute_metrics([r["truth"] for r in results], [r["answer"] for r in results])))


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    main()
