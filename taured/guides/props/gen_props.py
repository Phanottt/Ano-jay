"""Tiny Plots props and places, written as Sculta-Pipe scripts.

Sculta is for THINGS AND PLACES only (characters are always the engine's own Person3D, cast3d.ts).
Z-up, metres, origin on the floor at the centre of the footprint, front faces -Y (Sculta's front view).
Every prop is a Python builder that emits named parts through a Builder, so the same prop can be placed
(moved and turned in 90-degree-ish steps) inside a place script. Material names carry the role:
  *glow*  -> lamplight (the only amber in the film: emissive in the engine)
  glass   -> see-through
Run:  python3 gen_props.py src   -> src/props/<id>.sculta, src/places/<id>.sculta, src/index.json
"""
import json, math, os, sys

PAL = {  # display colours (sRGB 0..1), muted and navy-led like the films
    "wood": (0.52, 0.38, 0.27), "wood_dark": (0.36, 0.26, 0.19), "wood_light": (0.70, 0.56, 0.40),
    "paint_cream": (0.82, 0.78, 0.68), "paint_sage": (0.50, 0.56, 0.48), "paint_blue": (0.30, 0.38, 0.50),
    "wall": (0.70, 0.66, 0.58), "wall_blue": (0.40, 0.46, 0.56), "floor": (0.54, 0.43, 0.32), "skirting": (0.36, 0.29, 0.23),
    "iron": (0.16, 0.17, 0.20), "steel": (0.52, 0.55, 0.60), "brass": (0.62, 0.52, 0.30),
    "fabric_red": (0.48, 0.20, 0.18), "fabric_navy": (0.18, 0.23, 0.36), "fabric_green": (0.26, 0.36, 0.28),
    "linen": (0.86, 0.85, 0.80), "leather": (0.36, 0.22, 0.15), "paper": (0.90, 0.88, 0.82),
    "lamp_shade": (0.20, 0.38, 0.30), "lamp_glow": (1.00, 0.76, 0.38), "glass": (0.62, 0.74, 0.82),
    "stone": (0.56, 0.55, 0.52), "brick": (0.52, 0.30, 0.24), "brick_dark": (0.38, 0.22, 0.18),
    "roof": (0.24, 0.26, 0.30), "asphalt": (0.20, 0.21, 0.24), "kerb": (0.62, 0.61, 0.58), "pavement": (0.48, 0.48, 0.47),
    "grass": (0.30, 0.42, 0.27), "path": (0.62, 0.56, 0.45), "bark": (0.30, 0.22, 0.16),
    "leaf": (0.24, 0.40, 0.25), "leaf_dark": (0.18, 0.31, 0.20), "car_body": (0.24, 0.32, 0.40), "rubber": (0.09, 0.09, 0.10),
    "chrome": (0.76, 0.78, 0.80), "sign_white": (0.88, 0.88, 0.85), "red": (0.62, 0.18, 0.16), "ink": (0.06, 0.07, 0.10),
    "book1": (0.50, 0.20, 0.18), "book2": (0.20, 0.30, 0.45), "book3": (0.30, 0.42, 0.30), "book4": (0.66, 0.56, 0.36),
    "book5": (0.36, 0.26, 0.40), "book6": (0.20, 0.20, 0.22),
}


def c3(c):
    return "(%.3f,%.3f,%.3f)" % PAL[c]


class B:
    """Emits parts. Each part is built centred on the origin, then turned by the builder's yaw and moved."""
    def __init__(self, lines=None, pre="", ox=0.0, oy=0.0, oz=0.0, yaw=0.0, used=None):
        self.lines = [] if lines is None else lines
        self.pre, self.ox, self.oy, self.oz, self.yaw = pre, ox, oy, oz, yaw
        self.used = {} if used is None else used

    def sub(self, pre, x=0.0, y=0.0, z=0.0, yaw=0.0):
        wx, wy = self.world(x, y)
        return B(self.lines, self.pre + pre, wx, wy, self.oz + z, self.yaw + yaw, self.used)

    def world(self, x, y):
        a = math.radians(self.yaw)
        return (self.ox + x * math.cos(a) - y * math.sin(a), self.oy + x * math.sin(a) + y * math.cos(a))

    def p(self, name, expr, at=(0, 0, 0), mat="wood", ops=""):
        n = self.pre + name
        k = self.used.get(n, 0); self.used[n] = k + 1
        if k: n = f"{n}_{k}"
        wx, wy = self.world(at[0], at[1])
        rot = f" | rot(0,0,{self.yaw:.2f})" if abs(self.yaw) > 1e-6 else ""
        o = f" | {ops}" if ops else ""
        self.lines.append(f'{n} = {expr}{o}{rot} | move({wx:.4f},{wy:.4f},{self.oz + at[2]:.4f}) | mat("{mat}", color={c3(mat)})')

    def box(self, name, sx, sy, sz, at, mat, ops=""):
        self.p(name, f"box({sx:.4f},{sy:.4f},{sz:.4f})", at, mat, ops)


# ----------------------------------------------------------------------------------- props
def chair(b):
    b.box("seat", 0.44, 0.42, 0.04, (0, 0, 0.45), "wood")
    for x in (-0.19, 0.19):
        for y in (-0.18, 0.18):
            b.box("leg", 0.04, 0.04, 0.43, (x, y, 0.215), "wood_dark")
        b.box("back_post", 0.04, 0.04, 0.5, (x, 0.18, 0.72), "wood_dark")
    b.box("back_rail", 0.42, 0.03, 0.08, (0, 0.18, 0.93), "wood")
    for x in (-0.1, 0, 0.1):
        b.box("back_slat", 0.04, 0.02, 0.43, (x, 0.18, 0.68), "wood")
    b.box("stretcher", 0.36, 0.025, 0.025, (0, 0, 0.2), "wood_dark")
    for x in (-0.19, 0.19):
        b.box("side_stretcher", 0.025, 0.34, 0.025, (x, 0, 0.2), "wood_dark")


def table(b, w=1.2, d=0.8):
    b.box("top", w, d, 0.04, (0, 0, 0.74), "wood_light")
    b.box("apron_f", w - 0.12, 0.02, 0.09, (0, -d / 2 + 0.06, 0.675), "wood")
    b.box("apron_b", w - 0.12, 0.02, 0.09, (0, d / 2 - 0.06, 0.675), "wood")
    for x in (-w / 2 + 0.06, w / 2 - 0.06):
        for y in (-d / 2 + 0.06, d / 2 - 0.06):
            b.box("leg", 0.06, 0.06, 0.72, (x, y, 0.36), "wood")


def desk(b):
    b.box("top", 1.4, 0.7, 0.04, (0, 0, 0.75), "wood")
    b.box("pedestal", 0.42, 0.64, 0.73, (-0.47, 0.02, 0.365), "wood_dark")
    for i, z in enumerate((0.6, 0.38, 0.16)):
        b.box("drawer", 0.38, 0.02, 0.19, (-0.47, -0.31, z), "wood")
        b.p("knob", "sphere(0.014,segs=12)", (-0.47, -0.33, z), "brass")
    b.box("side_panel", 0.03, 0.64, 0.73, (0.67, 0.02, 0.365), "wood_dark")
    b.box("modesty", 1.1, 0.02, 0.4, (0.1, 0.32, 0.5), "wood_dark")
    b.box("blotter", 0.5, 0.35, 0.006, (0.1, -0.05, 0.773), "fabric_green")


def desk_lamp(b):
    b.p("base", "cyl(0.08,0.025,segs=32)", (0, 0, 0.0125), "brass")
    b.p("stem", "cyl(0.011,0.34,segs=12)", (0, 0.02, 0.19), "brass")
    b.p("arm", "cyl(0.009,0.16,segs=12,axis=y)", (0, -0.06, 0.36), "brass")
    b.p("shade", "cone(0.13,0.05,0.11,segs=32) | shell(0.006,open_top=false)", (0, -0.14, 0.33), "lamp_shade")
    b.p("bulb", "sphere(0.035,segs=16)", (0, -0.14, 0.3), "lamp_glow")


def street_lamp(b):
    b.p("plinth", "cyl(0.16,0.35,segs=24)", (0, 0, 0.175), "iron")
    b.p("post", "cone(0.07,0.045,3.1,segs=20)", (0, 0, 1.9), "iron")
    b.p("collar", "torus(0.07,0.02,segs=24,rings=8)", (0, 0, 0.42), "iron")
    b.p("cap_ring", "cyl(0.1,0.05,segs=20)", (0, 0, 3.47), "iron")
    b.box("lantern_glow", 0.2, 0.2, 0.32, (0, 0, 3.66), "lamp_glow")
    for x in (-0.105, 0.105):
        for y in (-0.105, 0.105):
            b.box("lantern_bar", 0.02, 0.02, 0.34, (x, y, 3.66), "iron")
    b.p("lantern_roof", "cone(0.19,0.02,0.18,segs=4) | rot(0,0,45)", (0, 0, 3.91), "iron")
    b.p("finial", "sphere(0.03,segs=12)", (0, 0, 4.02), "iron")


def bench(b):
    for i, y in enumerate((-0.16, -0.04, 0.08)):
        b.box("seat_slat", 1.6, 0.1, 0.035, (0, y, 0.45), "wood")
    for i, z in enumerate((0.62, 0.76)):
        b.box("back_slat", 1.6, 0.03, 0.1, (0, 0.16, z), "wood")
    for x in (-0.7, 0.7):
        b.box("side_leg_f", 0.05, 0.05, 0.45, (x, -0.17, 0.225), "iron")
        b.box("side_leg_b", 0.05, 0.05, 0.84, (x, 0.19, 0.42), "iron")
        b.box("side_rail", 0.05, 0.41, 0.04, (x, 0.01, 0.415), "iron")
        b.box("arm", 0.06, 0.4, 0.04, (x, -0.02, 0.66), "iron")
        b.box("arm_post", 0.04, 0.04, 0.22, (x, -0.2, 0.56), "iron")


def bed(b):
    b.box("frame", 1.0, 2.0, 0.22, (0, 0, 0.25), "wood")
    for x in (-0.46, 0.46):
        for y in (-0.96, 0.96):
            b.box("leg", 0.06, 0.06, 0.16, (x, y, 0.08), "wood_dark")
    b.box("mattress", 0.94, 1.94, 0.18, (0, 0, 0.45), "linen")
    b.box("blanket", 0.98, 1.35, 0.05, (0, -0.3, 0.55), "fabric_navy")
    b.box("blanket_fold", 0.98, 0.18, 0.06, (0, 0.38, 0.56), "linen")
    b.p("pillow", "sphere(0.3,segs=24) | scale(1.15,0.55,0.25)", (0, 0.72, 0.6), "linen")
    b.box("headboard", 1.06, 0.06, 1.0, (0, 1.01, 0.5), "wood_dark")
    b.box("headboard_panel", 0.86, 0.02, 0.5, (0, 0.97, 0.7), "wood")
    b.box("footboard", 1.06, 0.06, 0.55, (0, -1.01, 0.275), "wood_dark")


def bookshelf(b):
    W, D, H = 0.9, 0.3, 1.8
    for x in (-W / 2, W / 2):
        b.box("side", 0.03, D, H, (x, 0, H / 2), "wood")
    b.box("back", W, 0.015, H, (0, D / 2 - 0.0075, H / 2), "wood_dark")
    shelves = [0.06, 0.42, 0.78, 1.14, 1.5, 1.785]
    for z in shelves:
        b.box("shelf", W - 0.03, D, 0.025, (0, 0, z), "wood")
    # books: a fixed pseudo-random run per shelf (no randomness at run time: the script must be deterministic)
    seq = [(0.035, 0.24, 1), (0.03, 0.27, 2), (0.045, 0.22, 3), (0.028, 0.26, 4), (0.04, 0.25, 5), (0.032, 0.23, 6),
           (0.05, 0.28, 2), (0.03, 0.21, 1), (0.038, 0.26, 3), (0.026, 0.24, 5), (0.044, 0.27, 4), (0.03, 0.22, 6)]
    k = 0
    for si, z in enumerate(shelves[:-1]):
        x = -W / 2 + 0.03 + (si % 3) * 0.02
        n = 14 - si * 2
        for j in range(n):
            w, h, c = seq[k % len(seq)]; k += 1
            if x + w > W / 2 - 0.04: break
            b.box("book", w, 0.2, h, (x + w / 2, -0.02, z + 0.0125 + h / 2), f"book{c}")
            x += w + 0.002
        if si % 2 == 0:   # a leaning book at the end of every other shelf
            b.box("book_lean", 0.035, 0.2, 0.25, (x + 0.08, -0.02, z + 0.13), "book4", ops="rot(0,18,0)")


def door(b, w=0.9, h=2.05, mat="paint_cream"):
    b.box("leaf", w, 0.045, h, (0, 0, h / 2), mat)
    for z in (0.55, 1.45):
        b.box("panel", w - 0.3, 0.012, 0.62, (0, -0.028, z), "paint_cream" if mat != "paint_cream" else "wall", )
    b.p("knob", "sphere(0.03,segs=14)", (w / 2 - 0.08, -0.06, 1.0), "brass")
    b.p("knob_rose", "cyl(0.035,0.012,segs=16,axis=y)", (w / 2 - 0.08, -0.03, 1.0), "brass")
    for x in (-w / 2 - 0.04, w / 2 + 0.04):
        b.box("jamb", 0.08, 0.14, h + 0.08, (x, 0, (h + 0.08) / 2), "wood_dark")
    b.box("head", w + 0.16, 0.14, 0.08, (0, 0, h + 0.04), "wood_dark")


def window(b, w=1.0, h=1.3, sill_z=0.9):
    z0 = sill_z
    for x in (-w / 2, w / 2):
        b.box("frame_side", 0.06, 0.12, h, (x, 0, z0 + h / 2), "paint_cream")
    for z in (z0, z0 + h):
        b.box("frame_rail", w + 0.06, 0.12, 0.06, (0, 0, z), "paint_cream")
    b.box("mullion", 0.04, 0.06, h, (0, 0, z0 + h / 2), "paint_cream")
    b.box("transom", w, 0.06, 0.04, (0, 0, z0 + h * 0.62), "paint_cream")
    b.box("glass", w - 0.04, 0.01, h - 0.04, (0, 0.01, z0 + h / 2), "glass")
    b.box("sill", w + 0.2, 0.2, 0.04, (0, -0.06, z0 - 0.04), "paint_cream")


def wall_clock(b):
    b.p("rim", "cyl(0.19,0.05,segs=40,axis=y)", (0, 0, 0), "wood_dark")
    b.p("face", "cyl(0.165,0.01,segs=40,axis=y)", (0, -0.026, 0), "paper")
    for i in range(12):
        a = i * 30
        r = 0.14
        L = 0.035 if i % 3 == 0 else 0.018
        b.box("tick", 0.008, 0.004, L, (r * math.sin(math.radians(a)), -0.032, r * math.cos(math.radians(a))), "ink", ops=f"rot(0,{a},0)")
    b.box("hand_hour", 0.012, 0.004, 0.08, (0.028, -0.036, 0.028), "ink", ops="rot(0,45,0)")
    b.box("hand_min", 0.008, 0.004, 0.12, (-0.05, -0.04, 0.02), "ink", ops="rot(0,-68,0)")
    b.p("pin", "sphere(0.01,segs=10)", (0, -0.042, 0), "brass")


def suitcase(b):
    b.box("body", 0.62, 0.2, 0.42, (0, 0, 0.21), "leather")
    b.box("seam", 0.63, 0.205, 0.015, (0, 0, 0.3), "wood_dark")
    for x in (-0.18, 0.18):
        b.box("strap", 0.04, 0.21, 0.43, (x, 0, 0.215), "wood_dark")
        b.box("clasp", 0.04, 0.012, 0.03, (x, -0.11, 0.3), "brass")
    b.p("handle", "torus(0.06,0.012,segs=20,rings=8) | rot(90,0,0) | cut(box(0.2,0.2,0.1), at=(0,0,-0.05))", (0, 0, 0.42), "wood_dark")
    for x in (-0.28, 0.28):
        b.p("foot", "sphere(0.015,segs=10)", (x, 0, 0.005), "brass")


def telephone(b):
    b.p("base", "box(0.2,0.22,0.08) | bevel(top_rim,0.02,segs=2)", (0, 0, 0.04), "iron")
    b.p("dial", "cyl(0.055,0.014,segs=32) | rot(-30,0,0)", (0, -0.045, 0.092), "steel")
    b.p("dial_hub", "cyl(0.02,0.02,segs=16) | rot(-30,0,0)", (0, -0.047, 0.1), "iron")
    for x in (-0.06, 0.06):
        b.box("cradle", 0.03, 0.05, 0.05, (x, 0.04, 0.1), "iron")
    b.p("handset", "cyl(0.014,0.2,segs=16,axis=x)", (0, 0.04, 0.155), "iron")
    for x in (-0.09, 0.09):
        b.p("earpiece", "cyl(0.026,0.03,segs=20)", (x, 0.04, 0.14), "iron")


def crate(b, s=0.6):
    b.box("body", s - 0.02, s - 0.02, s - 0.02, (0, 0, s / 2), "wood_light")
    for z in (0.04, s - 0.04):
        for y in (-s / 2, s / 2):
            b.box("board_x", s, 0.03, 0.07, (0, y, z), "wood")
        for x in (-s / 2, s / 2):
            b.box("board_y", 0.03, s, 0.07, (x, 0, z), "wood")
    for x in (-s / 2, s / 2):
        for y in (-s / 2, s / 2):
            b.box("corner", 0.06, 0.06, s, (x, y, s / 2), "wood")


def barrel(b):
    b.p("staves", "revolve([(0,0),(0.27,0),(0.31,0.2),(0.33,0.4),(0.31,0.6),(0.27,0.8),(0,0.8)],segs=24) | align(z,center,0)", (0, 0, 0.4), "wood")
    for z, r in ((0.08, 0.29), (0.25, 0.318), (0.55, 0.318), (0.72, 0.29)):
        b.p("hoop", f"torus({r:.3f},0.012,segs=32,rings=6)", (0, 0, z), "iron")


def tree(b, h=4.2):
    b.p("trunk", f"cone(0.16,0.09,{h * 0.55:.3f},segs=12)", (0, 0, h * 0.275), "bark")
    b.p("branch", "cone(0.05,0.02,0.7,segs=8) | rot(0,40,0)", (0.22, 0, h * 0.45), "bark")
    for (x, y, z, r, m) in ((0, 0, 0.78, 0.95, "leaf"), (0.45, 0.1, 0.66, 0.7, "leaf_dark"), (-0.42, -0.1, 0.68, 0.72, "leaf_dark"),
                            (0.05, 0.35, 0.62, 0.65, "leaf"), (0, -0.2, 0.92, 0.6, "leaf")):
        b.p("foliage", f"icosphere({r * h / 4.2:.3f},subdiv=1)", (x * h / 4.2, y * h / 4.2, z * h), m)


def bush(b):
    for (x, y, z, r, m) in ((0, 0, 0.32, 0.45, "leaf"), (0.38, 0.05, 0.25, 0.33, "leaf_dark"), (-0.35, 0.0, 0.24, 0.32, "leaf_dark")):
        b.p("leaves", f"icosphere({r:.3f},subdiv=1) | cut(box(2,2,1), at=(0,0,{-z - 0.5:.3f}))", (x, y, z), m)   # flat on the ground


def fence(b, L=2.4, n=10):
    for x in (-L / 2, L / 2):
        b.box("post", 0.09, 0.09, 1.1, (x, 0, 0.55), "paint_cream")
        b.p("post_cap", "cone(0.07,0.0,0.08,segs=4) | rot(0,0,45)", (x, 0, 1.14), "paint_cream")
    for z in (0.3, 0.8):
        b.box("rail", L, 0.04, 0.08, (0, 0.032, z), "paint_cream")
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        b.box("picket", 0.07, 0.025, 0.9, (x, -0.0, 0.47), "paint_cream")
        b.p("picket_tip", "cone(0.05,0.0,0.08,segs=4) | rot(0,0,45) | scale(1,0.36,1)", (x, 0, 0.96), "paint_cream")


def signpost(b):
    b.box("post", 0.08, 0.08, 2.6, (0, 0, 1.3), "wood_dark")
    b.p("finial", "cone(0.06,0,0.12,segs=4) | rot(0,0,45)", (0, 0, 2.66), "wood_dark")
    b.box("board_a", 0.8, 0.03, 0.18, (0.38, -0.054, 2.25), "sign_white")
    b.p("tip_a", "cone(0.1,0,0.12,segs=3) | rot(0,90,0) | scale(1,0.15,1)", (0.84, -0.054, 2.25), "sign_white")
    b.box("board_b", 0.7, 0.03, 0.18, (-0.33, -0.054, 1.95), "sign_white")
    b.p("tip_b", "cone(0.1,0,0.12,segs=3) | rot(0,-90,0) | scale(1,0.15,1)", (-0.74, -0.054, 1.95), "sign_white")
    for z, x, L in ((2.25, 0.36, 0.5), (1.95, -0.31, 0.42)):
        b.box("lettering", L, 0.006, 0.03, (x, -0.071, z), "ink")


def counter(b, L=2.4):
    b.box("body", L, 0.6, 0.98, (0, 0, 0.49), "wood")
    b.box("top", L + 0.08, 0.7, 0.05, (0, -0.02, 1.005), "wood_dark")
    n = 4
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        b.box("panel", L / n - 0.12, 0.012, 0.66, (x, -0.306, 0.5), "wood_light")
    b.box("plinth", L, 0.56, 0.1, (0, 0.02, 0.05), "wood_dark")
    for x in (-L / 2 + 0.05, L / 2 - 0.05):
        b.box("screen_post", 0.04, 0.04, 0.65, (x, 0.1, 1.35), "brass")
    b.box("screen_rail", L - 0.06, 0.04, 0.04, (0, 0.1, 1.66), "brass")
    b.box("screen_glass", L - 0.14, 0.01, 0.6, (0, 0.1, 1.34), "glass")
    b.box("bell_base", 0.08, 0.08, 0.01, (0.6, -0.15, 1.035), "brass")
    b.p("bell", "sphere(0.035,segs=14) | cut(box(0.1,0.1,0.05), at=(0,0,-0.025))", (0.6, -0.15, 1.04), "brass")


def car(b):
    # an old-fashioned saloon along X (front of the car = +X), sides face -Y and +Y
    b.p("body", "box(4.2,1.7,0.62) | bevel(top_rim,0.12,segs=2)", (0, 0, 0.62), "car_body")
    b.p("cabin", "box(2.2,1.5,0.62) | bevel(top_rim,0.18,segs=3)", (-0.25, 0, 1.22), "car_body")
    for y in (-0.751, 0.751):
        b.box("window_f", 0.9, 0.01, 0.42, (0.3, y, 1.24), "glass")
        b.box("window_b", 0.9, 0.01, 0.42, (-0.75, y, 1.24), "glass")
    b.box("windscreen", 0.01, 1.3, 0.44, (0.86, 0, 1.22), "glass", ops="rot(0,-18,0)")
    b.box("rear_screen", 0.01, 1.2, 0.4, (-1.36, 0, 1.22), "glass", ops="rot(0,18,0)")
    for x in (-1.35, 1.35):
        for y in (-0.8, 0.8):
            b.p("tyre", "cyl(0.34,0.22,segs=28,axis=y)", (x, y, 0.34), "rubber")
            b.p("hub", "cyl(0.15,0.24,segs=20,axis=y)", (x, y, 0.34), "chrome")
            b.p("arch", "cyl(0.42,0.1,segs=28,axis=y) | cut(box(1,0.2,0.5), at=(0,0,-0.25))", (x, y * 1.04, 0.5), "car_body")
    for x in (-2.12, 2.12):
        b.box("bumper", 0.08, 1.74, 0.12, (x, 0, 0.42), "chrome")
    for y in (-0.55, 0.55):
        b.p("headlamp", "cyl(0.1,0.06,segs=20,axis=x)", (2.12, y, 0.75), "lamp_glow")
        b.box("tail_lamp", 0.04, 0.12, 0.08, (-2.11, y, 0.75), "red")
    b.box("grille", 0.03, 0.6, 0.3, (2.11, 0, 0.66), "chrome")
    for y in (-0.851, 0.851):
        b.box("door_line", 0.01, 0.006, 0.6, (0.05, y, 0.85), "ink")
        b.box("handle", 0.12, 0.02, 0.025, (-0.05, y * 1.0118, 0.82), "chrome")


def post_box(b):
    b.p("body", "cyl(0.24,1.25,segs=32)", (0, 0, 0.625), "red")
    b.p("cap", "sphere(0.25,segs=32) | cut(box(0.6,0.6,0.3), at=(0,0,-0.15)) | scale(1,1,0.5)", (0, 0, 1.25), "red")
    b.box("slot", 0.15, 0.02, 0.03, (0, -0.233, 1.05), "ink")
    b.p("plinth", "cyl(0.27,0.08,segs=32)", (0, 0, 0.04), "ink")


def armchair(b):
    b.box("base", 0.82, 0.8, 0.28, (0, 0, 0.26), "fabric_red")
    b.box("cushion", 0.62, 0.66, 0.12, (0, -0.04, 0.46), "fabric_red")
    b.box("back", 0.82, 0.2, 0.62, (0, 0.3, 0.61), "fabric_red", ops="bevel(top_rim,0.06,segs=2)")
    for x in (-0.36, 0.36):
        b.box("arm", 0.14, 0.78, 0.28, (x, 0.0, 0.54), "fabric_red", ops="bevel(top_rim,0.05,segs=2)")
    for x in (-0.34, 0.34):
        for y in (-0.34, 0.34):
            b.p("foot", "cone(0.03,0.022,0.12,segs=10)", (x, y, 0.06), "wood_dark")


def wardrobe(b):
    b.box("body", 1.1, 0.58, 1.95, (0, 0, 1.0), "wood")
    b.box("cornice", 1.18, 0.64, 0.08, (0, 0, 2.0), "wood_dark")
    b.box("plinth", 1.14, 0.6, 0.1, (0, 0, 0.05), "wood_dark")
    for x in (-0.275, 0.275):
        b.box("door", 0.53, 0.02, 1.7, (x, -0.3, 1.02), "wood_light")
        b.box("door_panel", 0.38, 0.01, 1.3, (x, -0.315, 1.05), "wood")
        b.p("knob", "sphere(0.015,segs=10)", (x - 0.22 if x > 0 else x + 0.22, -0.322, 1.05), "brass")


def rug(b):
    b.box("rug", 2.0, 1.4, 0.012, (0, 0, 0.006), "fabric_navy")
    b.box("border", 1.8, 1.2, 0.014, (0, 0, 0.007), "fabric_red")
    b.box("field", 1.6, 1.0, 0.016, (0, 0, 0.008), "fabric_navy")


def picture_frame(b, w=0.6, h=0.45):
    b.box("frame", w, 0.03, h, (0, 0, 0), "wood_dark")
    b.box("mount", w - 0.08, 0.01, h - 0.08, (0, -0.016, 0), "paper")
    b.box("picture", w - 0.18, 0.01, h - 0.18, (0, -0.022, 0), "paint_blue")


def ceiling_lamp(b):
    b.p("rose", "cyl(0.06,0.02,segs=20)", (0, 0, 0.0), "brass")
    b.p("flex", "cyl(0.005,0.5,segs=8)", (0, 0, -0.26), "ink")
    b.p("shade", "cone(0.22,0.07,0.16,segs=32) | shell(0.006,open_top=false)", (0, 0, -0.56), "paint_cream")
    b.p("bulb", "sphere(0.045,segs=16)", (0, 0, -0.6), "lamp_glow")


PROPS = [
    # id, name, builder, group
    ("chair", "Chair", chair, "Furniture"), ("armchair", "Armchair", armchair, "Furniture"),
    ("table", "Table", table, "Furniture"), ("desk", "Desk with drawers", desk, "Furniture"),
    ("bed", "Single bed", bed, "Furniture"), ("wardrobe", "Wardrobe", wardrobe, "Furniture"),
    ("bookshelf", "Bookshelf with books", bookshelf, "Furniture"), ("counter", "Counter with glass screen", counter, "Furniture"),
    ("rug", "Rug", rug, "Furniture"),
    ("door", "Door with frame", door, "Building parts"), ("window", "Window with sill", window, "Building parts"),
    ("desk_lamp", "Desk lamp", desk_lamp, "Lamps"), ("ceiling_lamp", "Ceiling lamp", ceiling_lamp, "Lamps"),
    ("street_lamp", "Street lamp", street_lamp, "Lamps"),
    ("wall_clock", "Wall clock", wall_clock, "Small things"), ("picture_frame", "Picture frame", picture_frame, "Small things"),
    ("suitcase", "Suitcase", suitcase, "Small things"), ("telephone", "Telephone", telephone, "Small things"),
    ("crate", "Wooden crate", crate, "Outdoor"), ("barrel", "Barrel", barrel, "Outdoor"),
    ("bench", "Park bench", bench, "Outdoor"), ("fence", "Picket fence (2.4 m)", fence, "Outdoor"),
    ("signpost", "Signpost", signpost, "Outdoor"), ("post_box", "Post box", post_box, "Outdoor"),
    ("tree", "Tree", tree, "Nature"), ("bush", "Bush", bush, "Nature"),
    ("car", "Old saloon car", car, "Vehicles"),
]


# ----------------------------------------------------------------------------------- places
def room_shell(b, W=4.0, D=4.5, H=2.8, wall="wall", door_x=None, win_x=0.0, floor="floor"):
    """Floor and three walls (left, back, right; the front is open for the camera), a window hole in the back wall and a
    door hole in the right wall. Skirting and picture rail stand 8 mm off the wall (no two surfaces on one plane)."""
    t = 0.12
    b.box("floor", W + 2 * t, D + t, 0.06, (0, t / 2, -0.03), floor)
    # floorboards: thin darker lines, 1 mm proud
    for i in range(1, int(W / 0.25)):
        b.box("board_line", 0.008, D, 0.002, (-W / 2 + i * 0.25, 0, 0.001), "wood_dark")
    win_w, win_h, sill = 1.0, 1.3, 0.9
    b.p("wall_back", f"box({W + 2 * t:.3f},{t},{H}) | cut(box({win_w + 0.02:.3f},0.4,{win_h:.3f}), at=({win_x:.3f},0,{sill + win_h / 2 - H / 2:.3f}))",
        (0, D / 2 + t / 2, H / 2), wall)
    b.box("wall_left", t, D, H, (-W / 2 - t / 2, 0, H / 2), wall)
    dz = 2.05
    dx = 0.6 if door_x is None else door_x
    b.p("wall_right", f"box({t},{D:.3f},{H}) | cut(box(0.4,0.92,{dz + 0.02:.3f}), at=(0,{dx:.3f},{dz / 2 - H / 2 + 0.01:.3f}))",
        (W / 2 + t / 2, 0, H / 2), wall)
    # skirting and picture rail, offset 8 mm from each wall face
    o = 0.008
    for nm, sx, sy, at in (("skirting_back", W, 0.02, (0, D / 2 - 0.01 - o, 0.06)), ("skirting_left", 0.02, D - 0.04, (-W / 2 + 0.01 + o, 0, 0.06))):
        b.box(nm, sx, sy, 0.12, at, "skirting")
        b.box(nm.replace("skirting", "rail"), sx, sy, 0.04, (at[0], at[1], H - 0.35), "skirting")
    sub = b.sub("window_", win_x, D / 2 + t / 2 - 0.0, 0, 180)
    window(sub, win_w, win_h, sill)
    door(b.sub("door_", W / 2 + t / 2, dx, 0, 90), 0.9, dz, "paint_sage")
    return W, D, H


def place_bedroom(b):
    W, D, H = room_shell(b, wall="wall_blue")
    bed(b.sub("bed_", -0.95, 1.0, 0, 0))
    wardrobe(b.sub("wardrobe_", 1.35, 1.9, 0, 0))
    chair(b.sub("chair_", 1.2, -0.6, 0, 90))
    table(b.sub("table_", 1.55, -0.6, 0, 90), 0.8, 0.6)
    desk_lamp(b.sub("lamp_", 1.55, -0.45, 0.76, 0))
    rug(b.sub("rug_", -0.6, -0.4, 0, 0))
    picture_frame(b.sub("pic_", -W / 2 + 0.015, 0.2, 1.6, -90))
    wall_clock(b.sub("clock_", 0.8, D / 2 - 0.025, 2.05, 0))
    b.box("ceiling_beam", W, 0.14, 0.12, (0, 0, H + 0.06), "wall")
    ceiling_lamp(b.sub("light_", 0, 0, H, 0))


def place_office(b):
    W, D, H = room_shell(b, wall="wall", win_x=-0.7)
    desk(b.sub("desk_", -0.4, 0.9, 0, 180))
    chair(b.sub("chair_", -0.4, 1.45, 0, 180))
    chair(b.sub("visitor_", -0.6, 0.1, 0, 0))
    desk_lamp(b.sub("lamp_", -0.85, 0.75, 0.77, 180))
    telephone(b.sub("phone_", 0.05, 0.8, 0.77, 180))
    bookshelf(b.sub("shelf_", -W / 2 + 0.17, -0.2, 0, -90))
    bookshelf(b.sub("shelf2_", -W / 2 + 0.17, 0.75, 0, -90))
    armchair(b.sub("armchair_", 1.35, 1.6, 0, 180))
    crate(b.sub("files_", 1.6, -1.6, 0, 0), 0.45)
    wall_clock(b.sub("clock_", 0.9, D / 2 - 0.025, 2.05, 0))
    picture_frame(b.sub("pic_", -W / 2 + 0.015, 1.9, 1.6, -90), 0.5, 0.4)
    b.box("ceiling_beam", W, 0.14, 0.12, (0, 0.3, H + 0.06), "wall")
    ceiling_lamp(b.sub("light_", 0, 0.3, H, 0))


def building(b, W=6.0, D=5.0, H=7.5, mat="brick", door_at=0.0):
    b.box("block", W, D, H, (0, 0, H / 2), mat)
    b.box("cornice", W + 0.2, D + 0.2, 0.25, (0, 0, H + 0.12), "stone")
    b.box("roof", W, D, 0.3, (0, 0, H + 0.39), "roof", ops="bevel(top_rim,0.25,segs=1)")
    b.box("base_course", W + 0.04, D + 0.04, 0.5, (0, 0, 0.25), "stone")
    cols = int(W // 1.6)
    for fl, z in enumerate((3.2, 5.6)):
        for i in range(cols):
            x = -W / 2 + (i + 0.5) * W / cols
            b.box("win_reveal", 0.95, 0.04, 1.45, (x, -D / 2 - 0.015, z), "brick_dark")
            b.box("win_glass", 0.8, 0.02, 1.3, (x, -D / 2 - 0.03, z), "glass" if (i + fl) % 3 else "lamp_glow")
            b.box("win_bar", 0.04, 0.03, 1.3, (x, -D / 2 - 0.04, z), "paint_cream")
            b.box("win_sill", 1.05, 0.12, 0.06, (x, -D / 2 - 0.06, z - 0.7), "stone")
            b.box("win_lintel", 1.05, 0.06, 0.12, (x, -D / 2 - 0.03, z + 0.78), "stone")
    # ground floor: shop window and door
    b.box("shop_frame", W * 0.55, 0.06, 1.9, (-W * 0.18, -D / 2 - 0.03, 1.55), "wood_dark")
    b.box("shop_glass", W * 0.55 - 0.16, 0.02, 1.7, (-W * 0.18, -D / 2 - 0.065, 1.5), "lamp_glow")
    b.box("fascia", W * 0.6, 0.08, 0.4, (-W * 0.18, -D / 2 - 0.04, 2.7), "paint_blue")
    b.box("fascia_text", W * 0.35, 0.01, 0.12, (-W * 0.18, -D / 2 - 0.085, 2.7), "sign_white")
    door(b.sub("door_", W * 0.32, -D / 2 - 0.07, 0, 0), 1.0, 2.2, "paint_blue")


def place_street(b):
    L = 16.0
    b.box("road", L, 6.0, 0.05, (0, -3.5, -0.025), "asphalt")
    for x in range(-7, 8, 2):
        b.box("road_line", 1.0, 0.12, 0.004, (x, -3.5, 0.002), "sign_white")
    b.box("pavement", L, 3.0, 0.15, (0, 1.0, 0.075), "pavement")
    b.box("kerb", L, 0.2, 0.17, (0, -0.5, 0.085), "kerb")
    for x in range(-7, 8):
        b.box("slab_line", 0.01, 3.0, 0.003, (x + 0.5, 1.0, 0.151), "stone")
    building(b.sub("bldgA_", -4.2, 5.0, 0.15, 0), 7.0, 5.0, 7.5, "brick")
    building(b.sub("bldgB_", 3.6, 5.0, 0.15, 0), 6.0, 5.0, 8.4, "stone")
    street_lamp(b.sub("lampA_", -5.5, -0.15, 0.15, 0))
    street_lamp(b.sub("lampB_", 2.5, -0.15, 0.15, 0))
    bench(b.sub("bench_", -1.8, 1.4, 0.15, 0))
    post_box(b.sub("postbox_", 0.9, 0.1, 0.15, 0))
    signpost(b.sub("sign_", 6.6, 0.0, 0.15, 0))
    tree(b.sub("tree_", 5.4, 1.1, 0.15, 0), 4.6)
    crate(b.sub("crate_", -7.0, 2.0, 0.15, 0))
    barrel(b.sub("barrel_", -6.3, 2.1, 0.15, 0))
    car(b.sub("car_", 0.5, -2.2, 0, 0))


def place_park(b):
    b.box("grass", 16.0, 12.0, 0.06, (0, 0, -0.03), "grass")
    b.box("path", 2.2, 12.0, 0.02, (0.0, 0, 0.01), "path")
    b.box("path_cross", 16.0, 1.8, 0.02, (0, 1.5, 0.012), "path")
    for i, (x, y, h) in enumerate(((-4.5, 3.8, 4.6), (4.2, 4.2, 5.2), (-5.8, -2.8, 3.8), (5.6, -1.6, 4.2), (-2.6, 5.2, 3.6))):
        tree(b.sub(f"tree{i}_", x, y, 0, 0), h)
    for i, (x, y) in enumerate(((-2.0, -1.5), (2.4, -3.2), (-6.5, 0.4), (6.8, 2.6), (2.3, 5.0))):
        bush(b.sub(f"bush{i}_", x, y, 0, 0))
    bench(b.sub("benchA_", -2.0, 2.9, 0, 180))
    bench(b.sub("benchB_", 2.0, 0.1, 0, 0))
    bench(b.sub("benchC_", -1.9, -3.0, 0, 90))
    street_lamp(b.sub("lampA_", 1.6, 2.6, 0, 0))
    street_lamp(b.sub("lampB_", -1.6, -1.2, 0, 0))
    for i, x in enumerate((-6.6, -4.2, -1.8)):
        fence(b.sub(f"fence{i}_", x, -5.8, 0, 0))
    for i, x in enumerate((1.8, 4.2, 6.6)):
        fence(b.sub(f"fence{i + 3}_", x, -5.8, 0, 0))
    signpost(b.sub("sign_", 1.6, -5.2, 0, 0))


def place_waiting_hall(b):
    W, D, H = 9.0, 7.0, 4.2
    t = 0.2
    b.box("floor", W + 2 * t, D + t, 0.08, (0, t / 2, -0.04), "stone")
    for i in range(1, int(W / 0.6)):
        b.box("tile_x", 0.01, D, 0.002, (-W / 2 + i * 0.6, 0, 0.001), "kerb")
    for j in range(1, int(D / 0.6)):
        b.box("tile_y", W, 0.01, 0.002, (0, -D / 2 + j * 0.6, 0.0012), "kerb")
    b.p("wall_back", f"box({W + 2 * t},{t},{H}) | cut(box(1.4,0.6,2.6), at=(-2.6,0,{1.6 - H / 2:.3f})) | cut(box(1.4,0.6,2.6), at=(2.6,0,{1.6 - H / 2:.3f}))",
        (0, D / 2 + t / 2, H / 2), "wall")
    for wi, wx in enumerate((-2.6, 2.6)):
        window(b.sub(f"win{wi}_", wx, D / 2 + t / 2, 0, 180), 1.4, 2.6, 0.3)
    b.box("wall_left", t, D, H, (-W / 2 - t / 2, 0, H / 2), "wall")
    b.p("wall_right", f"box({t},{D},{H}) | cut(box(0.6,1.0,2.07), at=(0,-1.5,{1.035 - H / 2:.3f}))", (W / 2 + t / 2, 0, H / 2), "wall")
    door(b.sub("door_", W / 2 + t / 2, -1.5, 0, 90), 0.98, 2.05, "paint_sage")
    o = 0.008
    b.box("dado_back", W, 0.02, 1.1, (0, D / 2 - 0.01 - o, 0.55), "paint_sage")
    b.box("dado_left", 0.02, D - 0.04, 1.1, (-W / 2 + 0.01 + o, 0, 0.55), "paint_sage")
    b.box("dado_rail_back", W, 0.03, 0.05, (0, D / 2 - 0.015 - o, 1.12), "skirting")
    b.box("dado_rail_left", 0.03, D - 0.04, 0.05, (-W / 2 + 0.015 + o, 0, 1.12), "skirting")
    counter(b.sub("counter_", -W / 2 + 0.6, 0.4, 0, -90), 3.0)
    for i, y in enumerate((-2.0, 0.0)):
        bench(b.sub(f"benchL{i}_", 1.0, y, 0, 0))
        bench(b.sub(f"benchR{i}_", 1.0, y + 0.75, 0, 180))
    wall_clock(b.sub("clock_", 0.0, D / 2 - 0.025, 3.2, 0))
    suitcase(b.sub("case_", 2.2, -2.5, 0, 20))
    crate(b.sub("crate_", 3.8, 2.8, 0, 0), 0.5)
    b.box("ceiling_beam", W, 0.2, 0.18, (0, 0.5, H + 0.09), "wall")
    for i, x in enumerate((-2.0, 1.5)):
        ceiling_lamp(b.sub(f"light{i}_", x, 0.5, H, 0))
    signpost(b.sub("sign_", 3.8, 0.9, 0, 180))


PLACES = [
    ("bedroom", "Bedroom", place_bedroom), ("office", "Office / study", place_office),
    ("street", "Street corner", place_street), ("park", "Park", place_park), ("waiting_hall", "Waiting hall", place_waiting_hall),
    ("room_shell", "Empty room shell (4 x 4.5 x 2.8 m)", lambda b: room_shell(b)),
]


def write(path, title, build):
    b = B()
    build(b)
    with open(path, "w") as f:
        f.write(f"# Tiny Plots {title}  (Sculta-Pipe, Z-up, metres, front faces -Y) — generated by gen_props.py, edit there\n")
        f.write('units("m")\n' + "\n".join(b.lines) + "\n")
    return len(b.lines)


def main(out):
    os.makedirs(os.path.join(out, "props"), exist_ok=True)
    os.makedirs(os.path.join(out, "places"), exist_ok=True)
    idx = {"props": [], "places": []}
    for pid, name, fn, grp in PROPS:
        n = write(os.path.join(out, "props", pid + ".sculta"), name, fn)
        idx["props"].append({"id": pid, "name": name, "group": grp, "parts": n})
    for pid, name, fn in PLACES:
        n = write(os.path.join(out, "places", pid + ".sculta"), name, fn)
        idx["places"].append({"id": pid, "name": name, "parts": n})
    json.dump(idx, open(os.path.join(out, "index.json"), "w"), indent=1)
    print(len(PROPS), "props,", len(PLACES), "places ->", out)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "src")
