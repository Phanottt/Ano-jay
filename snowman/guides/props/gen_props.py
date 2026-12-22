"""Boot Crumb props and places, written as Sculta-Pipe scripts.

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

# =================================================================================== GENRE PROPS
# extra colours for the genre sets (screens glow pale blue; flames and lamps stay amber lamplight)
PAL.update({
    "metal": (0.42, 0.46, 0.52), "metal_dark": (0.22, 0.25, 0.30), "panel": (0.62, 0.66, 0.70), "screen_glow": (0.55, 0.85, 0.95),
    "hazard": (0.85, 0.66, 0.16), "gold": (0.80, 0.64, 0.24), "stone_dark": (0.36, 0.36, 0.38), "moss": (0.30, 0.36, 0.24),
    "sand": (0.76, 0.64, 0.45), "dirt": (0.52, 0.40, 0.28), "cactus": (0.34, 0.50, 0.30), "velvet": (0.42, 0.10, 0.14),
    "candle": (0.92, 0.88, 0.76), "fire_glow": (1.00, 0.62, 0.22), "chalkboard": (0.17, 0.27, 0.22), "chalk": (0.92, 0.92, 0.88),
    "locker": (0.36, 0.48, 0.58), "sea": (0.20, 0.34, 0.46), "rope": (0.66, 0.56, 0.40), "canvas": (0.72, 0.66, 0.50),
    "white": (0.88, 0.88, 0.86), "cork": (0.62, 0.45, 0.28), "grass_dark": (0.20, 0.28, 0.20), "pot": (0.62, 0.36, 0.26),
    "teal_paint": (0.24, 0.42, 0.44), "mustard": (0.72, 0.58, 0.26), "olive": (0.40, 0.42, 0.28),
})


# ---------------------------------------------------------------- sci-fi
def sf_console(b):
    b.box("base", 1.2, 0.5, 0.85, (0, 0, 0.425), "metal")
    b.box("base_trim", 1.22, 0.52, 0.06, (0, 0, 0.03), "metal_dark")
    b.box("kick_panel", 1.0, 0.012, 0.5, (0, -0.256, 0.4), "metal_dark")
    b.box("stand", 0.1, 0.06, 0.32, (0, 0.18, 0.99), "metal_dark")
    b.box("monitor", 1.1, 0.06, 0.5, (0, 0.18, 1.3), "metal_dark")
    b.box("screen", 1.0, 0.01, 0.42, (0, 0.145, 1.3), "screen_glow")
    for i in range(6):
        for j in range(2):
            m = ("red", "hazard", "screen_glow")[(i + j) % 3]
            b.box("button", 0.07, 0.06, 0.02, (-0.4 + i * 0.16, -0.12 + j * 0.12, 0.86), m)
    b.box("slider_track", 0.4, 0.03, 0.01, (0.3, 0.12, 0.855), "metal_dark")


def cryo_pod(b):
    b.p("base", "cyl(0.55,0.25,segs=40)", (0, 0, 0.125), "metal_dark")
    b.p("glow_ring", "torus(0.5,0.025,segs=40,rings=8)", (0, 0, 0.25), "screen_glow")
    b.p("back_shell", "cyl(0.46,1.6,segs=40) | cut(box(1,0.5,1.7), at=(0,-0.25,0))", (0, 0, 1.05), "panel")
    b.p("glass_front", "cyl(0.45,1.6,segs=40) | shell(0.01,open_top=false) | cut(box(1,0.5,1.7), at=(0,0.25,0))", (0, 0, 1.05), "glass")
    b.p("top_cap", "sphere(0.47,segs=40) | cut(box(1,1,0.5), at=(0,0,-0.25)) | scale(1,1,0.55)", (0, 0, 1.85), "metal")
    for z in (0.6, 1.45):
        b.p("band", "torus(0.465,0.02,segs=40,rings=8)", (0, 0, z), "metal_dark")
    b.box("panel_screen", 0.22, 0.02, 0.14, (0.3, 0.32, 1.1), "screen_glow")


def cargo_container(b):
    b.box("body", 1.2, 0.8, 0.8, (0, 0, 0.42), "panel")
    for x in (-0.58, 0.58):
        for y in (-0.38, 0.38):
            b.box("corner", 0.06, 0.06, 0.84, (x, y, 0.42), "metal_dark")
    for z in (0.03, 0.81):
        b.box("rim_x", 1.2, 0.82, 0.06, (0, 0, z), "metal_dark")
    for i in range(6):
        b.box("hazard_stripe", 0.1, 0.01, 0.18, (-0.5 + i * 0.2, -0.405, 0.18), "hazard" if i % 2 == 0 else "ink")
    b.box("status_light", 0.12, 0.01, 0.05, (0.42, -0.405, 0.65), "screen_glow")


def sf_door(b, w=1.4, h=2.3):
    b.box("frame_l", 0.16, 0.3, h + 0.2, (-w / 2 - 0.08, 0, (h + 0.2) / 2), "metal_dark")
    b.box("frame_r", 0.16, 0.3, h + 0.2, (w / 2 + 0.08, 0, (h + 0.2) / 2), "metal_dark")
    b.box("frame_top", w + 0.32, 0.3, 0.2, (0, 0, h + 0.1), "metal_dark")
    b.box("leaf_l", w / 2, 0.08, h, (-w / 4, 0, h / 2), "panel")
    b.box("leaf_r", w / 2, 0.08, h, (w / 4, 0, h / 2), "panel")
    b.box("seam", 0.012, 0.085, h, (0, 0, h / 2), "metal_dark")
    b.box("light_strip", w, 0.02, 0.05, (0, -0.16, h + 0.1), "screen_glow")
    b.box("keypad", 0.12, 0.03, 0.18, (w / 2 + 0.08, -0.165, 1.2), "screen_glow")


def holo_table(b):
    b.p("pedestal", "cone(0.35,0.22,0.75,segs=32)", (0, 0, 0.375), "metal_dark")
    b.p("top", "cyl(0.75,0.08,segs=48)", (0, 0, 0.79), "metal")
    b.p("emitter", "cyl(0.18,0.02,segs=32)", (0, 0, 0.84), "screen_glow")
    b.p("beam", "cone(0.12,0.5,0.6,segs=32)", (0, 0, 1.15), "glass")
    b.p("holo_planet", "icosphere(0.2,subdiv=2)", (0, 0, 1.3), "screen_glow")
    b.p("rim_light", "torus(0.75,0.015,segs=48,rings=6)", (0, 0, 0.79), "screen_glow")


def sf_chair(b):
    b.p("pedestal", "cyl(0.06,0.42,segs=20)", (0, 0, 0.21), "metal_dark")
    b.p("foot", "cyl(0.3,0.05,segs=32)", (0, 0, 0.025), "metal_dark")
    b.box("seat", 0.55, 0.5, 0.1, (0, 0, 0.47), "panel")
    b.box("back", 0.55, 0.1, 0.65, (0, 0.22, 0.84), "panel", ops="bevel(top_rim,0.05,segs=2)")
    for x in (-0.3, 0.3):
        b.box("arm", 0.06, 0.42, 0.06, (x, 0.0, 0.66), "metal_dark")
        b.box("arm_post", 0.05, 0.05, 0.14, (x, 0.05, 0.57), "metal_dark")


# ---------------------------------------------------------------- fantasy
def treasure_chest(b):
    b.box("box", 0.8, 0.5, 0.42, (0, 0, 0.21), "wood")
    b.p("lid", "cyl(0.25,0.8,segs=24,axis=x) | cut(box(1,0.6,0.3), at=(0,0,-0.15))", (0, 0, 0.42), "wood")
    for x in (-0.3, 0.3):
        b.box("band", 0.06, 0.51, 0.43, (x, 0, 0.215), "gold")
        b.p("lid_band", "cyl(0.255,0.06,segs=24,axis=x) | cut(box(1,0.6,0.3), at=(0,0,-0.15))", (x, 0, 0.42), "gold")
    b.box("lock", 0.1, 0.03, 0.12, (0, -0.26, 0.38), "gold")
    b.p("keyhole", "cyl(0.012,0.01,segs=10,axis=y)", (0, -0.278, 0.38), "ink")


def throne(b):
    b.box("dais", 1.4, 1.2, 0.2, (0, 0.1, 0.1), "stone")
    b.box("seat", 0.8, 0.7, 0.4, (0, 0.1, 0.4), "wood_dark")
    b.box("cushion", 0.66, 0.56, 0.08, (0, 0.06, 0.64), "velvet")
    b.box("back", 0.8, 0.14, 1.5, (0, 0.38, 1.05), "wood_dark")
    b.box("back_panel", 0.56, 0.02, 1.1, (0, 0.30, 1.1), "velvet")
    for x in (-0.4, 0.4):
        b.box("arm", 0.12, 0.66, 0.3, (x, 0.1, 0.75), "wood_dark")
        b.p("arm_knob", "sphere(0.07,segs=16)", (x, -0.23, 0.92), "gold")
        b.p("finial", "sphere(0.08,segs=16)", (x, 0.38, 1.86), "gold")
    b.p("crest", "cone(0.12,0,0.25,segs=4) | rot(0,0,45)", (0, 0.38, 1.92), "gold")


def torch_sconce(b):
    # mounted on a wall: the back plate is at y = 0 (the wall face), the torch sticks out to -Y
    b.box("plate", 0.12, 0.02, 0.25, (0, -0.01, 1.8), "iron")
    b.box("bracket", 0.04, 0.18, 0.04, (0, -0.1, 1.72), "iron")
    b.p("cup", "cone(0.035,0.07,0.1,segs=16)", (0, -0.19, 1.75), "iron")
    b.p("stick", "cyl(0.025,0.3,segs=10)", (0, -0.19, 1.6), "wood_dark")
    b.p("flame", "cone(0.06,0.0,0.2,segs=12)", (0, -0.19, 1.9), "fire_glow")


def well(b):
    b.p("ring", "cyl(0.75,0.8,segs=40) | cut(cyl(0.58,1,segs=40), at=(0,0,0.05))", (0, 0, 0.4), "stone")
    b.p("rim", "torus(0.67,0.09,segs=40,rings=10)", (0, 0, 0.8), "stone_dark")
    b.p("water", "cyl(0.58,0.02,segs=40)", (0, 0, 0.5), "sea")
    for x in (-0.7, 0.7):
        b.box("post", 0.12, 0.12, 1.92, (x, 0, 1.56), "wood_dark")
    b.p("axle", "cyl(0.05,1.52,segs=16,axis=x)", (0, 0, 1.9), "wood")
    b.p("crank", "box(0.04,0.04,0.25)", (0.78, 0, 1.8), "iron")
    for s in (-1, 1):
        b.box("roof", 1.9, 0.62, 0.05, (0, s * 0.27, 2.36), "wood", ops=f"rot({-s * 38},0,0)")
    b.box("ridge", 1.9, 0.06, 0.06, (0, 0, 2.56), "wood_dark")
    b.p("rope", "cyl(0.008,0.5,segs=8)", (0, 0, 1.6), "rope")
    b.p("bucket", "cone(0.1,0.13,0.18,segs=20)", (0, 0, 1.27), "wood")


def banner(b):
    # hangs on a wall at y = 0
    b.p("pole", "cyl(0.02,0.8,segs=12,axis=x)", (0, -0.025, 2.3), "gold")
    for x in (-0.42, 0.42):
        b.p("pole_end", "sphere(0.035,segs=12)", (x, -0.025, 2.3), "gold")
    b.box("cloth", 0.62, 0.015, 1.3, (0, -0.0075, 1.63), "velvet")
    b.p("cloth_tip", "cone(0.31,0,0.25,segs=3) | rot(0,180,0) | scale(1,0.05,1)", (0, -0.0075, 0.9), "velvet")
    b.p("emblem", "cyl(0.17,0.01,segs=32,axis=y)", (0, -0.02, 1.75), "gold")
    b.p("emblem_star", "cone(0.1,0,0.012,segs=5) | rot(90,0,0)", (0, -0.031, 1.75), "velvet")


def hay_cart(b):
    b.box("bed", 0.9, 1.6, 0.08, (0, 0, 0.62), "wood")
    for x in (-0.44, 0.44):
        b.box("side", 0.04, 1.6, 0.3, (x, 0, 0.81), "wood")
    for y in (-0.78, 0.78):
        b.box("end", 0.88, 0.04, 0.3, (0, y, 0.81), "wood")
    b.box("hay", 0.84, 1.52, 0.3, (0, 0, 0.82), "sand", ops="bevel(top_rim,0.1,segs=2)")
    b.p("axle", "cyl(0.04,1.12,segs=12,axis=x)", (0, 0.1, 0.4), "iron")
    b.box("axle_block", 0.8, 0.12, 0.22, (0, 0.1, 0.5), "wood_dark")
    for x in (-0.56, 0.56):
        b.p("wheel", "torus(0.36,0.04,segs=32,rings=8) | rot(0,90,0)", (x, 0.1, 0.4), "wood_dark")
        b.p("hub", "cyl(0.08,0.1,segs=16,axis=x)", (x, 0.1, 0.4), "iron")
        for k in range(6):
            b.box("spoke", 0.03, 0.03, 0.66, (x, 0.1, 0.4), "wood", ops=f"rot({k * 30},0,0)")
    for x in (-0.3, 0.3):
        b.box("shaft", 0.06, 1.2, 0.06, (x, -1.3, 0.55), "wood_dark", ops="rot(6,0,0)")
    b.box("stand_leg", 0.06, 0.06, 0.56, (0, -0.7, 0.28), "wood_dark")


# ---------------------------------------------------------------- horror
def coffin(b):
    pts = "[(-0.2,-0.95),(0.2,-0.95),(0.3,0.45),(0.22,0.95),(-0.22,0.95),(-0.3,0.45)]"
    b.p("box", f"extrude2d({pts},0,0.34)", (0, 0, 0), "wood_dark")
    lid = "[(-0.21,-0.96),(0.21,-0.96),(0.31,0.45),(0.23,0.96),(-0.23,0.96),(-0.31,0.45)]"
    b.p("lid", f"extrude2d({lid},0.34,0.4)", (0, 0, 0), "wood")
    b.box("cross_v", 0.05, 0.6, 0.02, (0, 0.2, 0.41), "brass")
    b.box("cross_h", 0.3, 0.05, 0.02, (0, 0.35, 0.41), "brass")
    for y in (-0.6, 0.0, 0.6):
        for s in (-1, 1):
            x = s * (0.2 + (y + 0.95) / 1.4 * 0.1) if y <= 0.45 else s * 0.26
            b.box("handle", 0.03, 0.12, 0.03, (x + s * 0.012, y, 0.2), "brass")


def gravestone(b, w=0.6, h=0.8):
    b.box("base", w + 0.2, 0.36, 0.12, (0, 0, 0.06), "stone_dark")
    b.box("slab", w, 0.14, h - w / 2, (0, 0, 0.12 + (h - w / 2) / 2), "stone")
    b.p("top", f"cyl({w / 2:.3f},0.14,segs=32,axis=y) | cut(box(1,0.3,0.5), at=(0,0,-0.25))", (0, 0, 0.12 + h - w / 2), "stone")
    for k, L in enumerate((0.34, 0.24, 0.3)):
        b.box("engraving", L, 0.006, 0.03, (0, -0.073, 0.12 + h - w / 2 - 0.08 - k * 0.09), "ink")
    b.p("moss", "icosphere(0.07,subdiv=1) | scale(1.6,0.7,0.6)", (-w / 2 + 0.06, -0.06, 0.14), "moss")


def grave_cross(b):
    b.box("base", 0.5, 0.36, 0.14, (0, 0, 0.07), "stone_dark")
    b.box("upright", 0.12, 0.12, 1.1, (0, 0, 0.69), "stone")
    b.box("arm", 0.6, 0.12, 0.12, (0, 0, 0.96), "stone")


def iron_gate(b, w=2.0):
    for x in (-w / 2 - 0.15, w / 2 + 0.15):
        b.box("pillar", 0.3, 0.3, 2.2, (x, 0, 1.1), "stone")
        b.p("pillar_cap", "cone(0.22,0.0,0.3,segs=4) | rot(0,0,45)", (x, 0, 2.35), "stone_dark")
    for z in (0.25, 1.6):
        b.box("rail", w, 0.04, 0.05, (0, 0, z), "iron")
    n = 12
    for i in range(n):
        x = -w / 2 + (i + 0.5) * w / n
        hh = 1.9 + 0.15 * math.cos((i + 0.5) / n * math.pi * 2)
        b.p("bar", f"cyl(0.014,{hh - 0.05:.3f},segs=8)", (x, 0, 0.05 + (hh - 0.05) / 2), "iron")
        b.p("spike", "cone(0.03,0,0.12,segs=4)", (x, 0, hh + 0.06), "iron")
    b.p("lock_ring", "torus(0.08,0.012,segs=16,rings=6) | rot(90,0,0)", (0, -0.02, 1.1), "iron")


def iron_fence(b, L=2.4):
    for x in (-L / 2, L / 2):
        b.box("post", 0.08, 0.08, 1.5, (x, 0, 0.75), "iron")
        b.p("post_cap", "sphere(0.06,segs=12)", (x, 0, 1.52), "iron")
    for z in (0.2, 1.2):
        b.box("rail", L, 0.03, 0.04, (0, 0, z), "iron")
    for i in range(10):
        x = -L / 2 + (i + 0.5) * L / 10
        b.p("bar", "cyl(0.012,1.3,segs=8)", (x, 0, 0.7), "iron")
        b.p("spike", "cone(0.025,0,0.1,segs=4)", (x, 0, 1.4), "iron")


def dead_tree(b, h=3.6):
    b.p("trunk", f"cone(0.2,0.05,{h:.3f},segs=10)", (0, 0, h / 2), "bark")
    for (z, a, yaw, L) in ((0.45, 50, 0, 1.2), (0.6, -45, 30, 1.0), (0.72, 40, 110, 0.9), (0.55, -55, -60, 0.8), (0.82, 30, 200, 0.7)):
        dx, dy = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
        cz = h * z + L * 0.5 * math.cos(math.radians(abs(a)))
        off = L * 0.5 * math.sin(math.radians(abs(a)))
        b.p("branch", f"cone(0.05,0.008,{L:.3f},segs=6) | rot(0,{abs(a)},0) | rot(0,0,{yaw})", (off * dx, off * dy, cz - 0.05), "bark")
    b.p("roots", "cone(0.36,0.18,0.18,segs=10)", (0, 0, 0.09), "bark")


def candelabra(b):
    b.p("base", "cyl(0.1,0.03,segs=24)", (0, 0, 0.015), "brass")
    b.p("stem", "cyl(0.014,0.32,segs=12)", (0, 0, 0.19), "brass")
    b.box("arm", 0.36, 0.02, 0.02, (0, 0, 0.35), "brass")
    for x in (-0.18, 0.0, 0.18):
        z0 = 0.36 if x else 0.36
        b.p("cup", "cyl(0.03,0.02,segs=16)", (x, 0, z0 + 0.01), "brass")
        b.p("candle", "cyl(0.018,0.16,segs=12)", (x, 0, z0 + 0.1), "candle")
        b.p("flame", "cone(0.014,0,0.05,segs=8)", (x, 0, z0 + 0.205), "fire_glow")


def old_lantern(b):
    b.box("base", 0.18, 0.18, 0.03, (0, 0, 0.015), "iron")
    b.box("glass", 0.15, 0.15, 0.22, (0, 0, 0.14), "glass")
    b.p("glow", "cone(0.025,0,0.08,segs=10)", (0, 0, 0.08), "lamp_glow")
    b.p("wick", "cyl(0.015,0.03,segs=10)", (0, 0, 0.045), "candle")
    for x in (-0.08, 0.08):
        for y in (-0.08, 0.08):
            b.box("bar", 0.016, 0.016, 0.22, (x, y, 0.14), "iron")
    b.p("roof", "cone(0.13,0.02,0.1,segs=4) | rot(0,0,45)", (0, 0, 0.3), "iron")
    b.p("ring", "torus(0.04,0.008,segs=16,rings=6) | rot(90,0,0)", (0, 0, 0.385), "iron")


# ---------------------------------------------------------------- western
def water_trough(b):
    b.p("trough", "box(1.6,0.5,0.45) | cut(box(1.5,0.4,0.45), at=(0,0,0.06))", (0, 0, 0.375), "wood")
    b.box("water", 1.5, 0.4, 0.02, (0, 0, 0.5), "sea")
    for x in (-0.65, 0.65):
        b.box("leg", 0.1, 0.5, 0.15, (x, 0, 0.075), "wood_dark")
    for x in (-0.79, 0.79):
        b.box("band", 0.02, 0.52, 0.47, (x, 0, 0.385), "iron")


def hitching_post(b, L=2.0):
    for x in (-L / 2, L / 2):
        b.box("post", 0.12, 0.12, 1.0, (x, 0, 0.5), "wood_dark")
    b.p("rail", f"cyl(0.045,{L + 0.12:.3f},segs=12,axis=x)", (0, 0, 0.95), "wood")
    b.p("rope_loop", "torus(0.06,0.012,segs=16,rings=6) | rot(90,0,0)", (0.3, 0, 0.88), "rope")


def wagon_wheel(b):
    # leaning on a wall behind it (+Y): stands on its rim
    r = 0.55
    b.p("rim", f"torus({r:.3f},0.04,segs=40,rings=8) | rot(90,0,0)", (0, 0, r + 0.04), "wood_dark")
    b.p("tyre", f"torus({r + 0.035:.3f},0.012,segs=40,rings=6) | rot(90,0,0)", (0, 0, r + 0.04), "iron")
    b.p("hub", "cyl(0.09,0.14,segs=20,axis=y)", (0, 0, r + 0.04), "wood_dark")
    for k in range(6):
        b.box("spoke", 0.035, 0.03, 2 * r, (0, 0, r + 0.04), "wood", ops=f"rot(0,{k * 30},0)")


def cactus(b, h=1.8):
    b.p("trunk", f"cyl(0.14,{h - 0.14:.3f},segs=16)", (0, 0, (h - 0.14) / 2), "cactus")
    b.p("trunk_top", "sphere(0.14,segs=16)", (0, 0, h - 0.14), "cactus")
    for s, z0, L in ((1, 0.6, 0.55), (-1, 0.85, 0.45)):
        b.p("arm_out", "cyl(0.08,0.3,segs=12,axis=x)", (s * 0.27, 0, z0), "cactus")
        b.p("arm_elbow", "sphere(0.08,segs=12)", (s * 0.42, 0, z0), "cactus")
        b.p("arm_up", f"cyl(0.08,{L:.3f},segs=12)", (s * 0.42, 0, z0 + L / 2), "cactus")
        b.p("arm_top", "sphere(0.08,segs=12)", (s * 0.42, 0, z0 + L), "cactus")
    b.p("flower", "sphere(0.04,segs=10)", (0, 0, h + 0.02), "red")


def wanted_board(b):
    for x in (-0.55, 0.55):
        b.box("post", 0.1, 0.1, 2.0, (x, 0, 1.0), "wood_dark")
    b.box("board", 1.3, 0.04, 0.9, (0, -0.07, 1.45), "wood")
    b.box("roof", 1.5, 0.3, 0.04, (0, -0.04, 1.96), "wood_dark", ops="rot(-12,0,0)")
    for x, w, h, z in ((-0.3, 0.36, 0.48, 1.47), (0.25, 0.32, 0.4, 1.5)):
        b.box("poster", w, 0.006, h, (x, -0.093, z), "paper")
        b.box("poster_title", w * 0.7, 0.004, 0.05, (x, -0.098, z + h / 2 - 0.07), "ink")
        b.box("poster_box", w * 0.6, 0.004, h * 0.4, (x, -0.098, z), "stone")
        b.p("nail", "sphere(0.01,segs=8)", (x, -0.098, z + h / 2 - 0.02), "iron")


# ---------------------------------------------------------------- home and cozy
def sofa(b):
    b.box("base", 2.0, 0.85, 0.3, (0, 0, 0.27), "fabric_green")
    for x in (-0.48, 0.48):
        b.box("cushion", 0.92, 0.68, 0.13, (x, -0.06, 0.485), "fabric_green")
    b.box("back", 2.0, 0.22, 0.6, (0, 0.32, 0.62), "fabric_green", ops="bevel(top_rim,0.07,segs=2)")
    for x in (-0.92, 0.92):
        b.box("arm", 0.18, 0.85, 0.32, (x, 0, 0.56), "fabric_green", ops="bevel(top_rim,0.06,segs=2)")
    for x in (-0.9, 0.9):
        for y in (-0.36, 0.36):
            b.p("foot", "cone(0.03,0.022,0.12,segs=10)", (x, y, 0.06), "wood_dark")
    b.box("throw_pillow", 0.4, 0.14, 0.36, (-0.6, 0.18, 0.67), "mustard", ops="rot(-15,0,0)")


def fireplace(b):
    # against a wall at y = 0, front to -Y
    b.box("surround", 1.5, 0.4, 1.15, (0, -0.2, 0.575), "stone")
    b.box("firebox", 0.8, 0.3, 0.7, (0, -0.26, 0.45), "ink")
    b.box("hearth", 1.7, 0.6, 0.08, (0, -0.3, 0.04), "stone_dark")
    b.box("mantel", 1.75, 0.5, 0.08, (0, -0.25, 1.19), "wood_dark")
    for x in (-0.15, 0.15):
        b.p("log", "cyl(0.06,0.5,segs=12,axis=x) | rot(0,0,25)", (x * 0.5, -0.3, 0.16), "bark")
    b.p("flame_a", "cone(0.12,0,0.32,segs=10)", (-0.08, -0.3, 0.36), "fire_glow")
    b.p("flame_b", "cone(0.09,0,0.24,segs=10)", (0.12, -0.32, 0.32), "fire_glow")
    b.p("vase", "cone(0.06,0.04,0.2,segs=16)", (-0.6, -0.25, 1.33), "teal_paint")
    b.p("clock", "cyl(0.1,0.06,segs=24,axis=y)", (0.5, -0.2, 1.33), "brass")


def potted_plant(b):
    b.p("pot", "cone(0.13,0.18,0.3,segs=24)", (0, 0, 0.15), "pot")
    b.p("soil", "cyl(0.165,0.02,segs=24)", (0, 0, 0.29), "dirt")
    b.p("stem", "cyl(0.015,0.35,segs=8)", (0, 0, 0.47), "leaf_dark")
    for (x, y, z, r) in ((0, 0, 0.68, 0.2), (0.15, 0.05, 0.56, 0.15), (-0.14, -0.04, 0.58, 0.15), (0.02, -0.13, 0.52, 0.13)):
        b.p("leaves", f"icosphere({r:.3f},subdiv=1)", (x, y, z), "leaf")


def kitchen_counter(b, L=2.4):
    b.box("cabinets", L, 0.6, 0.86, (0, 0, 0.47), "paint_sage")
    b.box("plinth", L - 0.04, 0.54, 0.1, (0, 0.02, 0.05), "wood_dark")
    b.box("worktop", L + 0.04, 0.64, 0.04, (0, -0.01, 0.92), "wood_light")
    n = 4
    for i in range(n):
        x = -L / 2 + (i + 0.5) * L / n
        b.box("door", L / n - 0.06, 0.02, 0.7, (x, -0.31, 0.5), "paint_cream")
        b.box("handle", 0.12, 0.02, 0.02, (x, -0.33, 0.78), "steel")
    b.p("sink", "box(0.5,0.4,0.15) | cut(box(0.44,0.34,0.15), at=(0,0,0.03))", (-0.6, 0, 0.88), "steel")
    b.p("tap", "cyl(0.015,0.25,segs=10)", (-0.6, 0.22, 1.06), "steel")
    b.p("tap_spout", "cyl(0.013,0.14,segs=10,axis=y)", (-0.6, 0.16, 1.18), "steel")
    b.box("hob", 0.6, 0.5, 0.02, (0.6, 0, 0.95), "iron")
    for x in (0.47, 0.73):
        for y in (-0.11, 0.11):
            b.p("burner", "torus(0.06,0.01,segs=20,rings=6)", (x, y, 0.965), "metal")
    b.p("kettle", "sphere(0.1,segs=20) | scale(1,1,0.9)", (0.47, -0.11, 1.06), "red")


def floor_lamp(b):
    b.p("base", "cyl(0.16,0.04,segs=32)", (0, 0, 0.02), "brass")
    b.p("pole", "cyl(0.015,1.5,segs=12)", (0, 0, 0.79), "brass")
    b.p("shade", "cone(0.24,0.16,0.3,segs=32) | shell(0.006,open_top=false)", (0, 0, 1.6), "paint_cream")
    b.p("bulb", "sphere(0.05,segs=16)", (0, 0, 1.52), "lamp_glow")


def low_table(b, w=1.0, d=0.55):
    b.box("top", w, d, 0.04, (0, 0, 0.44), "wood_light")
    b.box("shelf", w - 0.1, d - 0.1, 0.02, (0, 0, 0.12), "wood")
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        for y in (-d / 2 + 0.05, d / 2 - 0.05):
            b.box("leg", 0.05, 0.05, 0.42, (x, y, 0.21), "wood")
    b.box("book_a", 0.24, 0.17, 0.03, (0.2, 0.05, 0.475), "book2")
    b.box("book_b", 0.2, 0.15, 0.03, (0.21, 0.04, 0.505), "book1")
    b.p("mug", "cyl(0.04,0.09,segs=16)", (-0.25, -0.05, 0.505), "white")


# ---------------------------------------------------------------- school
def school_desk(b):
    b.box("top", 0.65, 0.48, 0.03, (0, 0, 0.74), "wood_light", ops="rot(-4,0,0)")
    b.box("book_box", 0.6, 0.42, 0.12, (0, 0.01, 0.66), "metal")
    for x in (-0.28, 0.28):
        b.box("leg_f", 0.04, 0.04, 0.6, (x, -0.2, 0.3), "metal_dark")
        b.box("leg_b", 0.04, 0.04, 0.6, (x, 0.2, 0.3), "metal_dark")
        b.box("runner", 0.04, 0.44, 0.03, (x, 0, 0.015), "metal_dark")
    # the chair behind it (on the pupil's side, -Y)
    c = b.sub("chair_", 0, -0.55, 0, 0)
    c.box("seat", 0.4, 0.38, 0.03, (0, 0, 0.44), "wood_light")
    c.box("back", 0.4, 0.03, 0.22, (0, -0.18, 0.7), "wood_light")
    for x in (-0.18, 0.18):
        c.box("leg_f", 0.03, 0.03, 0.44, (x, 0.16, 0.22), "metal_dark")
        c.box("leg_b", 0.03, 0.03, 0.8, (x, -0.17, 0.4), "metal_dark")


def chalkboard(b, w=2.6, h=1.1):
    # on a wall at y = 0
    b.box("frame", w + 0.1, 0.04, h + 0.1, (0, -0.02, 0.9 + h / 2), "wood")
    b.box("board", w, 0.01, h, (0, -0.045, 0.9 + h / 2), "chalkboard")
    b.box("tray", w, 0.08, 0.03, (0, -0.07, 0.86), "wood")
    b.box("chalk", 0.08, 0.015, 0.015, (0.6, -0.08, 0.882), "chalk")
    b.box("eraser", 0.14, 0.05, 0.04, (-0.7, -0.07, 0.895), "wood_dark")
    for k, (x, L) in enumerate(((-0.6, 1.0), (-0.75, 0.7), (-0.5, 1.2), (0.6, 0.6))):
        b.box("writing", L, 0.004, 0.025, (x, -0.052, 0.9 + h - 0.18 - k * 0.2), "chalk")


def locker(b, n=3):
    w = 0.38
    for i in range(n):
        x = (i - (n - 1) / 2) * w
        b.box("body", w - 0.01, 0.45, 1.8, (x, 0, 0.9), "locker")
        b.box("door", w - 0.04, 0.01, 1.7, (x, -0.23, 0.92), "teal_paint")
        for k in range(3):
            b.box("vent", w * 0.5, 0.008, 0.015, (x, -0.239, 1.6 + k * 0.04), "ink")
        b.box("handle", 0.03, 0.02, 0.1, (x + w / 2 - 0.07, -0.245, 1.0), "steel")
        b.box("label", 0.1, 0.006, 0.04, (x, -0.238, 1.45), "paper")
    b.box("top_trim", n * w, 0.46, 0.03, (0, 0, 1.815), "metal_dark")


def globe(b):
    b.p("base", "cyl(0.12,0.03,segs=24)", (0, 0, 0.015), "wood_dark")
    b.p("stem", "cyl(0.015,0.12,segs=10)", (0, 0, 0.09), "brass")
    b.p("meridian", "torus(0.19,0.01,segs=32,rings=6) | rot(90,0,0) | rot(0,23,0)", (0, 0, 0.35), "brass")
    b.p("sphere", "sphere(0.17,segs=32)", (0, 0, 0.35), "paint_blue")
    for (x, z, r) in ((0.05, 0.42, 0.07), (-0.08, 0.3, 0.06), (0.09, 0.27, 0.05)):
        b.p("land", f"sphere({r:.3f},segs=12) | scale(1,0.4,1)", (x, -0.15, z), "leaf")


def stack_of_books(b):
    for k, (w, d, h, m, yaw) in enumerate(((0.3, 0.22, 0.05, "book1", 0), (0.27, 0.2, 0.04, "book2", 8), (0.29, 0.21, 0.06, "book3", -5), (0.24, 0.18, 0.04, "book4", 12))):
        z = sum((0.05, 0.04, 0.06, 0.04)[:k])
        b.box("book", w, d, h, (0, 0, z + h / 2), m, ops=f"rot(0,0,{yaw})")
    b.p("apple", "sphere(0.04,segs=14)", (0.03, 0, 0.23), "red")


# ---------------------------------------------------------------- sea and outdoors
def rowboat(b):
    out = "[(-1.4,0),(-1.0,-0.48),(0.6,-0.55),(1.5,0),(0.6,0.55),(-1.0,0.48)]"
    inn = "[(-1.3,0),(-0.95,-0.41),(0.58,-0.48),(1.38,0),(0.58,0.48),(-0.95,0.41)]"
    b.p("hull", f"extrude2d({out},0,0.45) | cut(extrude2d({inn},0.08,0.6))", (0, 0, 0), "paint_blue")
    b.p("gunwale", f"extrude2d({out},0.45,0.49) | cut(extrude2d({inn},0.4,0.6))", (0, 0, 0), "white")
    for x in (-0.6, 0.2):
        b.box("seat", 0.22, 0.9 if x < 0 else 1.0, 0.04, (x, 0, 0.33), "wood")
        b.box("seat_post", 0.06, 0.06, 0.25, (x, 0, 0.205), "wood_dark")
    for s in (-1, 1):
        b.p("oar", "cyl(0.02,1.6,segs=8,axis=x)", (-0.1, s * 0.22, 0.37), "wood_light")
        b.box("oar_blade", 0.32, 0.1, 0.02, (0.78, s * 0.22, 0.37), "wood_light")


def anchor(b):
    b.box("shank", 0.08, 0.06, 1.0, (0, 0, 0.6), "iron")
    b.p("ring", "torus(0.08,0.02,segs=20,rings=6) | rot(90,0,0)", (0, 0, 1.17), "iron")
    b.box("stock", 0.6, 0.06, 0.06, (0, 0, 0.98), "iron")
    b.p("arms", "arc_tube(center=(0,0,0),rx=0.36,rz=0.3,start=-180,end=0,r=0.04)", (0, 0, 0.4), "iron")
    for s in (-1, 1):
        b.p("fluke", "cone(0.08,0,0.16,segs=4) | rot(0,0,45) | scale(1,0.5,1)", (s * 0.36, 0, 0.47), "iron")
    b.p("crown", "sphere(0.06,segs=14)", (0, 0, 0.06), "iron")


def bollard(b):
    b.p("post", "cyl(0.13,0.5,segs=20)", (0, 0, 0.25), "iron")
    b.p("cap", "cyl(0.18,0.06,segs=20)", (0, 0, 0.53), "iron")
    b.p("rope_coil", "torus(0.18,0.04,segs=24,rings=8)", (0, 0, 0.08), "rope")
    b.p("rope_coil_2", "torus(0.16,0.04,segs=24,rings=8)", (0, 0, 0.16), "rope")


def lighthouse(b):
    bands = [(0.0, 1.5, 1.1, 1.0, "white"), (1.5, 3.0, 1.0, 0.9, "red"), (3.0, 4.5, 0.9, 0.8, "white"), (4.5, 6.0, 0.8, 0.7, "red")]
    for z0, z1, r0, r1, m in bands:
        b.p("tower", f"cone({r0},{r1},{z1 - z0},segs=32)", (0, 0, (z0 + z1) / 2), m)
    b.p("gallery", "cyl(0.95,0.12,segs=32)", (0, 0, 6.06), "iron")
    b.p("rail", "torus(0.9,0.025,segs=40,rings=6)", (0, 0, 6.55), "iron")
    for k in range(8):
        a = k * math.pi / 4
        b.p("rail_post", "cyl(0.02,0.45,segs=6)", (0.9 * math.cos(a), 0.9 * math.sin(a), 6.33), "iron")
    b.p("lantern_room", "cyl(0.55,0.9,segs=24)", (0, 0, 6.57), "glass")
    b.p("lamp", "sphere(0.3,segs=20)", (0, 0, 6.55), "lamp_glow")
    b.p("lamp_stand", "cyl(0.08,0.4,segs=12)", (0, 0, 6.32), "iron")
    b.p("roof", "cone(0.7,0.05,0.6,segs=24)", (0, 0, 7.32), "red")
    b.p("vent_ball", "sphere(0.1,segs=12)", (0, 0, 7.66), "iron")
    b.box("door", 0.7, 0.1, 1.2, (0, -1.07, 0.6), "wood_dark", ops="rot(-4,0,0)")
    b.box("window", 0.3, 0.1, 0.45, (0, -0.86, 3.6), "ink", ops="rot(-4,0,0)")


def tent(b):
    for s in (-1, 1):
        b.box("panel", 1.4, 0.03, 2.0, (s * 0.4, 0, 0.62), "canvas", ops=f"rot(90,{s * 55},0)")
    b.p("ridge_pole", "cyl(0.02,2.1,segs=8,axis=y)", (0, 0, 1.2), "wood_dark")
    for y in (-1.0, 1.0):
        b.p("pole", "cyl(0.02,1.2,segs=8)", (0, y, 0.6), "wood_dark")
    back = "[(-0.82,0),(0.82,0),(0,1.2)]"
    b.p("back", f"extrude2d({back},0,0.03) | rot(90,0,0)", (0, 1.0, 0.0), "canvas")   # extrude2d turns about the origin, not its centre
    b.box("ground_sheet", 2.0, 2.1, 0.01, (0, 0, 0.005), "olive")


def campfire(b):
    for k in range(9):
        a = k * 2 * math.pi / 9
        b.p("stone", "icosphere(0.09,subdiv=1) | scale(1.2,1,0.8)", (0.36 * math.cos(a), 0.36 * math.sin(a), 0.06), "stone")
    for yaw in (0, 60, 120):
        b.p("log", "cyl(0.05,0.62,segs=10,axis=x) | rot(0,0,%d)" % yaw, (0, 0, 0.08), "bark")
    b.p("flame", "cone(0.18,0,0.5,segs=10)", (0, 0, 0.35), "fire_glow")
    b.p("flame_2", "cone(0.1,0,0.3,segs=10)", (0.1, 0.06, 0.25), "fire_glow")
    b.p("embers", "cyl(0.2,0.03,segs=16)", (0, 0, 0.015), "fire_glow")


def log_seat(b):
    b.p("log", "cyl(0.18,1.4,segs=16,axis=x)", (0, 0, 0.18), "bark")
    for x in (-0.7, 0.7):
        b.p("end", "cyl(0.165,0.01,segs=16,axis=x)", (x, 0, 0.18), "wood_light")


# ---------------------------------------------------------------- crime and noir
def filing_cabinet(b):
    b.box("body", 0.48, 0.62, 1.32, (0, 0, 0.66), "metal")
    for k in range(4):
        z = 0.18 + k * 0.32
        b.box("drawer", 0.44, 0.02, 0.29, (0, -0.32, z), "panel")
        b.box("handle", 0.14, 0.03, 0.025, (0, -0.34, z + 0.06), "steel")
        b.box("label", 0.1, 0.006, 0.05, (0, -0.333, z + 0.11), "paper")
    b.box("file_folder", 0.3, 0.22, 0.02, (0, 0.05, 1.33), "mustard")


def typewriter(b):
    b.box("body", 0.42, 0.34, 0.12, (0, 0, 0.06), "ink")
    b.box("deck", 0.4, 0.18, 0.08, (0, -0.06, 0.04), "iron", ops="rot(12,0,0)")
    for r in range(3):
        for k in range(9):
            b.p("key", "cyl(0.012,0.012,segs=10)", (-0.16 + k * 0.04, -0.13 + r * 0.035, 0.1 + r * 0.008), "white")
    b.p("roller", "cyl(0.03,0.46,segs=16,axis=x)", (0, 0.13, 0.15), "ink")
    for x in (-0.24, 0.24):
        b.p("knob", "cyl(0.025,0.03,segs=12,axis=x)", (x, 0.13, 0.15), "steel")
    b.box("paper", 0.22, 0.004, 0.28, (0, 0.16, 0.27), "paper", ops="rot(-10,0,0)")


def coat_rack(b):
    b.p("pole", "cyl(0.025,1.75,segs=12)", (0, 0, 0.9), "wood_dark")
    for k in range(4):
        b.box("foot", 0.34, 0.04, 0.04, (0, 0, 0.02), "wood_dark", ops=f"rot(0,0,{k * 45})")
    for k in range(4):
        a = k * math.pi / 2
        b.box("hook", 0.16, 0.025, 0.025, (0.07 * math.cos(a), 0.07 * math.sin(a), 1.7), "brass", ops=f"rot(0,0,{k * 90})")
    b.p("top_knob", "sphere(0.04,segs=12)", (0, 0, 1.79), "wood_dark")
    b.p("hat_brim", "cyl(0.17,0.012,segs=32)", (0.11, 0, 1.72), "iron")
    b.p("hat_crown", "cone(0.1,0.085,0.1,segs=24)", (0.11, 0, 1.78), "iron")
    b.box("coat", 0.36, 0.14, 0.8, (-0.12, 0, 1.28), "fabric_navy", ops="bevel(top_rim,0.05,segs=2)")


def evidence_board(b, w=1.6, h=1.0):
    # on a wall at y = 0
    b.box("frame", w + 0.08, 0.04, h + 0.08, (0, -0.02, 1.0 + h / 2), "wood_dark")
    b.box("cork", w, 0.01, h, (0, -0.045, 1.0 + h / 2), "cork")
    items = ((-0.55, 1.75, 0.26, 0.2, "paper"), (-0.1, 1.82, 0.2, 0.26, "white"), (0.4, 1.7, 0.3, 0.22, "paper"),
             (-0.45, 1.25, 0.24, 0.3, "white"), (0.05, 1.3, 0.3, 0.2, "paper"), (0.55, 1.28, 0.2, 0.26, "mustard"))
    for (x, z, w2, h2, m) in items:
        b.box("note", w2, 0.004, h2, (x, -0.052, z), m)
        b.p("pin", "sphere(0.012,segs=8)", (x, -0.058, z + h2 / 2 - 0.03), "red")
    for (x, z, L, rot) in ((-0.32, 1.78, 0.45, 0), (0.15, 1.5, 0.5, 90), (-0.2, 1.28, 0.5, 0)):
        b.box("thread", L, 0.003, 0.006, (x, -0.0555, z), "red", ops=f"rot(0,{rot},0)")


def blinds_window(b, w=1.2, h=1.4, sill=0.9):
    window(b, w, h, sill)
    n = 14
    for i in range(n):
        z = sill + 0.08 + i * (h - 0.1) / n
        b.box("slat", w - 0.06, 0.05, 0.012, (0, -0.085, z), "paint_cream", ops="rot(25,0,0)")
    b.box("head_rail", w, 0.06, 0.05, (0, -0.09, sill + h - 0.02), "paint_cream")
    b.p("cord", "cyl(0.004,0.6,segs=6)", (w / 2 - 0.08, -0.12, sill + h - 0.32), "paint_cream")


def metal_table(b):
    b.box("top", 1.2, 0.75, 0.04, (0, 0, 0.74), "metal")
    for x in (-0.55, 0.55):
        for y in (-0.33, 0.33):
            b.box("leg", 0.04, 0.04, 0.72, (x, y, 0.36), "metal_dark")
    b.box("folder", 0.32, 0.24, 0.02, (0.1, 0.05, 0.77), "mustard")
    b.p("ashtray", "cyl(0.06,0.02,segs=16)", (-0.35, -0.15, 0.77), "glass")


def bare_bulb(b):
    # hangs from the ceiling: origin at the ceiling, below it to -Z
    b.p("rose", "cyl(0.05,0.02,segs=16)", (0, 0, 0.0), "metal_dark")
    b.p("flex", "cyl(0.004,0.7,segs=6)", (0, 0, -0.36), "ink")
    b.p("holder", "cyl(0.025,0.06,segs=12)", (0, 0, -0.74), "metal_dark")
    b.p("bulb", "sphere(0.05,segs=16) | scale(1,1,1.2)", (0, 0, -0.81), "lamp_glow")
    b.p("shade", "cone(0.18,0.03,0.08,segs=24) | shell(0.004,open_top=false)", (0, 0, -0.79), "metal")


GENRE_PROPS = [
    ("sf_console", "Control console", sf_console, "Sci-fi"), ("cryo_pod", "Cryo pod", cryo_pod, "Sci-fi"),
    ("cargo_container", "Cargo container", cargo_container, "Sci-fi"), ("sf_door", "Sliding door", sf_door, "Sci-fi"),
    ("holo_table", "Hologram table", holo_table, "Sci-fi"), ("sf_chair", "Pilot chair", sf_chair, "Sci-fi"),
    ("treasure_chest", "Treasure chest", treasure_chest, "Fantasy"), ("throne", "Throne on a dais", throne, "Fantasy"),
    ("torch_sconce", "Wall torch", torch_sconce, "Fantasy"), ("well", "Village well", well, "Fantasy"),
    ("banner", "Wall banner", banner, "Fantasy"), ("hay_cart", "Hay cart", hay_cart, "Fantasy"),
    ("coffin", "Coffin", coffin, "Horror"), ("gravestone", "Gravestone", gravestone, "Horror"),
    ("grave_cross", "Grave cross", grave_cross, "Horror"), ("iron_gate", "Iron gate", iron_gate, "Horror"),
    ("iron_fence", "Iron fence (2.4 m)", iron_fence, "Horror"), ("dead_tree", "Dead tree", dead_tree, "Horror"),
    ("candelabra", "Candelabra", candelabra, "Horror"), ("old_lantern", "Old lantern", old_lantern, "Horror"),
    ("water_trough", "Water trough", water_trough, "Western"), ("hitching_post", "Hitching post", hitching_post, "Western"),
    ("wagon_wheel", "Wagon wheel", wagon_wheel, "Western"), ("cactus", "Cactus", cactus, "Western"),
    ("wanted_board", "Notice board", wanted_board, "Western"),
    ("sofa", "Sofa", sofa, "Home and cozy"), ("fireplace", "Fireplace", fireplace, "Home and cozy"),
    ("potted_plant", "Potted plant", potted_plant, "Home and cozy"), ("kitchen_counter", "Kitchen counter", kitchen_counter, "Home and cozy"),
    ("floor_lamp", "Floor lamp", floor_lamp, "Home and cozy"), ("low_table", "Coffee table", low_table, "Home and cozy"),
    ("school_desk", "School desk and chair", school_desk, "School"), ("chalkboard", "Chalkboard", chalkboard, "School"),
    ("locker", "Lockers", locker, "School"), ("globe", "Globe", globe, "School"), ("stack_of_books", "Stack of books", stack_of_books, "School"),
    ("rowboat", "Rowboat", rowboat, "Sea and outdoors"), ("anchor", "Anchor", anchor, "Sea and outdoors"),
    ("bollard", "Bollard with rope", bollard, "Sea and outdoors"), ("lighthouse", "Lighthouse", lighthouse, "Sea and outdoors"),
    ("tent", "Tent", tent, "Sea and outdoors"), ("campfire", "Campfire", campfire, "Sea and outdoors"), ("log_seat", "Log seat", log_seat, "Sea and outdoors"),
    ("filing_cabinet", "Filing cabinet", filing_cabinet, "Crime and noir"), ("typewriter", "Typewriter", typewriter, "Crime and noir"),
    ("coat_rack", "Coat rack with hat", coat_rack, "Crime and noir"), ("evidence_board", "Evidence board", evidence_board, "Crime and noir"),
    ("blinds_window", "Window with blinds", blinds_window, "Crime and noir"), ("metal_table", "Metal table", metal_table, "Crime and noir"),
    ("bare_bulb", "Hanging bare bulb", bare_bulb, "Crime and noir"),
]


# =================================================================================== GENRE PLACES
def place_ship_bridge(b):
    W, D, H = 7.0, 5.0, 3.0
    b.box("floor", W + 0.3, D + 0.15, 0.08, (0, 0.075, -0.04), "metal_dark")
    for i in range(1, int(W / 1.0)):
        b.box("floor_line", 0.012, D, 0.002, (-W / 2 + i, 0, 0.001), "metal")
    b.p("wall_back", f"box({W + 0.3},0.15,{H}) | cut(box(4.4,0.4,1.3), at=(0,0,0.25))", (0, D / 2 + 0.075, H / 2), "panel")
    b.box("viewport_frame", 4.5, 0.05, 0.08, (0, D / 2 - 0.02, H / 2 + 0.25 + 0.69), "metal_dark")
    b.box("viewport_glass", 4.4, 0.02, 1.3, (0, D / 2 + 0.075, H / 2 + 0.25), "glass")
    for i, x in enumerate((-1.3, 0.0, 1.3)):
        b.box("star", 0.03, 0.01, 0.03, (x * 1.2 + 0.4, D / 2 + 0.09, H / 2 + 0.2 + 0.3 * math.sin(i * 2)), "screen_glow")
    b.box("wall_left", 0.15, D, H, (-W / 2 - 0.075, 0, H / 2), "panel")
    b.p("wall_right", f"box(0.15,{D},{H}) | cut(box(0.4,1.42,2.32), at=(0,-1.2,{1.16 - H / 2:.3f}))", (W / 2 + 0.075, 0, H / 2), "panel")
    sf_door(b.sub("door_", W / 2 + 0.075, -1.2, 0, 90), 1.4, 2.3)
    for i, x in enumerate((-2.2, 0.0, 2.2)):
        sf_console(b.sub(f"console{i}_", x, D / 2 - 0.9, 0, 0))
        sf_chair(b.sub(f"seat{i}_", x, D / 2 - 1.6, 0, 180))
    holo_table(b.sub("holo_", 0, -0.6, 0, 0))
    cargo_container(b.sub("cargo_", -2.8, -1.6, 0, 0))
    b.box("light_strip_l", 0.05, D, 0.04, (-W / 2 + 0.03, 0, H - 0.2), "screen_glow")
    b.box("light_strip_b", W, 0.05, 0.04, (0, D / 2 - 0.03, H - 0.2), "screen_glow")


def place_castle_hall(b):
    W, D, H = 8.0, 9.0, 5.0
    b.box("floor", W + 0.6, D + 0.3, 0.1, (0, 0.15, -0.05), "stone")
    for i in range(1, int(W / 0.8)):
        b.box("flag_x", 0.012, D, 0.002, (-W / 2 + i * 0.8, 0, 0.001), "stone_dark")
    for j in range(1, int(D / 0.8)):
        b.box("flag_y", W, 0.012, 0.002, (0, -D / 2 + j * 0.8, 0.0012), "stone_dark")
    b.box("wall_back", W + 0.6, 0.3, H, (0, D / 2 + 0.15, H / 2), "stone")
    b.p("wall_left", f"box(0.3,{D},{H}) | cut(box(0.6,1.2,2.4), at=(0,-1.5,{1.2 - H / 2:.3f}))", (-W / 2 - 0.15, 0, H / 2), "stone")
    b.box("wall_right", 0.3, D, H, (W / 2 + 0.15, 0, H / 2), "stone")
    b.box("arch_lintel", 0.4, 1.4, 0.2, (-W / 2 - 0.15, -1.5, 2.5), "stone_dark")
    throne(b.sub("throne_", 0, D / 2 - 1.0, 0, 0))
    b.box("runner", 1.4, D - 2.0, 0.012, (0, -1.0, 0.006), "velvet")
    for x in (-1.6, 1.6):
        banner(b.sub(f"banner{int(x > 0)}_", x, D / 2, 0.6, 0))
    for i, y in enumerate((-2.5, 0.5, 2.8)):
        torch_sconce(b.sub(f"torchL{i}_", -W / 2, y, 0.2, 90))
        torch_sconce(b.sub(f"torchR{i}_", W / 2, y, 0.2, -90))
    table(b.sub("table_", 2.4, -1.5, 0, 90), 2.6, 1.0)
    for i, y in enumerate((-2.4, -1.5, -0.6)):
        chair(b.sub(f"chairA{i}_", 1.65, y, 0, -90))
        chair(b.sub(f"chairB{i}_", 3.15, y, 0, 90))
    treasure_chest(b.sub("chest_", -2.8, 3.4, 0, 30))
    candelabra(b.sub("candles_", 2.4, -1.5, 0.76, 0))


def place_graveyard(b):
    b.box("ground", 14.0, 12.0, 0.06, (0, 0, -0.03), "grass_dark")
    b.box("path", 1.6, 12.0, 0.02, (0, 0, 0.01), "dirt")
    rows = [(-4.5, 2.5), (-2.8, 2.5), (2.8, 2.5), (4.5, 2.5), (-4.5, 0.0), (-2.8, 0.0), (2.8, 0.0), (4.5, 0.0), (-4.5, -2.5), (2.8, -2.5), (4.5, -2.5)]
    for i, (x, y) in enumerate(rows):
        if i % 3 == 1:
            grave_cross(b.sub(f"cross{i}_", x, y, 0, (i * 7) % 11 - 5))
        else:
            gravestone(b.sub(f"stone{i}_", x, y, 0, (i * 5) % 9 - 4), 0.55 + 0.05 * (i % 3), 0.75 + 0.1 * (i % 2))
    for i, (x, y, h) in enumerate(((-6.0, 4.5, 3.8), (5.8, 3.8, 3.2), (6.0, -4.0, 4.0))):
        dead_tree(b.sub(f"tree{i}_", x, y, 0, i * 70), h)
    iron_gate(b.sub("gate_", 0, -5.8, 0, 0), 1.6)
    for i, x in enumerate((-2.55, -4.95)):
        iron_fence(b.sub(f"fenceL{i}_", x, -5.8, 0, 0))
    for i, x in enumerate((2.55, 4.95)):
        iron_fence(b.sub(f"fenceR{i}_", x, -5.8, 0, 0))
    # a small crypt at the back
    c = b.sub("crypt_", 0, 4.6, 0, 0)
    c.box("body", 2.6, 2.0, 2.2, (0, 0, 1.1), "stone")
    for s in (-1, 1):
        c.box("roof", 1.8, 2.2, 0.12, (s * 0.7, 0, 2.55), "stone_dark", ops=f"rot(0,{-s * 32},0)")
    c.box("ridge", 0.14, 2.2, 0.14, (0, 0, 3.0), "stone_dark")
    c.box("door", 0.9, 0.06, 1.6, (0, -1.02, 0.8), "iron")
    c.box("step", 1.4, 0.4, 0.12, (0, -1.2, 0.06), "stone_dark")
    lamp = b.sub("lamp_post_", 1.2, -4.2, 0, 0)
    lamp.box("post", 0.08, 0.08, 1.6, (0, 0, 0.8), "iron")
    old_lantern(b.sub("lantern_", 1.2, -4.2, 1.6, 0))


def false_front(b, w=5.0, d=4.0, h=3.4, mat="wood", sign="sign_white", saloon=False):
    b.box("body", w, d, h, (0, 0, h / 2), mat)
    b.box("facade", w + 0.2, 0.12, h + 1.4, (0, -d / 2 - 0.06, (h + 1.4) / 2), mat)
    b.box("facade_cap", w + 0.4, 0.2, 0.12, (0, -d / 2 - 0.06, h + 1.46), "wood_dark")
    b.box("sign_board", w * 0.7, 0.04, 0.55, (0, -d / 2 - 0.14, h + 0.75), sign)
    b.box("sign_text", w * 0.45, 0.01, 0.12, (0, -d / 2 - 0.165, h + 0.75), "ink")
    b.box("porch_roof", w + 0.2, 1.6, 0.08, (0, -d / 2 - 0.86, 2.6), "wood_dark", ops="rot(-6,0,0)")
    for x in (-w / 2 + 0.05, w / 2 - 0.05):
        b.box("porch_post", 0.12, 0.12, 2.6, (x, -d / 2 - 1.55, 1.3), "wood_dark")
    for x in (-w * 0.3, w * 0.3):
        b.box("window", 0.9, 0.06, 1.1, (x, -d / 2 - 0.15, 1.6), "glass" if not saloon else "lamp_glow")
        b.box("window_frame", 1.0, 0.04, 1.2, (x, -d / 2 - 0.13, 1.6), "wood_dark")
    if saloon:
        b.box("doorway", 1.2, 0.06, 2.2, (0, -d / 2 - 0.13, 1.1), "ink")
        for s in (-1, 1):
            b.box("bat_wing", 0.58, 0.04, 0.8, (s * 0.3, -d / 2 - 0.18, 1.2), "wood_light")
    else:
        door(b.sub("door_", 0, -d / 2 - 0.19, 0, 0), 1.0, 2.2, "wood")


def place_western_street(b):
    b.box("dirt", 18.0, 10.0, 0.05, (0, -2.0, -0.025), "dirt")
    b.box("boardwalk", 16.0, 1.8, 0.2, (0, 1.4, 0.1), "wood")
    for i in range(1, 32):
        b.box("board_line", 0.01, 1.8, 0.002, (-8 + i * 0.5, 1.4, 0.201), "wood_dark")
    false_front(b.sub("saloon_", -4.5, 4.3, 0.2, 0), 6.0, 4.0, 3.6, "wood", "mustard", True)
    false_front(b.sub("store_", 2.5, 4.3, 0.2, 0), 5.0, 4.0, 3.2, "wood_light", "sign_white")
    hitching_post(b.sub("hitch_", -4.5, -0.3, 0, 0))
    water_trough(b.sub("trough_", -1.2, -0.3, 0, 0))
    wanted_board(b.sub("notice_", 6.4, 0.9, 0.2, 0))
    wagon_wheel(b.sub("wheel_", 1.0, 2.25, 0.2, 0))
    barrel(b.sub("barrelA_", 5.1, 2.0, 0.2, 0))
    barrel(b.sub("barrelB_", 5.7, 2.1, 0.2, 0))
    crate(b.sub("crate_", 4.6, 1.2, 0.2, 0), 0.5)
    for i, (x, y, h) in enumerate(((-7.5, -4.5, 2.0), (7.0, -5.0, 1.6), (-2.0, -6.0, 1.4))):
        cactus(b.sub(f"cactus{i}_", x, y, 0, i * 60), h)
    hay_cart(b.sub("cart_", 3.0, -3.5, 0, 75))


def place_living_room(b):
    W, D, H = room_shell(b, W=5.0, D=4.5, wall="wall", win_x=1.0)
    fireplace(b.sub("fire_", -W / 2, 0.4, 0, -90))
    sofa(b.sub("sofa_", 0.6, -0.9, 0, 0))
    armchair(b.sub("armchair_", -1.1, -1.2, 0, 45))
    low_table(b.sub("table_", 0.6, 0.2, 0, 0))
    floor_lamp(b.sub("lamp_", 2.0, -1.6, 0, 0))
    potted_plant(b.sub("plant_", 2.1, 1.85, 0, 0))
    bookshelf(b.sub("shelf_", -0.6, D / 2 - 0.15, 0, 0))
    rug(b.sub("rug_", 0.4, -0.2, 0, 0))
    picture_frame(b.sub("pic_", 1.0, D / 2 - 0.015, 1.65 + 0.35, 0), 0.7, 0.5)
    b.box("ceiling_beam", W, 0.14, 0.12, (0, 0, H + 0.06), "wall")
    ceiling_lamp(b.sub("light_", 0, 0, H, 0))


def place_classroom(b):
    W, D, H = room_shell(b, W=7.0, D=6.0, H=3.0, wall="wall", win_x=-1.8)
    chalkboard(b.sub("board_", 1.4, D / 2, 0, 0))
    desk(b.sub("teacher_", 1.4, D / 2 - 1.1, 0, 180))
    globe(b.sub("globe_", 1.0, D / 2 - 1.1, 0.77, 0))
    stack_of_books(b.sub("books_", 1.75, D / 2 - 1.05, 0.77, 0))
    for r in range(3):
        for c in range(4):
            school_desk(b.sub(f"desk{r}{c}_", -2.4 + c * 1.5, 0.9 - r * 1.35, 0, 180))
    locker(b.sub("lockers_", -W / 2 + 0.23, -1.2, 0, -90), 4)
    potted_plant(b.sub("plant_", W / 2 - 0.4, -2.5, 0, 0))
    wall_clock(b.sub("clock_", -0.6, D / 2 - 0.025, 2.4, 0))
    b.box("ceiling_beam", W, 0.14, 0.12, (0, 0, H + 0.06), "wall")
    for i, x in enumerate((-1.8, 1.8)):
        ceiling_lamp(b.sub(f"light{i}_", x, 0, H, 0))


def place_harbour(b):
    b.box("sea", 18.0, 14.0, 0.04, (0, -2.0, -0.6), "sea")
    b.box("quay", 18.0, 4.0, 0.6, (0, 5.0, -0.3), "stone")
    b.box("quay_edge", 18.0, 0.3, 0.1, (0, 3.1, 0.05), "stone_dark")
    # a wooden jetty out over the water, on posts
    b.box("jetty", 2.4, 8.0, 0.12, (0, -0.9, 0.0), "wood")
    for i in range(1, 16):
        b.box("plank_line", 2.4, 0.01, 0.002, (0, -4.9 + i * 0.5, 0.061), "wood_dark")
    for y in (-4.6, -2.6, -0.6, 1.4):
        for x in (-1.1, 1.1):
            b.p("pile", "cyl(0.1,0.8,segs=12)", (x, y, -0.36), "wood_dark")
    bollard(b.sub("bollardA_", -1.0, -4.4, 0.06, 0))
    bollard(b.sub("bollardB_", 1.0, -1.5, 0.06, 0))
    rowboat(b.sub("boat_", 2.4, -3.0, -0.58, 90))
    anchor(b.sub("anchor_", -3.5, 4.2, 0, 0))
    lighthouse(b.sub("lighthouse_", 6.5, 5.0, 0, 0))
    crate(b.sub("crateA_", -5.5, 4.4, 0, 0))
    crate(b.sub("crateB_", -6.1, 4.5, 0, 0), 0.45)
    barrel(b.sub("barrel_", -4.6, 4.6, 0, 0))
    street_lamp(b.sub("lamp_", 1.6, 3.6, 0, 0))


def place_campsite(b):
    b.box("ground", 14.0, 12.0, 0.06, (0, 0, -0.03), "grass")
    b.box("clearing", 6.0, 5.0, 0.02, (0, 0, 0.01), "dirt")
    tent(b.sub("tent_", -1.2, 1.4, 0.02, -20))
    campfire(b.sub("fire_", 0.8, -0.6, 0.02, 0))
    log_seat(b.sub("logA_", 0.8, -1.8, 0.02, 0))
    log_seat(b.sub("logB_", 2.2, -0.4, 0.02, 80))
    old_lantern(b.sub("lantern_", 2.3, -0.4, 0.38, 0))
    suitcase(b.sub("pack_", -2.3, -0.4, 0.02, 30))
    for i, (x, y, h) in enumerate(((-5.0, 3.6, 5.0), (4.6, 4.2, 4.4), (-5.5, -3.5, 4.0), (5.2, -3.0, 5.2), (-2.5, 5.0, 3.8), (1.8, 5.2, 4.6))):
        tree(b.sub(f"tree{i}_", x, y, 0, 0), h)
    for i, (x, y) in enumerate(((-3.6, 2.8), (3.6, 2.4), (-4.2, -1.2), (3.8, -4.6))):
        bush(b.sub(f"bush{i}_", x, y, 0, 0))


def place_interrogation_room(b):
    W, D, H = room_shell(b, W=4.0, D=4.0, H=2.8, wall="stone_dark", win_x=-0.8, floor="metal_dark")
    metal_table(b.sub("table_", 0, 0.2, 0, 0))
    chair(b.sub("chairA_", 0, -0.45, 0, 0))
    chair(b.sub("chairB_", 0, 0.85, 0, 180))
    filing_cabinet(b.sub("cabinet_", 1.6, 1.6, 0, 0))
    b.box("ceiling_beam", W, 0.14, 0.12, (0, 0.2, H + 0.06), "stone_dark")
    bare_bulb(b.sub("bulb_", 0, 0.2, H, 0))
    b.box("mirror", 1.4, 0.02, 0.8, (-W / 2 + 0.01, -0.6, 1.5), "ink", ops="rot(0,0,90)")


def place_detective_office(b):
    W, D, H = room_shell(b, W=4.5, D=4.5, wall="wall_blue", win_x=-0.6)
    desk(b.sub("desk_", -0.5, 0.9, 0, 180))
    chair(b.sub("chair_", -0.5, 1.5, 0, 180))
    chair(b.sub("visitor_", -0.3, 0.05, 0, 0))
    typewriter(b.sub("typewriter_", -0.2, 0.85, 0.77, 180))
    desk_lamp(b.sub("lamp_", -0.95, 0.75, 0.77, 180))
    telephone(b.sub("phone_", -0.7, 1.1, 0.77, 180))
    filing_cabinet(b.sub("cabinet_", 1.7, 1.85, 0, 0))
    coat_rack(b.sub("rack_", 1.8, -1.2, 0, 0))
    evidence_board(b.sub("board_", -W / 2, -0.4, 0, -90))
    b.box("ceiling_beam", W, 0.14, 0.12, (0, 0.3, H + 0.06), "wall_blue")
    ceiling_lamp(b.sub("light_", 0, 0.3, H, 0))


GENRE_PLACES = [
    ("ship_bridge", "Spaceship bridge (sci-fi)", place_ship_bridge), ("castle_hall", "Castle hall (fantasy)", place_castle_hall),
    ("graveyard", "Graveyard (horror)", place_graveyard), ("western_street", "Western street (western)", place_western_street),
    ("living_room", "Living room (home and cozy)", place_living_room), ("classroom", "Classroom (school)", place_classroom),
    ("harbour", "Harbour (sea)", place_harbour), ("campsite", "Campsite (outdoors)", place_campsite),
    ("interrogation_room", "Interrogation room (crime)", place_interrogation_room), ("detective_office", "Detective office (noir)", place_detective_office),
]


PROPS += GENRE_PROPS
PLACES += GENRE_PLACES


def write(path, title, build):
    b = B()
    build(b)
    with open(path, "w") as f:
        f.write(f"# Boot Crumb {title}  (Sculta-Pipe, Z-up, metres, front faces -Y) — generated by gen_props.py, edit there\n")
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
