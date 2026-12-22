#!/usr/bin/env python3
"""Independent recomputation of summary.json from loadgen_raw.jsonl (what hw_checker K10 does). No code shared with run_loadgen.py.

  python loadgen/check_summary.py --serving-dir results/serving [--warmup-s 10 --measure-s 60 --stop-at 30]
Definitions (central README): counted = t_start in [level_start+warmup, level_start+warmup+measure) ; error rate over counted ;
nearest-rank p95 = xs[ceil(0.95*len)-1] over counted successes of latency_ms = t_end - t_start ; throughput = counted successes / measure;
capacity = max N of a passing level ; first run (run=1) only ; failover windows by t_start relative to t0.
Tolerance 1% on values, capacity and error counts must be equal. Exit 1 on mismatch.
"""
import argparse
import json
import math
import sys
from collections import defaultdict
from datetime import datetime, timezone


def ts(s):
    d = datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=timezone.utc)
    return int(d.timestamp()) * 1000 + d.microsecond // 1000  # integer ms


def pct(xs, q):
    xs = sorted(xs)
    return xs[math.ceil(q * len(xs)) - 1] if xs else None


def close(a, b, tol=0.01):
    return a == b if (a is None or b is None) else abs(a - b) <= tol * abs(b)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--serving-dir", required=True)
    ap.add_argument("--warmup-s", type=float, default=10)
    ap.add_argument("--measure-s", type=float, default=60)
    ap.add_argument("--stop-at", type=float, default=30)
    ap.add_argument("--slo-ms", type=float, default=500)
    a = ap.parse_args()
    d = a.serving_dir
    summary = json.load(open(f"{d}/summary.json"))
    rows = [json.loads(l) for l in open(f"{d}/loadgen_raw.jsonl") if l.strip()]
    bad = []
    groups = defaultdict(list)
    for r in rows:
        groups[(r["config"], r["n"], r["run"])].append(r)
    for cfg in ("c1", "c2", "c3"):
        if cfg not in summary:
            continue
        cap = 0
        for lv in summary[cfg]["levels"]:
            recs = groups[(cfg, lv["n"], 1)]
            ls = ts(recs[0]["level_start"])
            lo, hi = ls + a.warmup_s * 1000, ls + (a.warmup_s + a.measure_s) * 1000
            counted = [r for r in recs if lo <= ts(r["t_start"]) < hi]
            ok = [r for r in counted if r["error"] is None and r["status"] == 200]
            err = 100.0 * (len(counted) - len(ok)) / len(counted) if counted else 100.0
            p95 = pct([ts(r["t_end"]) - ts(r["t_start"]) for r in ok], 0.95)
            thr = len(ok) / a.measure_s
            passed = p95 is not None and p95 <= a.slo_ms and err < 1.0
            cap = max(cap, lv["n"]) if passed else cap
            mine = {"requests": len(counted), "error_rate_pct": err, "throughput_rps": thr, "p95_ms": p95, "pass": passed}
            for k, v in mine.items():
                ok_ = (lv[k] == v) if k in ("requests", "pass") else close(lv[k], v)
                if not ok_:
                    bad.append(f"{cfg} n={lv['n']} {k}: summary={lv[k]} recomputed={v}")
            print(f"{cfg} n={lv['n']:>3} requests={len(counted)} err={err:.2f}% p95={p95} thr={thr:.3f} pass={passed}")
        if cap != summary[cfg]["capacity"]:
            bad.append(f"{cfg} capacity: summary={summary[cfg]['capacity']} recomputed={cap}")
        print(f"{cfg} capacity recomputed={cap} summary={summary[cfg]['capacity']}")
    if "failover" in summary:
        recs = [r for r in rows if r["config"] == "failover" and r["run"] == 1]
        tl = json.load(open(f"{d}/failover_timeline.json"))
        t0, stop = ts(tl["t0_utc"]), ts(tl["stop_utc"])
        e = [0, 0, 0]
        for r in recs:
            if r["error"] is None:
                continue
            dt = (ts(r["t_start"]) - t0) / 1000
            if dt < a.stop_at:
                e[1 if (r["t_end"] is None or ts(r["t_end"]) >= stop) else 0] += 1
            else:
                e[1 if dt < a.stop_at + 10 else 2] += 1
        f = summary["failover"]
        for k, v in zip(("errors_0_30", "errors_30_40", "errors_40_90"), e):
            if f[k] != v:
                bad.append(f"failover {k}: summary={f[k]} recomputed={v}")
        if f["pass"] != (e[2] == 0):
            bad.append("failover pass flag differs")
        print(f"failover recomputed errors {e} n_users={f['n_users']} stop-t0={(stop - t0) / 1000:.2f}s (summary: {[f[k] for k in ('errors_0_30','errors_30_40','errors_40_90')]})")
    print("SUMMARY MATCHES RAW" if not bad else "MISMATCH:\n  " + "\n  ".join(bad))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
