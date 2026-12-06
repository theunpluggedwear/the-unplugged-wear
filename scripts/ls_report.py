"""Print one layout-shift run's per-page CLS table from report.json.

usage: python scripts/ls_report.py <label> [--shifts]
"""
import json
import os
import sys

sys.stdout.reconfigure(encoding="utf-8")

ROOT = os.environ.get("LS_ROOT", r"E:\Unplugged\the-unplugged-wear")


def load(label):
    p = os.path.join(ROOT, "out", "layout-shift", label, "report.json")
    return json.load(open(p, encoding="utf-8")), p


def table(label):
    r, _ = load(label)
    print(f"{r['app']} / {label} · {r['generatedAt']} · {r['network']}")
    print(f"{'page':<42}{'w':>6}{'CLS':>9}{'shifts':>8}{'postInput':>11}")
    for pg in r["pages"]:
        lbl = (pg["path"] + " [" + pg["flow"] + "]") if pg.get("flow") else pg["path"]
        print(f"{lbl:<42}{pg['width']:>5}{pg['cls']:>9.4f}{len(pg['shifts']):>8}"
              f"{len(pg.get('shiftsAfterInput') or []):>11}")
    bad = [pg for pg in r["pages"] if pg.get("error")]
    if bad:
        print("FAILED:", [(pg["path"], pg["width"], pg["error"][:70]) for pg in bad])
    return r


def detail(label):
    r, _ = load(label)
    for pg in r["pages"]:
        lbl = (pg["path"] + " [" + pg["flow"] + "]") if pg.get("flow") else pg["path"]
        if not pg["shifts"]:
            continue
        print(f"\n=== {lbl} @ {pg['width']}px · CLS {pg['cls']:.4f} · {len(pg['shifts'])} entries")
        for s in pg["shifts"]:
            print(f"  @{s['at']:>5}ms  value {s['value']:.4f}  afterInput={s['afterInput']}")
            for src in s["sources"]:
                print(f"     node: {src['node'][:78]}")
                print(f"       dx={src['dx']:>5} dy={src['dy']:>6}  {src['from']['w']}x{src['from']['h']}@{src['from']['x']},{src['from']['y']}"
                      f" -> {src['to']['w']}x{src['to']['h']}@{src['to']['x']},{src['to']['y']}")
        for s in (pg.get("shiftsAfterInput") or []):
            print(f"  [post-input] @{s['at']}ms value {s['value']:.4f}")
            for src in s["sources"]:
                print(f"     {src['node'][:78]}  dy={src['dy']}")


if __name__ == "__main__":
    label = sys.argv[1] if len(sys.argv) > 1 else "baseline1"
    if "--shifts" in sys.argv:
        detail(label)
    else:
        table(label)