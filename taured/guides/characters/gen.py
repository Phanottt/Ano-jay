"""Generate Sculta-Pipe scripts for the Tiny Plots base cast.

Z-up, metres, figure faces -Y (Sculta's front view). Each character is a dict of
proportions; build() turns it into named parts so `--scene` exports one GLB
node per part (skin, hair, coat, trousers, shoes ...). Run:
  python3 gen.py OUTDIR      -> OUTDIR/<id>.sculta  + OUTDIR/lineup.sculta
"""
import json, math, os, sys

def c3(rgb):
    return "(%.3f,%.3f,%.3f)" % tuple(rgb)

# Tiny Plots palette (linear-ish 0..1). Muted, navy-led; amber is reserved for lamps.
PAL = {
    "ink": (0.06, 0.07, 0.10),
    "navy": (0.13, 0.17, 0.27),
    "slate": (0.27, 0.31, 0.38),
    "charcoal": (0.18, 0.18, 0.20),
    "stone": (0.55, 0.53, 0.49),
    "oat": (0.70, 0.65, 0.56),
    "rust": (0.45, 0.25, 0.18),
    "olive": (0.33, 0.35, 0.25),
    "teal": (0.16, 0.30, 0.32),
    "plum": (0.30, 0.20, 0.28),
    "white": (0.86, 0.85, 0.82),
    "shoe": (0.08, 0.07, 0.07),
    "skin1": (0.93, 0.78, 0.67), "skin2": (0.82, 0.64, 0.50),
    "skin3": (0.62, 0.44, 0.31), "skin4": (0.40, 0.27, 0.19),
    "hair_black": (0.06, 0.05, 0.05), "hair_brown": (0.24, 0.16, 0.10),
    "hair_grey": (0.62, 0.62, 0.62), "hair_auburn": (0.36, 0.17, 0.10),
}

BASE = dict(
    H=1.78, head_r=0.118, sh_w=0.205, hip_w=0.165, chest=0.19, waist=0.165,
    depth=0.62, leg_r=(0.05, 0.085), arm_r=(0.032, 0.05), stoop=0.0,
    skin="skin2", hair="hair_brown", hair_style="short", top="navy", legs="charcoal",
    shoes="shoe", coat=None, skirt=None, hat=None, glasses=False, cane=False,
    belt=None, collar="white", tie=None, brow_tilt=3,
)

CAST = [
    dict(id="man_average", name="Man, average build", H=1.78, skin="skin2",
         hair="hair_brown", top="navy", legs="charcoal", tie="ink"),
    dict(id="woman_average", name="Woman, average build", H=1.68, head_r=0.114,
         sh_w=0.18, hip_w=0.17, chest=0.175, waist=0.14, skin="skin3",
         hair="hair_black", hair_style="long", top="teal", legs="charcoal",
         skirt=dict(color="slate", top=0.62, bottom=0.30, r=0.24), collar=None),
    dict(id="man_tall_thin", name="Man, tall and thin", H=1.96, head_r=0.116,
         sh_w=0.2, hip_w=0.15, chest=0.165, waist=0.14, leg_r=(0.045, 0.075),
         arm_r=(0.028, 0.044), skin="skin1", hair="hair_black", top="charcoal",
         legs="ink", tie="ink", brow_tilt=5),
    dict(id="man_stout", name="Man, stout build", H=1.72, head_r=0.124,
         sh_w=0.23, hip_w=0.19, chest=0.24, waist=0.25, depth=0.75,
         leg_r=(0.058, 0.1), arm_r=(0.036, 0.058), skin="skin4",
         hair="hair_black", hair_style="crop", top="olive", legs="charcoal"),
    dict(id="woman_elder", name="Woman, elder", H=1.6, head_r=0.112, sh_w=0.17,
         hip_w=0.17, chest=0.18, waist=0.17, stoop=16, skin="skin1",
         hair="hair_grey", hair_style="bun", top="plum", legs="charcoal",
         skirt=dict(color="plum", top=0.66, bottom=0.22, r=0.25), collar=None,
         cane=True, glasses=True),
    dict(id="man_elder", name="Man, elder", H=1.7, head_r=0.118, sh_w=0.195,
         hip_w=0.165, chest=0.19, waist=0.19, stoop=18, skin="skin3",
         hair="hair_grey", hair_style="bald", top="stone", legs="slate",
         glasses=True, cane=True, tie="rust"),
    dict(id="teen", name="Teenager", H=1.58, head_r=0.112, sh_w=0.17,
         hip_w=0.145, chest=0.16, waist=0.14, leg_r=(0.044, 0.072),
         arm_r=(0.027, 0.042), skin="skin2", hair="hair_auburn",
         hair_style="crop", top="rust", legs="navy", collar=None),
    dict(id="child", name="Child", H=1.2, head_r=0.106, sh_w=0.13, hip_w=0.115,
         chest=0.13, waist=0.125, leg_r=(0.036, 0.055), arm_r=(0.022, 0.033),
         skin="skin4", hair="hair_black", hair_style="crop", top="oat",
         legs="navy", collar=None, brow_tilt=0),
    dict(id="uniformed", name="Uniformed (guard / officer / staff)", H=1.82,
         sh_w=0.215, chest=0.2, skin="skin1", hair="hair_brown",
         hair_style="crop", top="navy", legs="navy", tie="ink",
         belt="ink", hat="peaked"),
    dict(id="coat_and_hat", name="Long coat and hat", H=1.86, sh_w=0.21,
         skin="skin2", hair="hair_black", top="charcoal", legs="ink",
         coat=dict(color="slate", bottom=0.42), hat="brim", tie="ink"),
]


def proportions(c):
    """Engine-like stylised proportions, all from height H and head radius."""
    H, r = c["H"], c["head_r"]
    child = H < 1.35
    head_c = H - r * 1.05                       # head is a slightly tall sphere
    chin = head_c - r * 1.0
    sh_z = chin - (0.07 if not child else 0.045)
    crotch = H * (0.455 if not child else 0.43)
    return dict(head_c=head_c, chin=chin, sh_z=sh_z, crotch=crotch,
                waist_z=crotch + (sh_z - crotch) * 0.42)


def seg(name, a, b, r0, r1, color, segs=20):
    """Tapered limb from point a (radius r0) to point b (radius r1)."""
    dx, dy, dz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    L = math.sqrt(dx * dx + dy * dy + dz * dz)
    # cone runs along +Z from r0 to r1; tilt it onto a->b (rot is about centre)
    ry = math.degrees(math.atan2(dx, dz))
    rx = -math.degrees(math.atan2(dy, math.hypot(dx, dz)))
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    return (f'{name} = cone({r0:.4f},{r1:.4f},{L:.4f},segs={segs}) '
            f'| rot({rx:.2f},{ry:.2f},0) | move({m[0]:.4f},{m[1]:.4f},{m[2]:.4f}) '
            f'| mat("{color}", color={c3(PAL[color])})')


def joint(name, p, r, color):
    return (f'{name} = sphere({r:.4f},segs=20) | move({p[0]:.4f},{p[1]:.4f},{p[2]:.4f}) '
            f'| mat("{color}", color={c3(PAL[color])})')


def build(c, ox=0.0, pre=""):
    c = {**BASE, **c}
    P = proportions(c)
    r, d = c["head_r"], c["depth"]
    L = []
    add = L.append
    n = lambda s: pre + s
    lean = math.radians(c["stoop"])
    # stoop: everything above the waist leans forward (-Y) about the waist
    def up(x, y, z):
        piv = P["sh_z"] - 0.03       # forward head/neck posture, torso stays upright
        if z <= piv or not lean:
            return (x + ox, y, z)
        h = z - piv
        return (x + ox, y - h * math.sin(lean), piv + h * math.cos(lean))

    # ---------- legs and shoes
    lx = c["hip_w"] * 0.52
    ank = 0.075 if c["H"] > 1.35 else 0.06
    for s, side in ((1, "R"), (-1, "L")):
        add(seg(n(f"leg_{side}"), (s * lx * 0.92 + ox, 0, ank), (s * lx + ox, 0, P["crotch"] + 0.03),
                c["leg_r"][0], c["leg_r"][1], c["legs"]))
        add(f'{n("shoe_"+side)} = sphere(0.06,segs=20) | scale({0.8 if c["H"]>1.35 else 0.65:.2f},'
            f'{1.75 if c["H"]>1.35 else 1.4:.2f},0.62) | move({s*lx*0.92+ox:.4f},-0.035,0.037) '
            f'| mat("{c["shoes"]}", color={c3(PAL[c["shoes"]])})')

    # ---------- torso (lathe, squashed in depth), with optional stoop
    hip_r = c["hip_w"] + c["leg_r"][1] * 0.35
    prof = [(0.0, P["crotch"] - 0.01), (hip_r * 0.92, P["crotch"]),
            (hip_r, P["crotch"] + 0.08), (c["waist"], P["waist_z"]),
            (c["chest"], P["waist_z"] + (P["sh_z"] - P["waist_z"]) * 0.65),
            (c["sh_w"] * 0.95, P["sh_z"] - 0.035), (c["sh_w"] * 0.62, P["sh_z"] + 0.025),
            (0.0, P["sh_z"] + 0.035)]
    pts = ",".join(f"({a:.4f},{b:.4f})" for a, b in prof)
    tcol = c["top"]
    add(f'{n("torso")} = revolve([{pts}],segs=40) | scale(1,{d:.3f},1) '
        f'| mat("{tcol}", color={c3(PAL[tcol])})')
    add(f'{n("torso")} = {n("torso")} | move({ox:.4f},0,0)')

    if c["skirt"]:
        k = c["skirt"]
        add(f'{n("skirt")} = revolve([(0,{k["bottom"]*c["H"]/1.7:.4f}),({k["r"]:.4f},{k["bottom"]*c["H"]/1.7:.4f}),'
            f'({hip_r*1.07:.4f},{P["crotch"]+0.08:.4f}),({c["waist"]*1.04:.4f},{P["waist_z"]:.4f}),(0,{P["waist_z"]+0.01:.4f})],segs=40) '
            f'| scale(1,{d*1.04:.3f},1) | move({ox:.4f},0,0) | mat("{k["color"]}", color={c3(PAL[k["color"]])})')
    if c["coat"]:
        k = c["coat"]
        hem = k["bottom"]
        add(f'{n("coat")} = revolve([(0,{hem:.4f}),({hip_r*1.32:.4f},{hem:.4f}),({hip_r*1.12:.4f},{P["crotch"]:.4f}),'
            f'({c["waist"]*1.1:.4f},{P["waist_z"]:.4f}),({c["chest"]*1.08:.4f},{P["waist_z"]+(P["sh_z"]-P["waist_z"])*0.65:.4f}),'
            f'({c["sh_w"]*1.02:.4f},{P["sh_z"]-0.03:.4f}),({c["sh_w"]*0.68:.4f},{P["sh_z"]+0.03:.4f}),(0,{P["sh_z"]+0.04:.4f})],segs=40) '
            f'| scale(1,{d*1.12:.3f},1) | move({ox:.4f},0,0) | mat("{k["color"]}", color={c3(PAL[k["color"]])})')
        # turned-up collar
        add(f'{n("coat_collar")} = cone({0.075:.4f},{0.088:.4f},0.09,segs=24) | scale(1,0.85,1) '
            f'| move({ox:.4f},0.005,{P["sh_z"]+0.0:.4f}) | mat("{k["color"]}", color={c3(PAL[k["color"]])})')
    if c["belt"]:
        add(f'{n("belt")} = cyl({hip_r*1.0:.4f},0.04,segs=40) | scale(1,{d*1.04:.3f},1) '
            f'| move({ox:.4f},0,{P["crotch"]+0.09:.4f}) | mat("{c["belt"]}", color={c3(PAL[c["belt"]])})')

    # shirt collar + tie on the chest front
    fy = lambda z: -(c["chest"] * d) * 0.98
    if c["collar"]:
        cz = P["sh_z"] - 0.01
        add(f'{n("collar")} = cone(0.068,0.058,0.05,segs=24) | scale(1,0.9,1) | '
            f'move({up(0,0,cz)[0]:.4f},{up(0,0,cz)[1]:.4f},{up(0,0,cz)[2]:.4f}) '
            f'| mat("{c["collar"]}", color={c3(PAL[c["collar"]])})')
    if c["tie"] and not c["coat"]:
        z0, z1 = P["sh_z"] - 0.03, P["waist_z"] + 0.03
        zc = (z0 + z1) / 2
        p = up(0, 0, zc)
        add(f'{n("tie")} = box(0.045,0.012,{z0-z1:.4f}) | move({p[0]:.4f},{p[1]-c["chest"]*d*0.97:.4f},{p[2]:.4f}) '
            f'| mat("{c["tie"]}", color={c3(PAL[c["tie"]])})')

    # ---------- arms (slight A-pose, elbows soft)
    for s, side in ((1, "R"), (-1, "L")):
        sh = up(s * c["sh_w"] * 0.93, 0.0, P["sh_z"] - 0.045)
        ua = (P["sh_z"] - P["crotch"]) * 0.62
        el = (sh[0] + s * ua * math.sin(math.radians(9)), sh[1] + 0.01, sh[2] - ua * math.cos(math.radians(9)))
        fa = ua * 0.92
        wr = (el[0] + s * fa * math.sin(math.radians(5)), el[1] - 0.05, el[2] - fa * math.cos(math.radians(5)))
        armc = c["coat"]["color"] if c["coat"] else tcol
        add(joint(n(f"shoulder_{side}"), sh, c["arm_r"][1] * 1.08, armc))
        add(seg(n(f"upperarm_{side}"), el, sh, c["arm_r"][0] * 1.15, c["arm_r"][1], armc))
        add(joint(n(f"elbow_{side}"), el, c["arm_r"][0] * 1.15, armc))
        add(seg(n(f"forearm_{side}"), wr, el, c["arm_r"][0], c["arm_r"][0] * 1.15, armc))
        hr = c["arm_r"][0] * 1.25
        add(f'{n("hand_"+side)} = sphere({hr:.4f},segs=16) | scale(0.75,1,1.35) '
            f'| move({wr[0]:.4f},{wr[1]:.4f},{wr[2]-hr*0.9:.4f}) | mat("{c["skin"]}", color={c3(PAL[c["skin"]])})')
        if side == "R" and c["cane"]:
            hz = wr[2] - hr * 0.9
            add(f'{n("cane")} = cyl(0.011,{hz:.4f},segs=12) | move({wr[0]+0.02:.4f},{wr[1]-0.03:.4f},{hz/2:.4f}) '
                f'| mat("rust", color={c3(PAL["rust"])})')
            add(f'{n("cane_handle")} = torus(0.035,0.011,segs=24,rings=10) | rot(90,0,0) | cut(box(0.2,0.2,0.1), at=({0:.4f},0,-0.05)) '
                f'| move({wr[0]+0.02-0.035:.4f},{wr[1]-0.03:.4f},{hz:.4f}) | mat("rust", color={c3(PAL["rust"])})')

    # ---------- neck + head
    nk0, nk1 = up(0, 0, P["sh_z"] - 0.02), up(0, 0, P["chin"] + r * 0.35)
    add(seg(n("neck"), nk0, nk1, r * 0.42, r * 0.38, c["skin"]))
    hc = up(0, 0, P["head_c"])
    hx, hy, hz = hc
    skin = c3(PAL[c["skin"]])
    add(f'{n("head")} = sphere({r:.4f},segs=40) | scale(0.9,0.97,1.06) | move({hx:.4f},{hy:.4f},{hz:.4f}) | mat("{c["skin"]}", color={skin})')
    add(f'{n("jaw")} = sphere({r*0.78:.4f},segs=32) | scale(0.92,0.9,0.8) | move({hx:.4f},{hy-r*0.12:.4f},{hz-r*0.42:.4f}) | mat("{c["skin"]}", color={skin})')
    add(f'{n("nose")} = sphere({r*0.15:.4f},segs=16) | scale(0.8,1,1.3) | move({hx:.4f},{hy-r*0.93:.4f},{hz-r*0.12:.4f}) | mat("{c["skin"]}", color={skin})')
    for s, side in ((1, "R"), (-1, "L")):
        add(f'{n("ear_"+side)} = sphere({r*0.2:.4f},segs=16) | scale(0.45,0.8,1.2) | move({hx+s*r*0.88:.4f},{hy+r*0.05:.4f},{hz-r*0.05:.4f}) | mat("{c["skin"]}", color={skin})')
        # eyes: small dark ovals, set back under a level brow (neutral, unsmiling)
        ex, ez = hx + s * r * 0.34, hz + r * 0.06
        ey = hy - r * 0.86
        add(f'{n("eye_"+side)} = sphere({r*0.085:.4f},segs=14) | scale(1,0.6,1.15) | move({ex:.4f},{ey:.4f},{ez:.4f}) | mat("ink", color={c3(PAL["ink"])})')
        brow = PAL[c["hair"]] if c["hair_style"] != "bald" else PAL["hair_grey"]
        add(f'{n("brow_"+side)} = box({r*0.36:.4f},{r*0.07:.4f},{r*0.07:.4f}) | rot(0,{-s*c["brow_tilt"]},0) '
            f'| move({ex+s*r*0.02:.4f},{ey-r*0.04:.4f},{ez+r*0.2:.4f}) | mat("brow", color={c3(brow)})')
        if c["glasses"]:
            add(f'{n("lens_"+side)} = torus({r*0.17:.4f},{r*0.022:.4f},segs=24,rings=8) | rot(90,0,0) | move({ex:.4f},{ey-r*0.1:.4f},{ez:.4f}) | mat("ink", color={c3(PAL["ink"])})')
    if c["glasses"]:
        add(f'{n("bridge")} = box({r*0.3:.4f},{r*0.03:.4f},{r*0.03:.4f}) | move({hx:.4f},{hy-r*0.97:.4f},{hz+r*0.06:.4f}) | mat("ink", color={c3(PAL["ink"])})')
    # flat, straight mouth line
    add(f'{n("mouth")} = box({r*0.32:.4f},{r*0.04:.4f},{r*0.035:.4f}) | move({hx:.4f},{hy-r*0.86:.4f},{hz-r*0.42:.4f}) | mat("lip", color={c3([v*0.72 for v in PAL[c["skin"]]])})')

    # ---------- hair
    hcol = c3(PAL[c["hair"]])
    hs = c["hair_style"]
    hr_ = r * 1.07
    cap = (f'sphere({hr_:.4f},segs=40) | scale(0.92,1.0,1.04) | cut(box(0.6,0.6,0.4) | rot(-24,0,0), at=(0,{-0.0:.4f},{-0.2-r*0.12:.4f}))')
    if hs in ("short", "crop", "long", "bun"):
        thin = 1.0 if hs != "crop" else 0.985
        add(f'{n("hair")} = {cap} | scale({thin},{thin},{thin}) | cut(box(0.6,0.3,0.6), at=(0,{-0.15-r*0.62:.4f},{-0.3+r*0.62:.4f})) '
            f'| move({hx:.4f},{hy+r*0.02:.4f},{hz:.4f}) | mat("{c["hair"]}", color={hcol})')
    if hs == "long":
        add(f'{n("hair_back")} = sphere({r*1.06:.4f},segs=32) | scale(1.0,0.92,1.7) | cut(box(0.6,0.6,0.6), at=(0,-0.3+{r*0.05:.4f},0)) '
            f'| move({hx:.4f},{hy+r*0.04:.4f},{hz-r*0.7:.4f}) | mat("{c["hair"]}", color={hcol})')
    if hs == "bun":
        add(f'{n("hair_bun")} = sphere({r*0.42:.4f},segs=24) | move({hx:.4f},{hy+r*0.75:.4f},{hz+r*0.55:.4f}) | mat("{c["hair"]}", color={hcol})')
    if hs == "bald":
        add(f'{n("hair")} = sphere({hr_*0.995:.4f},segs=40) | scale(0.93,1.0,1.04) | cut(box(0.6,0.6,0.4), at=(0,0,{0.2+r*0.25:.4f})) '
            f'| cut(box(0.6,0.6,0.4), at=(0,0,{-0.2-r*0.3:.4f})) | cut(box(0.6,0.3,0.6), at=(0,{-0.15+r*0.15:.4f},0)) '
            f'| move({hx:.4f},{hy:.4f},{hz:.4f}) | mat("{c["hair"]}", color={hcol})')

    # ---------- hats
    if c["hat"] == "brim":
        hz2 = hz + r * 0.62
        add(f'{n("hat_brim")} = cyl({r*1.55:.4f},{r*0.07:.4f},segs=40) | scale(1,1.08,1) | move({hx:.4f},{hy:.4f},{hz2:.4f}) | mat("ink", color={c3(PAL["ink"])})')
        add(f'{n("hat_crown")} = cone({r*1.02:.4f},{r*0.9:.4f},{r*0.85:.4f},segs=40) | scale(1,1.1,1) | cut(box({r*0.5:.4f},{r*3:.4f},{r*0.3:.4f}), at=(0,0,{r*0.85:.4f})) '
            f'| move({hx:.4f},{hy:.4f},{hz2+r*0.42:.4f}) | mat("ink", color={c3(PAL["ink"])})')
        add(f'{n("hat_band")} = cyl({r*1.03:.4f},{r*0.16:.4f},segs=40) | scale(1,1.1,1) | move({hx:.4f},{hy:.4f},{hz2+r*0.13:.4f}) | mat("charcoal", color={c3(PAL["charcoal"])})')
    if c["hat"] == "peaked":
        hz2 = hz + r * 0.55
        add(f'{n("cap_crown")} = cone({r*1.0:.4f},{r*1.18:.4f},{r*0.55:.4f},segs=40) | move({hx:.4f},{hy+r*0.03:.4f},{hz2+r*0.27:.4f}) | mat("{c["top"]}", color={c3(PAL[c["top"]])})')
        add(f'{n("cap_band")} = cyl({r*1.02:.4f},{r*0.2:.4f},segs=40) | move({hx:.4f},{hy+r*0.03:.4f},{hz2+r*0.05:.4f}) | mat("ink", color={c3(PAL["ink"])})')
        add(f'{n("cap_peak")} = cyl({r*0.7:.4f},{r*0.05:.4f},segs=32) | scale(1,0.62,1) | cut(box({r*2:.4f},{r*2:.4f},{r*0.3:.4f}), at=(0,{r*1.0:.4f},0)) '
            f'| rot(-12,0,0) | move({hx:.4f},{hy-r*0.92:.4f},{hz2-r*0.04:.4f}) | mat("ink", color={c3(PAL["ink"])})')
        add(f'{n("cap_badge")} = sphere({r*0.12:.4f},segs=12) | scale(1,0.4,1) | move({hx:.4f},{hy-r*1.07:.4f},{hz2+r*0.2:.4f}) | mat("stone", color={c3(PAL["stone"])})')
    return L, {**c, **{k: round(v, 3) for k, v in P.items()}}


def main(out):
    os.makedirs(out, exist_ok=True)
    meta = []
    for c in CAST:
        L, info = build(c)
        with open(os.path.join(out, c["id"] + ".sculta"), "w") as f:
            f.write(f'# Tiny Plots base cast: {info["name"]}  (H={info["H"]} m, faces -Y, Z-up)\n')
            f.write('# generated by gen.py — edit CAST there and re-run, do not hand-edit\nunits("m")\n')
            f.write("\n".join(L) + "\n")
        meta.append({k: info[k] for k in ("id", "name", "H", "head_r", "head_c", "chin", "sh_z", "crotch", "waist_z", "sh_w", "hip_w")})
    # lineup: everyone side by side, tallest at the left
    ox, L = 0.0, []
    for c in CAST:
        LL, _ = build(c, ox=ox, pre=c["id"] + "__")
        L += LL
        ox += 0.62
    with open(os.path.join(out, "lineup.sculta"), "w") as f:
        f.write('# Tiny Plots base cast — lineup (0.62 m spacing)\nunits("m")\n' + "\n".join(L) + "\n")
    json.dump(meta, open(os.path.join(out, "cast.json"), "w"), indent=1)
    print("wrote", len(CAST), "characters to", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "out")
