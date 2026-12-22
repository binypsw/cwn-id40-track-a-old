#!/usr/bin/env python3
"""Choose conf_threshold in {0.10, 0.15, ... 0.90} that maximises image-level f1_no_hardhat on the VALIDATION set only.

  python train/select_conf.py --weights results/train/weights/best.pt --data-dir /root/data --out results/train

Writes conf-threshold-search.json and, if train-config.json exists in --out, updates its conf_threshold.
Ties -> the lowest threshold. The test split is never touched (only <data-dir>/valid is read).
"""
import argparse
import json
import random
import sys
from pathlib import Path

AI_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_DIR))
sys.path.insert(0, str(AI_DIR / "eval"))
from metrics import confusion, prf  # noqa: E402
from sitegate_common import CONF_FLOOR, IMG_EXT, SEED, dataset_dirs, label_path_for, load_data_yaml, require_class_names, truth_counts  # noqa: E402

GRID = [round(t / 100, 2) for t in range(10, 91, 5)]


def select_conf_threshold(weights, data_dir, imgsz, device="cpu", val_subset=None, batch=16):
    from ultralytics import YOLO

    _, names = load_data_yaml(Path(data_dir) / "data.yaml")
    require_class_names(names)
    _, val_dir = dataset_dirs(data_dir)
    images = sorted(p for p in val_dir.iterdir() if p.suffix.lower() in IMG_EXT)
    if val_subset:
        images = sorted(random.Random(SEED).sample(images, min(val_subset, len(images))))
    truth = [truth_counts(label_path_for(p), names) for p in images]
    model = YOLO(str(weights))
    nh_name = "NO-Hardhat"
    nh_confs = []  # per image: confidences of NO-Hardhat boxes (by NAME) at conf >= floor
    for i in range(0, len(images), batch):
        for r in model.predict([str(p) for p in images[i:i + batch]], imgsz=imgsz, conf=CONF_FLOOR, device=device, verbose=False):
            nh_confs.append([float(c) for c, k in zip(r.boxes.conf.tolist(), r.boxes.cls.tolist()) if model.names[int(k)] == nh_name])
    table, best = [], (-1.0, GRID[0])
    for t in GRID:
        preds = [{"NH": sum(c >= t for c in confs)} for confs in nh_confs]
        tp, fp, fn, _ = confusion(truth, preds)
        recall, precision, f1 = prf(tp, fp, fn)
        table.append({"conf": t, "f1": f1, "recall": recall, "precision": precision, "tp": tp, "fp": fp, "fn": fn})
        if f1 > best[0]:
            best = (f1, t)
    return best[1], best[0], sum(1 for t in truth if t["NH"] >= 1), len(images), table


def write_result(out, conf, f1, n_pos, n_img, table):
    out = Path(out)
    (out / "conf-threshold-search.json").write_text(json.dumps(
        {"split": "validation only", "images": n_img, "positive_images": n_pos, "best_conf": conf, "best_f1": f1, "table": table}, indent=2))
    cfg_path = out / "train-config.json"
    if cfg_path.exists():
        cfg = json.loads(cfg_path.read_text())
        cfg["conf_threshold"] = conf
        cfg_path.write_text(json.dumps(cfg, indent=2))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--weights", required=True)
    ap.add_argument("--data-dir", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--imgsz", type=int, default=None, help="default: image_size of train-config.json, else 640")
    ap.add_argument("--device", default="0")
    ap.add_argument("--val-subset", type=int, default=None)
    a = ap.parse_args()
    imgsz = a.imgsz
    cfg_path = Path(a.out) / "train-config.json"
    if imgsz is None:
        imgsz = json.loads(cfg_path.read_text())["image_size"] if cfg_path.exists() else 640
    conf, f1, n_pos, n_img, table = select_conf_threshold(a.weights, a.data_dir, imgsz, a.device, a.val_subset)
    write_result(a.out, conf, f1, n_pos, n_img, table)
    print(f"conf_threshold={conf} f1_no_hardhat(val)={f1} positives={n_pos}/{n_img}")


if __name__ == "__main__":
    main()
