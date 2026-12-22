#!/usr/bin/env python3
"""M1: build split.json, DATA-CARD.md and data.yaml (copy) for the SiteGate dataset.

  python data/prepare_data.py --data-dir /root/data --out /root/hw/results/train

* reads ONLY <data-dir>/train and <data-dir>/valid; the test split is never listed, opened or hashed here
* class mapping is by NAME (NO-Hardhat->NH, NO-Mask->NM, NO-Safety Vest->NV, Person->P); the script aborts if a name is missing
* split.json = {"train": [{"id","sha256"}...], "val": [...]}   id = image file stem, sha256 = sha256 of the image file
"""
import argparse
import json
import shutil
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from sitegate_common import CLASS_TO_KEY, IMG_EXT, TAG, dataset_dirs, label_path_for, load_data_yaml, require_class_names, sha256_file, utc_iso  # noqa: E402


def scan(img_dir, names):
    imgs = sorted(p for p in img_dir.iterdir() if p.suffix.lower() in IMG_EXT)
    entries, per_class, img_with, no_label = [], Counter(), Counter(), 0
    for p in imgs:
        entries.append({"id": p.stem, "sha256": sha256_file(p)})
        lab = label_path_for(p)
        seen = set()
        n_lines = 0
        if lab.exists():
            for line in lab.read_text().splitlines():
                if line.split():
                    n_lines += 1
                    name = names[int(float(line.split()[0]))]
                    per_class[name] += 1
                    seen.add(name)
        if n_lines == 0:
            no_label += 1
        for name in seen:
            img_with[name] += 1
    ids = [e["id"] for e in entries]
    if len(set(ids)) != len(ids):
        raise SystemExit(f"duplicate image ids in {img_dir}")
    return entries, per_class, img_with, no_label


def table(names, c_train, c_val, i_train, i_val):
    rows = ["| id | class | task key | boxes train | boxes valid | images w/ class train | images w/ class valid |", "|---|---|---|---|---|---|---|"]
    for i, n in enumerate(names):
        rows.append(f"| {i} | {n} | {CLASS_TO_KEY.get(n, '-')} | {c_train[n]} | {c_val[n]} | {i_train[n]} | {i_val[n]} |")
    return "\n".join(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", required=True)
    ap.add_argument("--out", required=True, help="results/train directory (or a scratch dir)")
    ap.add_argument("--expect-train", type=int, default=2605)
    ap.add_argument("--expect-val", type=int, default=114)
    a = ap.parse_args()
    root = Path(a.data_dir)
    if root.name.lower() in ("test", "tests") or not (root / "data.yaml").exists():
        raise SystemExit("--data-dir must be the dataset root (contains data.yaml, train/, valid/); the test split is off limits")
    train_dir, val_dir = dataset_dirs(root)
    assert "test" not in str(train_dir.relative_to(root)).lower() and "test" not in str(val_dir.relative_to(root)).lower()
    cfg, names = load_data_yaml(root / "data.yaml")
    require_class_names(names)
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    tr, c_tr, i_tr, nl_tr = scan(train_dir, names)
    va, c_va, i_va, nl_va = scan(val_dir, names)
    if (len(tr), len(va)) != (a.expect_train, a.expect_val):
        raise SystemExit(f"counts differ: train {len(tr)} (want {a.expect_train}) valid {len(va)} (want {a.expect_val})")
    overlap = {e["sha256"] for e in tr} & {e["sha256"] for e in va}

    (out / "split.json").write_text(json.dumps({"train": tr, "val": va}, indent=1))
    shutil.copy2(root / "data.yaml", out / "data.yaml")

    nh_pos_val = i_va["NO-Hardhat"]
    card = f"""# DATA-CARD · {TAG}

Generated {utc_iso()} by `hw/app/ai/data/prepare_data.py`.

| item | value |
|---|---|
| dataset | construction-site-safety, Roboflow Universe `roboflow-universe-projects`, version 28, YOLO format, CC BY 4.0 |
| train images | {len(tr)} |
| validation images | {len(va)} (used for checkpoint choice and `conf_threshold` only) |
| test split | **not used, not listed, not hashed** (rule: no test split in training, checkpoint or threshold selection) |
| images without any label | train {nl_tr} · valid {nl_va} |
| sha256 overlap train/valid (identical files) | {len(overlap)} |
| validation images with NO-Hardhat (true positives for F1) | **{nh_pos_val}** of {len(va)} |

## Classes (from `data.yaml` of the downloaded dataset; the task classes are mapped by NAME)

{table(names, c_tr, c_va, i_tr, i_va)}

Mapping used everywhere in the code: `NO-Hardhat`->NH, `NO-Mask`->NM, `NO-Safety Vest`->NV, `Person`->P (by class name, never by index).
"""
    (out / "DATA-CARD.md").write_text(card, encoding="utf-8")
    print(f"train={len(tr)} val={len(va)} nh_pos_val={nh_pos_val} train_val_sha_overlap={len(overlap)} -> {out}")


if __name__ == "__main__":
    main()
