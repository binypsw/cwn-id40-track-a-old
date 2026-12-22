#!/usr/bin/env python3
"""Kill every process LISTENING on the given ports (used for failover: the GPU 1 group, ports 8201-8204).

  python serve/stop_group.py --ports 8201,8202,8203,8204
Prints the pids it killed. Needs psutil (installed with ultralytics).
"""
import argparse
import sys

import psutil


def listening_pids(ports):
    pids = set()
    for c in psutil.net_connections(kind="tcp"):
        if c.status == psutil.CONN_LISTEN and c.laddr and c.laddr.port in ports and c.pid:
            pids.add(c.pid)
    return pids


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ports", required=True)
    a = ap.parse_args()
    ports = {int(p) for p in a.ports.split(",") if p.strip()}
    killed = []
    for pid in listening_pids(ports):
        try:
            psutil.Process(pid).kill()
            killed.append(pid)
        except psutil.Error as e:
            print(f"could not kill {pid}: {e}", file=sys.stderr)
    print("killed", sorted(killed))
    sys.exit(0 if killed else 1)


if __name__ == "__main__":
    main()
