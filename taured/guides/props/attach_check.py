"""Attachment check: every part of a prop must touch the rest (bbox gap <= TOL), and the whole must reach the floor
unless it hangs on a wall or ceiling. Usage: python3 attach_check.py <path to sculta-3d/bin/sculta.mjs> <file.sculta>...
Prints each loose part with its nearest neighbour and the gap; last line: "files with loose parts: N"."""
import json, os, subprocess, sys, tempfile
TOL = 0.003
WALL = {"wall_clock", "picture_frame", "ceiling_lamp", "window", "torch_sconce", "banner", "chalkboard", "evidence_board", "blinds_window", "bare_bulb"}
def gap(a, b):
    return max(max(a[0][k] - b[1][k], b[0][k] - a[1][k]) for k in range(3))
bad = 0
for f in sys.argv[2:]:
    pid = f.rsplit("/", 1)[-1][:-7]
    cmd = ["node", sys.argv[1]] if os.path.exists(sys.argv[1]) else ["npx", "-y", "-p", "sculta-3d", "sculta"]
    j = json.loads(subprocess.run(cmd + ["eval", "--scene", "--json", "--out", os.path.join(tempfile.gettempdir(), "attach_check.glb"), f], capture_output=True, text=True).stdout)
    P = {n: (v["bbox_min"], v["bbox_max"]) for n, v in j["parts"].items()}
    names = list(P); par = {n: n for n in names + ["FLOOR"]}
    def find(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    for i, a in enumerate(names):
        if P[a][0][2] <= TOL and pid not in WALL: par[find(a)] = find("FLOOR")
        for b in names[i + 1:]:
            if gap(P[a], P[b]) <= TOL: par[find(a)] = find(b)
    roots = {}
    for n in names: roots.setdefault(find(n), []).append(n)
    main = find("FLOOR") if pid not in WALL else max(roots, key=lambda r: len(roots[r]))
    loose = [ns for r, ns in roots.items() if r != main]
    if pid not in WALL and main not in roots: loose = list(roots.values())
    if loose:
        bad += 1
        for ns in loose:
            near = min(((gap(P[ns[0]], P[m]), m) for m in names if m not in ns), default=(0, "-"))
            print(f"{pid}: LOOSE {ns[:6]}{'...' if len(ns) > 6 else ''}  nearest {near[1]} gap {near[0]*1000:.1f} mm")
print("files with loose parts:", bad)
