#!/usr/bin/env python3
"""Quality metrics of 07_sitegate.md section 6 (image level, no IoU matching) + status rules R1-R4 / G7.

  python eval/metrics.py results/train/val_predictions.jsonl        # needs the `truth` field of each line

Rules: a line whose `answer` is null counts as a negative prediction and as a status mismatch.
"""
import json
import sys

STATUS_RANK = {"OK": 0, "WARN": 1, "ALERT": 2, "INVALID": 3}  # G7: INVALID > ALERT > WARN > OK


def status_of(ans):
    """Status from {"P","NH","NM","NV"} by R1-R4 and G7 (integer arithmetic only)."""
    p, nh, nm, nv = ans["P"], ans["NH"], ans["NM"], ans["NV"]
    found = ["OK"]
    if nh >= 1:
        found.append("ALERT")  # R1
    if nm == 1:
        found.append("WARN")  # R2
    elif nm >= 2:
        found.append("ALERT")
    if nv >= 1:  # R3
        found.append("WARN" if nv * 100 <= 50 * p else "ALERT")
    if p == 0 or p >= 16:  # R4
        found.append("INVALID")
    return max(found, key=STATUS_RANK.__getitem__)


def confusion(truth_answers, pred_answers):
    """TP/FP/FN of 'image has NO-Hardhat'. pred None -> predicted negative."""
    tp = fp = fn = tn = 0
    for t, p in zip(truth_answers, pred_answers):
        actual = t["NH"] >= 1
        pred = p is not None and p["NH"] >= 1
        if actual and pred:
            tp += 1
        elif pred:
            fp += 1
        elif actual:
            fn += 1
        else:
            tn += 1
    return tp, fp, fn, tn


def prf(tp, fp, fn):
    recall = tp / (tp + fn) if tp + fn else 0.0
    precision = tp / (tp + fp) if tp + fp else 0.0
    f1 = 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else 0.0
    return round(recall, 3), round(precision, 3), round(f1, 3)


def compute_metrics(truth_answers, pred_answers):
    tp, fp, fn, tn = confusion(truth_answers, pred_answers)
    recall, precision, f1 = prf(tp, fp, fn)
    n = len(truth_answers)
    agree = sum(1 for t, p in zip(truth_answers, pred_answers) if p is not None and status_of(p) == status_of(t))
    return {
        "n": n, "positives": tp + fn, "tp": tp, "fp": fp, "fn": fn, "tn": tn,
        "recall_no_hardhat": recall, "precision_no_hardhat": precision, "f1_no_hardhat": f1,
        "status_agreement": round(100.0 * agree / n, 1) if n else 0.0,
    }


def main(argv):
    if len(argv) != 2:
        raise SystemExit(__doc__)
    rows = [json.loads(line) for line in open(argv[1], encoding="utf-8") if line.strip()]
    print(json.dumps(compute_metrics([r["truth"] for r in rows], [r["answer"] for r in rows]), indent=2))


if __name__ == "__main__":
    main(sys.argv)
