#!/usr/bin/env python3
"""Closed-loop load generator (phases `load` and `failover`), track A, tag hw-40a-jfk4by.

  AI_API_KEY=... python loadgen/run_loadgen.py --config c3 --out /root/hw/results/serving
  AI_API_KEY=... python loadgen/run_loadgen.py --config failover --out ... --restart-cmd "bash serve/launch_2gpu.sh gpu1"

Levels 1,2,4,8,16,32,48,64,96,128,192,256 users; each level = 10 s warm-up + 60 s measured window; stops after 2 consecutive
levels that miss the SLO (p95 latency <= 500 ms and error rate < 1%). User u, request j sends ORDER[(u + j) % len(ORDER)];
think time 0; timeout 60 s; target http://127.0.0.1:8080/detect. Counted request = t_start in [level_start+10, level_start+70).
p95 = nearest-rank on counted successes. Every request (warm-up and errors included) goes to loadgen_raw.jsonl (append);
summary.json is merged per config.

failover: N_f = max(1, floor(0.5 * capacity of c3)) users for 90 s without warm-up; at t=30 s the GPU 1 group (ports 82xx) is
stopped and not restarted until the 90 s are over. Writes failover_timeline.json.
Requests that start before the stop but finish after it are counted in [30,40) (central README).

Rehearsal knobs (defaults = the real protocol): --levels 1,2 --warmup-s 2 --measure-s 5 --duration 20 --stop-at 8
  --stop-ports 18201 --stopped-upstreams 127.0.0.1:18201 --url http://127.0.0.1:18080/detect --limit-items 20
"""
import argparse
import asyncio
import json
import math
import os
import subprocess
import sys
import time
from pathlib import Path

import httpx

AI_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_DIR))
from sitegate_common import TAG, order_ids, read_manifest_ids, to_ms, utc_iso  # noqa: E402

LEVELS = [1, 2, 4, 8, 16, 32, 48, 64, 96, 128, 192, 256]
SLO_P95_MS, SLO_ERR_PCT = 500, 1.0


def nearest_rank(xs, q):
    xs = sorted(xs)
    return xs[math.ceil(q * len(xs)) - 1] if xs else None


def load_items(manifest, hidden_dir, limit=None):
    items = []
    for i in order_ids(read_manifest_ids(manifest)):
        p = next(iter(sorted(Path(hidden_dir).glob(f"{i}.*"))), None)
        if p is None:
            raise FileNotFoundError(i)
        items.append((i, p.name, p.read_bytes()))
    return items[:limit] if limit else items


async def user_loop(client, url, key, items, user, cfg, n, run, level_start, t_end, sink):
    j = 0
    while time.time() < t_end:
        item_id, fname, data = items[(user + j) % len(items)]
        j += 1
        rec = {"tag": TAG, "request_id": None, "x_upstream": None, "status": 0, "error": None, "config": cfg, "n": n, "run": run,
               "user": user, "item_id": item_id, "level_start": utc_iso(level_start), "t_start": None, "t_first": None, "t_end": None}
        t0 = time.time()
        rec["t_start"] = utc_iso(t0)
        timed_out = False
        try:
            async with client.stream("POST", url, headers={"Authorization": f"Bearer {key}"}, files={"file": (fname, data)}) as r:
                rec["status"] = r.status_code
                rec["request_id"] = r.headers.get("x-request-id")
                rec["x_upstream"] = r.headers.get("x-upstream")
                rec["t_first"] = utc_iso()
                await r.aread()
            if rec["status"] != 200:
                rec["error"] = f"HTTP {rec['status']}"
        except httpx.TimeoutException:
            rec["error"], timed_out = "timeout", True
        except Exception as e:  # noqa: BLE001  (connection refused / reset ...)
            rec["error"] = type(e).__name__[:60]
        t1 = time.time()
        rec["t_end"] = None if timed_out else utc_iso(t1)  # null when the end never happened (timeout)
        rec["_t0"], rec["_t1"] = t0, t1
        rec["_ms0"], rec["_ms1"] = to_ms(t0), to_ms(t1)  # the same integers that went into the ISO strings
        sink.append(rec)


def level_stats(recs, level_start, warmup_s, measure_s):
    ls_ms = to_ms(level_start)  # level_start is written as this ISO string; the window is computed from it
    lo, hi = ls_ms + int(warmup_s * 1000), ls_ms + int((warmup_s + measure_s) * 1000)
    counted = [r for r in recs if lo <= r["_ms0"] < hi]
    ok = [r for r in counted if r["error"] is None]
    err_pct = 100.0 * (len(counted) - len(ok)) / len(counted) if counted else 100.0
    p95 = nearest_rank([r["_ms1"] - r["_ms0"] for r in ok], 0.95)  # latency_ms = t_end - t_start of the written timestamps
    return {"requests": len(counted), "error_rate_pct": round(err_pct, 3), "throughput_rps": round(len(ok) / measure_s, 3),
            "p95_ms": None if p95 is None else float(p95)}


def dump_raw(raw, recs):
    for r in sorted(recs, key=lambda r: r["_t0"]):
        raw.write(json.dumps({k: v for k, v in r.items() if not k.startswith("_")}) + "\n")
    raw.flush()


def new_client():
    return httpx.AsyncClient(timeout=60, limits=httpx.Limits(max_connections=400, max_keepalive_connections=400))


async def run_levels(args, key, items, out, cfg):
    raw = open(out / "loadgen_raw.jsonl", "a", encoding="utf-8")
    levels, fails, capacity = [], 0, 0
    async with new_client() as client:
        for n in args.levels:
            run, ls, recs = 1, time.time(), []
            t_end = ls + args.warmup_s + args.measure_s
            await asyncio.gather(*[user_loop(client, args.url, key, items, u, cfg, n, run, ls, t_end, recs) for u in range(n)])
            dump_raw(raw, recs)
            st = level_stats(recs, ls, args.warmup_s, args.measure_s)
            passed = st["p95_ms"] is not None and st["p95_ms"] <= SLO_P95_MS and st["error_rate_pct"] < SLO_ERR_PCT
            levels.append({"n": n, "run": run, **st, "pass": passed})
            print(f"{cfg} n={n} {st} pass={passed}", flush=True)
            fails = 0 if passed else fails + 1
            if passed:
                capacity = max(capacity, n)
            if fails >= 2:
                break
    raw.close()
    return {"capacity": capacity, "levels": levels}


async def run_failover(args, key, items, out, n_users):
    raw = open(out / "loadgen_raw.jsonl", "a", encoding="utf-8")
    t0 = time.time()
    recs = []
    timeline = {"tag": TAG, "t0_utc": utc_iso(t0), "stop_utc": None, "restart_utc": None,
                "stopped_upstreams": args.stopped_upstreams.split(","), "n_users": n_users}
    stop_t = {}

    async def stopper():
        await asyncio.sleep(max(0, t0 + args.stop_at - time.time()))
        subprocess.run(args.stop_cmd, shell=True, check=False)
        stop_t["t"] = time.time()
        timeline["stop_utc"] = utc_iso(stop_t["t"])

    async with new_client() as client:
        await asyncio.gather(stopper(), *[user_loop(client, args.url, key, items, u, "failover", n_users, 1, t0, t0 + args.duration, recs)
                                          for u in range(n_users)])
    if args.restart_cmd:  # only after the whole window is over
        subprocess.run(args.restart_cmd, shell=True, check=False)
        timeline["restart_utc"] = utc_iso()
    dump_raw(raw, recs)
    raw.close()
    s = stop_t.get("t", t0 + args.stop_at)
    b = {"errors_0_30": 0, "errors_30_40": 0, "errors_40_90": 0}
    for r in recs:
        if r["error"] is None:
            continue
        dt = r["_t0"] - t0  # windows are relative to the START of the run (central README), nominal stop_at
        if dt < args.stop_at:
            # started before the stop: belongs to [30,40) if it was still running when the group was stopped
            b["errors_30_40" if r["_t1"] >= s else "errors_0_30"] += 1
        elif dt < args.stop_at + 10:
            b["errors_30_40"] += 1
        else:
            b["errors_40_90"] += 1
    (out / "failover_timeline.json").write_text(json.dumps(timeline, indent=2))
    return {"n_users": n_users, **b, "pass": b["errors_40_90"] == 0}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", choices=["c1", "c2", "c3", "failover"], required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--hidden-dir", default="/root/hidden_eval")
    ap.add_argument("--manifest", default="/root/hidden_eval/manifest.csv")
    ap.add_argument("--url", default=os.environ.get("DETECT_URL", "http://127.0.0.1:8080/detect"))
    ap.add_argument("--levels", default=",".join(map(str, LEVELS)))
    ap.add_argument("--warmup-s", type=float, default=10)
    ap.add_argument("--measure-s", type=float, default=60)
    ap.add_argument("--duration", type=float, default=90, help="failover window")
    ap.add_argument("--stop-at", type=float, default=30, help="failover: second at which the GPU 1 group is stopped")
    ap.add_argument("--stop-ports", default="8201,8202,8203,8204")
    ap.add_argument("--stop-cmd", default=None, help="default: python serve/stop_group.py --ports <stop-ports>")
    ap.add_argument("--stopped-upstreams", default="127.0.0.1:8201,127.0.0.1:8202,127.0.0.1:8203,127.0.0.1:8204")
    ap.add_argument("--restart-cmd", default=None, help="run AFTER the failover window to bring the group back (sets restart_utc)")
    ap.add_argument("--capacity-c3", type=int, default=None, help="failover: default read from summary.json")
    ap.add_argument("--n-users", type=int, default=None, help="rehearsal override of N_f")
    ap.add_argument("--limit-items", type=int, default=None, help="rehearsal only")
    args = ap.parse_args()
    args.levels = [int(x) for x in args.levels.split(",")]
    args.stop_cmd = args.stop_cmd or f'"{sys.executable}" "{AI_DIR / "serve" / "stop_group.py"}" --ports {args.stop_ports}'
    key = os.environ["AI_API_KEY"]
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    summary_path = out / "summary.json"
    summary = json.loads(summary_path.read_text()) if summary_path.exists() else {}
    summary["slo"] = {"p95_ms": SLO_P95_MS, "error_rate_pct": SLO_ERR_PCT}
    items = load_items(args.manifest, args.hidden_dir, args.limit_items)

    if args.config == "failover":
        cap = args.capacity_c3 if args.capacity_c3 is not None else summary.get("c3", {}).get("capacity", 0)
        n_users = args.n_users or max(1, math.floor(cap * 0.5))
        summary["failover"] = asyncio.run(run_failover(args, key, items, out, n_users))
    else:
        summary[args.config] = asyncio.run(run_levels(args, key, items, out, args.config))
    summary_path.write_text(json.dumps(summary, indent=2))
    print(json.dumps(summary.get(args.config), indent=2))


if __name__ == "__main__":
    main()
