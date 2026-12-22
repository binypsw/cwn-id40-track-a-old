#!/usr/bin/env python3
"""Render nginx.conf.template. Real run: --upstream-host 127.0.0.1 --listen 8080 (defaults).

  python render_nginx.py --ports 8101,8102,8103,8104,8201,8202,8203,8204 --run-dir /root/run \
      --access-log /root/hw/results/serving/nginx_access.log --error-log /root/hw/results/serving/nginx_error.log \
      --key-inc /root/run/nginx_key.inc --out /root/run/nginx.live.conf
Rehearsal in Docker: --upstream-host host.docker.internal --listen 8080 (container side) and --ports 18101,18201.
"""
import argparse
from pathlib import Path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ports", required=True, help="comma separated upstream ports")
    ap.add_argument("--upstream-host", default="127.0.0.1")
    ap.add_argument("--listen", default="8080")
    ap.add_argument("--run-dir", required=True)
    ap.add_argument("--access-log", required=True)
    ap.add_argument("--error-log", required=True)
    ap.add_argument("--key-inc", required=True, help="path of the include file with the auth map (or a literal placeholder for the committed copy)")
    ap.add_argument("--max-fails", type=int, default=1)
    ap.add_argument("--fail-timeout", default="10s")
    ap.add_argument("--out", required=True)
    ap.add_argument("--template", default=str(Path(__file__).with_name("nginx.conf.template")))
    a = ap.parse_args()
    if a.upstream_host != "127.0.0.1":
        print(f"WARNING: upstream host {a.upstream_host} != 127.0.0.1 - fine for a rehearsal, FAIL for K8 in the real run")
    ups = "\n".join(f"        server {a.upstream_host}:{p.strip()} max_fails={a.max_fails} fail_timeout={a.fail_timeout};"
                    for p in a.ports.split(",") if p.strip())
    text = Path(a.template).read_text()
    for k, v in {"@RUN_DIR@": a.run_dir, "@ERROR_LOG@": a.error_log, "@ACCESS_LOG@": a.access_log, "@KEY_INC@": a.key_inc,
                 "@LISTEN@": a.listen, "@UPSTREAMS@": ups}.items():
        text = text.replace(k, v)
    with open(a.out, "w", encoding="utf-8", newline="\n") as f:  # LF only (a CR inside a directive breaks nginx)
        f.write(text)
    print(f"wrote {a.out} ({len(ups.splitlines())} upstreams)")


if __name__ == "__main__":
    main()
