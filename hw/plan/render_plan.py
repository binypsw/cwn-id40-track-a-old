"""Render dag.png + gantt-plan.png from blocks.json (planned run only).

Usage:  python -I render_plan.py [plan_dir] [--title "..."]
Needs:  matplotlib. Thai font: Tahoma / Leelawadee UI / Segoe UI (Windows).
Estimate assumption (blocks.json has only size): S=30 min, M=60 min, L=120 min.
No secrets, no network.
"""
import json, os, sys
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
from matplotlib.patches import FancyBboxPatch, Patch

MIN = {"S": 30, "M": 60, "L": 120}
CRIT = "#d62728"
for f in (r"C:\Windows\Fonts\tahoma.ttf", r"C:\Windows\Fonts\LeelawUI.ttf", r"C:\Windows\Fonts\segoeui.ttf"):
    if os.path.exists(f):
        fm.fontManager.addfont(f)
        plt.rcParams["font.family"] = fm.FontProperties(fname=f).get_name()
        break


def schedule(blocks):
    by = {b["id"]: b for b in blocks}
    ids = list(by)
    assert len(ids) == len(set(ids)), "duplicate ids"
    for b in blocks:
        for d in b["depends_on"]:
            assert d in by, f"{b['id']} -> unknown {d}"
    order, seen, tmp = [], set(), set()

    def visit(i):
        assert i not in tmp, "cycle at " + i
        if i in seen:
            return
        tmp.add(i)
        for d in by[i]["depends_on"]:
            visit(d)
        tmp.discard(i)
        seen.add(i)
        order.append(i)

    for i in ids:
        visit(i)
    es, ef, layer = {}, {}, {}
    for i in order:
        ds = by[i]["depends_on"]
        es[i] = max([ef[d] for d in ds], default=0)
        ef[i] = es[i] + MIN[by[i]["size"]]
        layer[i] = max([layer[d] + 1 for d in ds], default=0)
    end = max(ef.values())
    # latest finish / slack
    lf = {i: end for i in ids}
    for i in reversed(order):
        for d in by[i]["depends_on"]:
            lf[d] = min(lf[d], lf[i] - MIN[by[i]["size"]])
    slack = {i: lf[i] - ef[i] for i in ids}
    crit = {i for i in ids if slack[i] == 0}
    return by, order, es, ef, layer, slack, crit, end


def wrap(t, n):
    out, line = [], ""
    for w in t.split(" "):
        while len(w) > n:  # Thai has few spaces: hard-split
            if line:
                out.append(line); line = ""
            out.append(w[:n]); w = w[n:]
        if len(line) + len(w) + (1 if line else 0) <= n:
            line = (line + " " + w).strip()
        else:
            out.append(line); line = w
    if line:
        out.append(line)
    return out


def hm(m):
    return f"{m // 60}:{m % 60:02d}"


def draw_dag(blocks, path, name):
    by, order, es, ef, layer, slack, crit, end = schedule(blocks)
    cols = {}
    for i in by:
        cols.setdefault(layer[i], []).append(i)
    W, H, gx, gy = 4.2, 2.5, 5.4, 3.0
    nmax = max(len(v) for v in cols.values())
    pos = {}
    for l in sorted(cols):
        v = cols[l]
        if l == 0:
            v = sorted(v)
        else:
            v = sorted(v, key=lambda i: (sum(pos[d][1] for d in by[i]["depends_on"]) / len(by[i]["depends_on"]), i))
        for k, i in enumerate(v):
            pos[i] = (l * gx, ((nmax - len(v)) / 2 + k) * gy)
    fig_w = (len(cols) - 1) * gx + W + 1
    fig_h = (nmax - 1) * gy + H + 2.2
    fig, ax = plt.subplots(figsize=(fig_w * 0.78, fig_h * 0.78), dpi=100)
    ax.set_xlim(-W / 2 - 0.3, (len(cols) - 1) * gx + W / 2 + 0.3); ax.set_ylim(-H / 2 - 1.3, (nmax - 1) * gy + H / 2 + 0.6)
    ax.axis("off")
    for i, b in by.items():
        for d in b["depends_on"]:
            x0, y0 = pos[d]; x1, y1 = pos[i]
            c = i in crit and d in crit and ef[d] == es[i]
            ax.annotate("", xy=(x1 - W / 2, y1), xytext=(x0 + W / 2, y0),
                        arrowprops=dict(arrowstyle="-|>", color=CRIT if c else "#666",
                                        lw=3.2 if c else 1.4, connectionstyle=f"arc3,rad={0.06 if layer[i]-layer[d]==1 else (0.18 if pos[i][1] >= pos[d][1] else -0.18)}",
                                        shrinkA=0, shrinkB=0), zorder=1)
    for i, b in by.items():
        x, y = pos[i]
        c = i in crit
        face = "#fdecea" if c else ("#e8f3e8" if b.get("done") else "#ffffff")
        ax.add_patch(FancyBboxPatch((x - W / 2, y - H / 2), W, H, boxstyle="round,pad=0.02,rounding_size=0.15",
                                    fc=face, ec=CRIT if c else "#444", lw=3 if c else 1.4, zorder=2))
        lines = wrap(b["title"], 26)[:3]
        ax.text(x, y + H / 2 - 0.2, f"{i} · {b['size']} · {MIN[b['size']]}น.", ha="center", va="top",
                fontsize=12, fontweight="bold", zorder=3)
        ax.text(x, y + 0.45, "\n".join(lines), ha="center", va="top", fontsize=9.5, zorder=3, linespacing=1.25)
        ax.text(x, y - H / 2 + 0.2, f"skill: {b['skill']}", ha="center", va="bottom", fontsize=9,
                color="#1f4e9c", zorder=3, style="italic")
    ax.set_title(f"DAG ของแผน — {name}  ·  critical path = {hm(end)} ชม. (ตัวแดง)", fontsize=18, fontweight="bold", y=0.99)
    ax.legend(handles=[Patch(fc="#fdecea", ec=CRIT, lw=2, label="บล็อกบน critical path (slack 0)"),
                       Patch(fc="#e8f3e8", ec="#444", label="done=true (ทำแล้วในรอบ build)"),
                       Patch(fc="#fff", ec="#444", label="ยังไม่ทำ")],
              loc="lower center", fontsize=11, frameon=True, ncol=3, bbox_to_anchor=(0.5, -0.01))
    fig.savefig(path, bbox_inches="tight", dpi=100)
    plt.close(fig)


def draw_gantt(blocks, path, name):
    by, order, es, ef, layer, slack, crit, end = schedule(blocks)
    rows = sorted(by, key=lambda i: (es[i], i))
    fig, ax = plt.subplots(figsize=(18, 0.62 * len(rows) + 2.6), dpi=100)
    for r, i in enumerate(rows):
        c = i in crit
        ax.barh(r, ef[i] - es[i], left=es[i], height=0.62,
                color=CRIT if c else ("#9ec5a0" if by[i].get("done") else "#7fa8d6"),
                edgecolor="#222", lw=1.2, hatch=None if by[i].get("done") else "//" if not c else None, zorder=3)
        ax.text((es[i] + ef[i]) / 2, r, f"{hm(es[i])}–{hm(ef[i])}", ha="center", va="center", fontsize=9,
                color="white" if c else "black", zorder=4, fontweight="bold",
                bbox=None if c else dict(fc="white", ec="none", alpha=0.8, pad=1))
        if slack[i]:
            ax.plot([ef[i], ef[i] + slack[i]], [r, r], color="#888", lw=1.5, ls=":", zorder=2)
    ax.set_yticks(range(len(rows)))
    ax.set_yticklabels([f"{i} · {by[i]['skill'].split(':')[-1]} · " + (wrap(by[i]['title'], 34)[0] + "…" if len(by[i]['title']) > 34 else by[i]['title'])
                        for i in rows], fontsize=9.5)
    for t, i in zip(ax.get_yticklabels(), rows):
        if i in crit:
            t.set_color(CRIT); t.set_fontweight("bold")
    ax.invert_yaxis()
    ticks = list(range(0, end + 1, 30))
    ax.set_xticks(ticks); ax.set_xticklabels([hm(t) for t in ticks], fontsize=10)
    ax.set_xlim(0, end + 20)
    ax.set_xlabel("เวลาสะสมจากเริ่มงาน (ชม.:นาที) · สมมติ S=30 น. M=60 น. L=120 น. · เส้นประ = slack", fontsize=11)
    ax.grid(axis="x", color="#ccc", zorder=0)
    ax.set_title(f"Gantt แผน — {name} · รวม {hm(end)} ชม. · แดง = critical path", fontsize=16, fontweight="bold")
    ax.legend(handles=[Patch(fc=CRIT, ec="#222", label="critical path"),
                       Patch(fc="#9ec5a0", ec="#222", label="done=true"),
                       Patch(fc="#7fa8d6", ec="#222", hatch="//", label="ยังไม่ทำ (slack > 0)")],
              loc="upper right", fontsize=10)
    fig.tight_layout()
    fig.savefig(path, dpi=100)
    plt.close(fig)


if __name__ == "__main__":
    d = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else os.path.dirname(os.path.abspath(__file__))
    name = sys.argv[sys.argv.index("--title") + 1] if "--title" in sys.argv else os.path.basename(d)
    blocks = json.load(open(os.path.join(d, "blocks.json"), encoding="utf-8"))
    by, order, es, ef, layer, slack, crit, end = schedule(blocks)
    print("n =", len(blocks), "skills =", len({b['skill'] for b in blocks}), "end =", hm(end))
    print("critical:", " ".join(i for i in order if i in crit))
    for i in order:
        print(i, by[i]["size"], hm(es[i]), hm(ef[i]), "slack", slack[i])
    draw_dag(blocks, os.path.join(d, "dag.png"), name)
    draw_gantt(blocks, os.path.join(d, "gantt-plan.png"), name)
