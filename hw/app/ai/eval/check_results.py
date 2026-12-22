#!/usr/bin/env python3
"""Self-check of the evidence files against NGINX's access log (a re-implementation of K7 / K8 / K9, for the dry run and the real run).

  python eval/check_results.py --access-log results/serving/nginx_access.log --manifest results/quality/manifest.csv \
      --predictions results/quality/predictions.jsonl results/quality/baseline_predictions.jsonl [--loadgen results/serving/loadgen_raw.jsonl]

Real run: defaults (upstream host 127.0.0.1, GPU0 ports 8101-8104, GPU1 ports 8201-8204).
Rehearsal: --upstream-host any --group0-ports 18101 --group1-ports 18201 --msec-tol 2
Exit code 1 if any check fails.
"""
import argparse
import csv
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path

AI_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_DIR))
from sitegate_common import CONF_FLOOR, TAG, answer_from_boxes  # noqa: E402


def parse_iso(s):
    return datetime.strptime(s, "%Y-%m-%dT%H:%M:%S.%fZ").replace(tzinfo=__import__("datetime").timezone.utc).timestamp()


def read_jsonl(p):
    return [json.loads(l) for l in open(p, encoding="utf-8") if l.strip()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--access-log", required=True)
    ap.add_argument("--manifest")
    ap.add_argument("--predictions", nargs="*", default=[])
    ap.add_argument("--loadgen")
    ap.add_argument("--upstream-host", default="127.0.0.1", help="'any' disables the host check (rehearsal in Docker)")
    ap.add_argument("--group0-ports", default="8101,8102,8103,8104")
    ap.add_argument("--group1-ports", default="8201,8202,8203,8204")
    ap.add_argument("--msec-tol", type=float, default=2.0)
    ap.add_argument("--min-share", type=float, default=0.20)
    a = ap.parse_args()
    g0, g1 = set(a.group0_ports.split(",")), set(a.group1_ports.split(","))
    fails = []

    log = {}
    for n, line in enumerate(open(a.access_log, encoding="utf-8"), 1):
        f = line.rstrip("\n").split("|")
        if len(f) != 9 or f[8] != TAG:
            fails.append(f"access log line {n} malformed / wrong tag: {line[:80]!r}")
            continue
        if f[0] in log:
            fails.append(f"duplicate request_id in access log: {f[0]}")
        log[f[0]] = {"msec": float(f[1]), "upstream": f[2], "status": f[5]}

    def check_upstream_addr(addr, where):
        for part in addr.split(","):
            part = part.strip()
            if part in ("", "-"):
                continue
            host, _, port = part.rpartition(":")
            if a.upstream_host != "any" and host != a.upstream_host:
                fails.append(f"{where}: upstream host {host} != {a.upstream_host}")
            if port not in g0 and port not in g1:
                fails.append(f"{where}: upstream port {port} not in the port table")

    def group_of(addr):  # last address of 'a, b' (the one that answered)
        last = addr.split(",")[-1].strip().rpartition(":")[2]
        return 0 if last in g0 else 1 if last in g1 else None

    def check_file(path, kind):
        rows = read_jsonl(path)
        seen = Counter(r["request_id"] for r in rows if r.get("request_id"))
        for rid, c in seen.items():
            if c > 1:
                fails.append(f"{kind}: request_id repeated {c}x: {rid}")
        miss = bad_up = bad_t = 0
        for r in rows:
            rid = r.get("request_id")
            if rid is None:
                continue
            e = log.get(rid)
            if e is None:
                miss += 1
                continue
            if r.get("x_upstream") != e["upstream"]:
                bad_up += 1
            end = r.get("t_recv") or r.get("t_end")
            if end and abs(parse_iso(end) - e["msec"]) > a.msec_tol:
                bad_t += 1
        share_rows = [r for r in rows if r.get("status") == 200 and r.get("x_upstream") and (kind == "predictions" or r.get("config") == "c3")]
        grp = Counter(group_of(r["x_upstream"]) for r in share_rows)
        tot = sum(grp.values())
        for g in (0, 1):
            share = grp[g] / tot if tot else 0.0
            print(f"[K8] {kind} {Path(path).name}{' (config c3 rows)' if kind == 'loadgen' else ''}: group {g} {grp[g]}/{tot} = {share:.1%}")
            if tot and share < a.min_share:
                fails.append(f"K8 {path}: GPU group {g} got {share:.1%} < {a.min_share:.0%}")
        none_id = sum(1 for r in rows if not r.get("request_id"))
        print(f"[K7] {kind} {Path(path).name}: lines={len(rows)} missing_in_nginx={miss} upstream_mismatch={bad_up} "
              f"time_off>{a.msec_tol}s={bad_t} without_request_id={none_id}")
        if miss or bad_up or bad_t:
            fails.append(f"K7 {path}: missing={miss} upstream_mismatch={bad_up} time_off={bad_t}")
        return rows

    for p in a.predictions:
        rows = check_file(p, "predictions")
        if a.manifest:
            ids = [r["id"] for r in csv.DictReader(open(a.manifest, encoding="utf-8"))]
            got = [r["id"] for r in rows]
            if sorted(got) != sorted(ids):
                fails.append(f"K9 {p}: ids differ from manifest (have {len(got)}, manifest {len(ids)}, unique {len(set(got))})")
        rel = 0
        for r in rows:
            if r["tag"] != TAG:
                fails.append(f"K9 {p}: wrong tag")
                break
            if r["answer"] is None:
                continue
            boxes, thr = r["raw"]["boxes"], r["raw"]["conf_threshold"]
            if any(b["conf"] < CONF_FLOOR for b in boxes) or not 0.10 <= thr <= 0.90:
                fails.append(f"K9 {p} {r['id']}: box below 0.10 or threshold out of range")
            if answer_from_boxes(boxes, thr) != r["answer"]:
                rel += 1
        print(f"[K9] {Path(p).name}: answer != recomputed-from-raw on {rel} lines")
        fails.extend([f"K9 {p}: {rel} answers differ from raw"] if rel else [])

    if a.loadgen:
        check_file(a.loadgen, "loadgen")

    for rid, e in log.items():
        check_upstream_addr(e["upstream"], f"access log {rid}")
    uniq = list(dict.fromkeys(fails))
    print("ALL OK" if not uniq else "FAILED:\n  " + "\n  ".join(uniq[:30]))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
