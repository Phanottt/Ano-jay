"""tp_traveller: "the man from Taured" as a detailed 3D character, built from the kit's cast design.

Design source (taured_story_and_cast.zip, CAST.md + palette.ts): dark fedora with a pinched crown, short dark beard and
moustache, taupe suit, white shirt, red tie, brown briefcase with silver clasps, maroon passport. Nothing on him is amber.

    a = build_traveller(expr="calm", pose="offer")        # returns a tp_props2.Asset (root + parts)
"""
import math
import random

import numpy as np

import bpy
import bmesh
from mathutils import Vector, Matrix, noise
from mathutils.kdtree import KDTree

from tp_lib import (PAL, hexc, NT, principled, mat_new, painted_metal, simple_mat, obj_from_bm, lathe, box_bm, tube_curve, empty,
                    glass_mat, emission_mat)
import tp_props2 as P
from tp_char import limb, garment, strip_between, hand, shoe, catmull

# --- the cast palette (taured/palette.ts)
C = dict(fedora="#3A3530", band="#1E1B19", suit="#7A7064", suit_shade="#5F574D", trousers="#615950", shirt="#E9EEF2", tie="#7A3B3B",
         beard="#4A3D33", skin="#E8C4A0", case="#5A4232", case_shade="#45321F", clasp="#B8C2CC", passport="#6B2E3A", page="#E3DCCB",
         blush="#E8A89A", shoe="#15110E")
HEAD_Z = 1.615


# --------------------------------------------------------------------------- materials
def skin_mat(name="TravSkin"):
    """Skin: subsurface, pores, blush on cheeks / nose / ears, shaded lower face where the beard grows."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    sx = nt.node("ShaderNodeSeparateXYZ")
    nt.link(o, sx.inputs["Vector"])
    X, Y, Z = sx.outputs["X"], sx.outputs["Y"], sx.outputs["Z"]
    base = nt.mix(nt.rng(nt.noise(40.0, 4.0, 0.5, vec=o), 0.3, 0.7, 0.0, 1.0), hexc(C["skin"], 0.66), hexc(C["skin"], 0.78))
    cheek = nt.math("MULTIPLY", nt.rng(nt.math("ABSOLUTE", X), 0.035, 0.07, 0.0, 1.0), nt.rng(Z, -0.07, -0.01, 0.0, 1.0))
    cheek = nt.math("MULTIPLY", cheek, nt.rng(Y, 0.0, -0.08, 0.0, 1.0))
    col = nt.mix(nt.math("MULTIPLY", cheek, 0.35), base, hexc(C["blush"]))
    nose = nt.math("MULTIPLY", nt.rng(Z, -0.02, -0.04, 0.0, 1.0), nt.rng(nt.math("ABSOLUTE", X), 0.03, 0.0, 0.0, 1.0))
    col = nt.mix(nt.math("MULTIPLY", nose, 0.28), col, hexc("#D88F80"))
    shade = nt.math("MULTIPLY", nt.rng(Z, -0.01, -0.05, 0.0, 0.85), nt.rng(Y, 0.03, -0.02, 0.0, 1.0))      # beard shadow
    shade = nt.math("MULTIPLY", shade, nt.rng(nt.noise(180.0, 3.0, 0.6, vec=o), 0.35, 0.65, 0.6, 1.0))
    col = nt.mix(shade, col, hexc("#6E5B4C"))
    pores = nt.voronoi(900.0, "F1", "Distance", vec=o)
    fine = nt.noise(500.0, 4.0, 0.55, vec=o)
    nrm = nt.bump(nt.math("ADD", nt.math("MULTIPLY", nt.rng(pores, 0.2, 0.5, 0.0, 1.0), 0.5), nt.math("MULTIPLY", fine, 0.5)), 0.12, 0.0015)
    b = principled(nt, col, nt.rng(nt.noise(30.0, 3.0, 0.5, vec=o), 0.3, 0.7, 0.42, 0.62), 0.0, nrm)
    b.inputs["Subsurface Weight"].default_value = 0.55
    b.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
    b.inputs["Subsurface Scale"].default_value = 0.012
    b.inputs["Specular IOR Level"].default_value = 0.5
    b.inputs["Coat Weight"].default_value = 0.06
    b.inputs["Coat Roughness"].default_value = 0.35
    return m


def wool_mat(name, color, shade, weave=300.0, wear=0.5, twill=True):
    """Tailored wool: diagonal twill, flannel mottling, soft sheen, lighter worn edges, darker in folds."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    if twill:
        wv = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="DIAGONAL")
        wv.inputs["Scale"].default_value = weave
        wv.inputs["Distortion"].default_value = 0.6
        wv.inputs["Detail"].default_value = 2.0
        nt.link(o, wv.inputs["Vector"])
        tw = wv.outputs["Fac"]
    else:
        tw = nt.noise(weave, 3.0, 0.5, vec=o)
    mott = nt.noise(14.0, 6.0, 0.6, vec=o)
    col = nt.mix(nt.rng(nt.math("ADD", nt.math("MULTIPLY", mott, 0.7), nt.math("MULTIPLY", tw, 0.3)), 0.25, 0.8, 0.0, 1.0),
                 hexc(shade), hexc(color))
    edge = nt.edge_mask(0.004, 0.86)
    col = nt.mix(nt.math("MULTIPLY", edge, wear * 0.5), col, hexc(color, 1.35))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.05), (1, 1, 1), hexc("#2B2620")), 1.0)
    fuzz = nt.noise(700.0, 2.0, 0.5, vec=o)
    nrm = nt.bump(nt.math("ADD", nt.math("MULTIPLY", tw, 0.6), nt.math("MULTIPLY", fuzz, 0.4)), 0.35, 0.0008)
    b = principled(nt, col, 0.88, 0.0, nrm)
    b.inputs["Sheen Weight"].default_value = 0.7
    b.inputs["Sheen Roughness"].default_value = 0.4
    b.inputs["Sheen Tint"].default_value = (0.85, 0.85, 0.9, 1.0)
    return m


def felt_mat(name="Felt"):
    """Fur-felt hat: very fine fuzz, dusty on top, lighter rubbed edges, sheen."""
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    col = nt.mix(nt.rng(nt.noise(9.0, 5.0, 0.6, vec=o), 0.3, 0.7, 0.0, 1.0), hexc("#2E2A26"), hexc(C["fedora"], 1.05))
    edge = nt.edge_mask(0.003, 0.88)
    col = nt.mix(nt.math("MULTIPLY", edge, 0.55), col, hexc("#6A6055"))
    dust = nt.snow_mask(0.7, 5.0, o)
    col = nt.mix(nt.math("MULTIPLY", dust, 0.22), col, hexc("#8C8579"))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.04), (1, 1, 1), hexc("#1C1916")), 1.0)
    fuzz = nt.noise(1200.0, 2.0, 0.5, vec=o)
    nrm = nt.bump(nt.math("ADD", fuzz, nt.math("MULTIPLY", nt.noise(60.0, 4.0, 0.6, vec=o), 0.6)), 0.4, 0.0006)
    b = principled(nt, col, 0.9, 0.0, nrm)
    b.inputs["Sheen Weight"].default_value = 1.0
    b.inputs["Sheen Roughness"].default_value = 0.5
    return m


def ribbon_mat(name="Grosgrain", color=C["band"]):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    rib = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Z")
    rib.inputs["Scale"].default_value = 520.0
    rib.inputs["Distortion"].default_value = 0.0
    nt.link(o, rib.inputs["Vector"])
    col = nt.mix(nt.rng(rib.outputs["Fac"], 0.3, 0.8, 0.0, 1.0), hexc(color, 0.7), hexc(color, 1.5))
    b = principled(nt, col, 0.5, 0.0, nt.bump(rib.outputs["Fac"], 0.5, 0.0006))
    b.inputs["Sheen Weight"].default_value = 0.8
    return m


def silk_mat(name="Tie", color=C["tie"]):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    st = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="DIAGONAL")
    st.inputs["Scale"].default_value = 38.0
    st.inputs["Distortion"].default_value = 0.0
    nt.link(o, st.inputs["Vector"])
    stripe = nt.rng(st.outputs["Fac"], 0.48, 0.52, 0.0, 1.0)
    col = nt.mix(stripe, hexc(color), hexc("#9A5656"))
    weave = nt.noise(900.0, 2.0, 0.5, vec=o)
    b = principled(nt, col, 0.32, 0.0, nt.bump(weave, 0.15, 0.0005))
    b.inputs["Sheen Weight"].default_value = 1.0
    b.inputs["Sheen Roughness"].default_value = 0.3
    b.inputs["Anisotropic"].default_value = 0.4
    return m


def cotton_mat(name="Shirt"):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    wa = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="X")
    wa.inputs["Scale"].default_value = 700.0
    nt.link(o, wa.inputs["Vector"])
    wb = nt.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="Z")
    wb.inputs["Scale"].default_value = 700.0
    nt.link(o, wb.inputs["Vector"])
    weave = nt.math("ADD", wa.outputs["Fac"], wb.outputs["Fac"])
    col = nt.mix(nt.rng(nt.noise(6.0, 4.0, 0.5, vec=o), 0.3, 0.7, 0.0, 1.0), hexc("#CBD2D9"), hexc(C["shirt"]))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.05), (1, 1, 1), hexc("#7A7F86")), 1.0)
    b = principled(nt, col, 0.78, 0.0, nt.bump(weave, 0.3, 0.0004))
    b.inputs["Sheen Weight"].default_value = 0.5
    return m


def leather_mat(name, color, shade, grain=260.0, wear=0.8, rough=0.48, coat=0.18, scuff=0.5):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    g = nt.voronoi(grain, "F1", "Distance", vec=nt.warp(o, 0.02, 90.0, 2.0))
    n1 = nt.noise(6.0, 6.0, 0.6, vec=o)
    col = nt.mix(nt.rng(n1, 0.3, 0.7, 0.0, 1.0), hexc(shade), hexc(color))
    edge = nt.edge_mask(0.005, 0.86)
    worn = nt.math("MAXIMUM", nt.math("MULTIPLY", edge, wear), nt.math("MULTIPLY", nt.rng(nt.noise(18.0, 6.0, 0.7, vec=o), 0.58, 0.72, 0.0, 1.0), scuff))
    col = nt.mix(nt.math("MULTIPLY", worn, 0.7), col, hexc(color, 2.0))
    col = nt.mul_col(col, nt.mix(nt.cavity(0.04), (1, 1, 1), hexc("#1B1008")), 1.0)
    creases = nt.noise(14.0, 4.0, 0.6, vec=nt.mapping(o, (1.0, 1.0, 4.0)))
    nrm = nt.bump(nt.math("ADD", nt.math("MULTIPLY", nt.rng(g, 0.1, 0.6, 0.0, 1.0), 0.6), nt.math("MULTIPLY", creases, 0.8)), 0.5, 0.0012)
    b = principled(nt, col, nt.math("SUBTRACT", rough, nt.math("MULTIPLY", worn, -0.2)), 0.0, nrm)
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.3
    return m


def eye_mats():
    """Sclera (slightly veined), iris + pupil (radial pattern), glassy cornea."""
    ms = mat_new("EyeBall")
    nt = NT(ms)
    o = nt.coords("Object")
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(o, sep.inputs["Vector"])
    X, Y, Z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    r = nt.math("DIVIDE", nt.math("SQRT", nt.math("ADD", nt.math("MULTIPLY", X, X), nt.math("MULTIPLY", Z, Z))), 0.0148)
    front = nt.rng(Y, -0.002, -0.006, 0.0, 1.0)                           # iris faces -Y
    iris_m = nt.math("MULTIPLY", nt.rng(r, 0.46, 0.40, 0.0, 1.0), front)
    ang = nt.math("ADD", nt.math("MULTIPLY", nt.noise(26.0, 3.0, 0.5, vec=nt.mapping(o, (1.0, 0.0, 1.0))), 1.0), 0.0)
    iris_col = nt.mix(nt.rng(r, 0.12, 0.42, 0.0, 1.0), hexc("#7A5232"), hexc("#2F1D10"))
    iris_col = nt.mix(nt.rng(ang, 0.3, 0.7, 0.0, 0.5), iris_col, hexc("#9A7448"))
    pupil = nt.math("MULTIPLY", nt.rng(r, 0.22, 0.16, 0.0, 1.0), front)
    sclera = nt.mix(nt.rng(nt.noise(40.0, 4.0, 0.6, vec=o), 0.4, 0.8, 0.0, 0.25), hexc("#EDE6E0"), hexc("#D9A9A0"))
    col = nt.mix(iris_m, sclera, iris_col)
    col = nt.mix(pupil, col, (0.01, 0.01, 0.01))
    b = principled(nt, col, 0.25, 0.0)
    b.inputs["Subsurface Weight"].default_value = 0.2
    b.inputs["Subsurface Scale"].default_value = 0.004
    cornea = glass_mat("Cornea", tint="#FFFFFF", rough=0.01, ior=1.38, dirt=0.0)
    return ms, cornea


# --------------------------------------------------------------------------- expressions
EXPR = {
    # up / lo = fraction of the eyeball COVERED by the upper / lower lid (0 = wide open); bh = both brows up(+)/down(-) in m;
    # bi = inner ends raised(+)/lowered(-); ba = left brow extra raise; sm = smile(+)/frown(-); op = mouth open 0..1;
    # look = eye direction (x, z); tilt = head roll in degrees
    "calm":      dict(up=0.28, lo=0.08, bh=0.000, bi=0.000, ba=0.000, sm=0.15, op=0.00, look=(0.0, 0.0), tilt=0.0),
    "smile":     dict(up=0.40, lo=0.34, bh=0.006, bi=0.003, ba=0.000, sm=1.40, op=0.15, look=(0.2, 0.0), tilt=3.0),
    "puzzled":   dict(up=0.26, lo=0.08, bh=0.004, bi=0.006, ba=0.016, sm=-0.40, op=0.00, look=(-0.6, 0.2), tilt=-9.0),
    "shocked":   dict(up=0.00, lo=0.00, bh=0.022, bi=0.008, ba=0.000, sm=0.00, op=1.00, look=(0.0, 0.0), tilt=0.0),
    "insistent": dict(up=0.38, lo=0.20, bh=-0.011, bi=-0.012, ba=0.000, sm=-0.10, op=0.35, look=(0.0, 0.0), tilt=2.0),
    "uneasy":    dict(up=0.30, lo=0.10, bh=0.006, bi=0.012, ba=0.000, sm=-0.50, op=0.00, look=(0.5, -0.15), tilt=-4.0),
}


# --------------------------------------------------------------------------- head
def _gauss(p, c, s, amp):
    return amp * math.exp(-(((p.x - c[0]) / s[0]) ** 2 + ((p.y - c[1]) / s[1]) ** 2 + ((p.z - c[2]) / s[2]) ** 2) * 0.5)


FEATURES = [  # (centre, sigma, amplitude); x mirrored
    ((0.034, -0.088, 0.028), (0.022, 0.014, 0.010), 0.0075),      # brow ridge
    ((0.0, -0.086, 0.075), (0.050, 0.030, 0.040), 0.0040),        # forehead
    ((0.034, -0.083, 0.008), (0.015, 0.012, 0.012), -0.0105),     # eye socket
    ((0.034, -0.088, 0.027), (0.020, 0.010, 0.006), 0.0045),      # upper-lid fold
    ((0.034, -0.086, -0.011), (0.018, 0.010, 0.005), 0.0035),     # lower-lid bag
    ((0.018, -0.094, 0.010), (0.008, 0.010, 0.012), 0.0030),      # inner corner
    ((0.0, -0.098, 0.000), (0.008, 0.010, 0.022), 0.0112),        # nose bridge
    ((0.0, -0.111, -0.033), (0.010, 0.010, 0.009), 0.0125),       # nose tip
    ((0.016, -0.103, -0.038), (0.008, 0.009, 0.008), 0.0060),     # nose wings
    ((0.008, -0.108, -0.046), (0.005, 0.005, 0.004), -0.0050),    # nostrils
    ((0.058, -0.070, -0.018), (0.022, 0.022, 0.018), 0.0075),     # cheekbones
    ((0.050, -0.075, -0.056), (0.020, 0.020, 0.020), -0.0040),    # cheek hollow
    ((0.0, -0.100, -0.058), (0.020, 0.012, 0.008), 0.0025),       # upper lip pad
    ((0.0, -0.092, -0.106), (0.016, 0.016, 0.012), 0.0100),       # chin
    ((0.0, -0.100, -0.072), (0.030, 0.010, 0.0025), -0.0030),     # mouth groove
    ((0.085, -0.030, 0.030), (0.015, 0.040, 0.030), -0.0040),     # temples
    ((0.070, 0.000, -0.075), (0.020, 0.030, 0.020), 0.0050),      # jaw angle
]


def build_head(bm, smile=0.0):
    res = bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    for v in res["verts"]:
        d = v.co.normalized()
        p = Vector((d.x * 0.086, d.y * 0.098, d.z * 0.113))
        if d.z < -0.15:
            t = (-d.z - 0.15) / 0.85
            p.x *= 1 - 0.30 * t ** 1.2
            p.y *= 1 - 0.10 * t
        disp = 0.0
        for (c, s, a) in FEATURES:
            disp += _gauss(p, c, s, a)
            if c[0] != 0.0:
                disp += _gauss(p, (-c[0], c[1], c[2]), s, a)
        disp += 0.0035 * smile * (_gauss(p, (0.046, -0.086, -0.046), (0.018, 0.018, 0.016), 1.0) + _gauss(p, (-0.046, -0.086, -0.046), (0.018, 0.018, 0.016), 1.0))
        v.co = p + p.normalized() * disp
    bm.normal_update()


def region_points(bm, pred):
    return [(v.co.copy(), v.normal.copy()) for v in bm.verts if pred(v.co)]


def strands_from(pts, rg, per, length, width, down=0.4, out=0.2, offset=Vector((0, 0, HEAD_Z)), curl=0.006, dirfn=None, tangent=True):
    """Blades from surface points. tangent=True: hairs lie along the surface heading 'down' (gravity projected onto the skin),
    lifted off it by `out`; otherwise they point mostly along the normal."""
    P0, D, L, Wd, Bd = [], [], [], [], []
    g = Vector((0, 0, -1))
    for (p, n) in pts:
        t = g - n * g.dot(n)
        if t.length < 0.25:
            t = Vector((math.copysign(1, p.x + 1e-6), 0, 0)) - n * n.x
        t.normalize()
        for _ in range(per):
            q = p + Vector((rg.normal(0, 0.0016), rg.normal(0, 0.0016), rg.normal(0, 0.0016))) - n * 0.0012
            if tangent:
                d = t * (0.55 + down) + n * (0.18 + out) + Vector((rg.normal(0, 0.28), rg.normal(0, 0.28), rg.normal(0, 0.28)))
            else:
                d = n * (0.5 + out) + Vector((0, 0, -down)) + Vector((rg.normal(0, 0.25), rg.normal(0, 0.25), rg.normal(0, 0.25)))
            if dirfn:
                d = dirfn(q, n, d)
            d.normalize()
            P0.append(q + offset)
            D.append(d)
            L.append(rg.uniform(*length))
            Wd.append(rg.uniform(*width))
            Bd.append(np.array([rg.normal(0, curl), rg.normal(0, curl), -abs(rg.normal(0, curl)) * 1.3]))
    return (np.array([[p.x, p.y, p.z] for p in P0]), np.array([[d.x, d.y, d.z] for d in D]), np.array(L), np.array(Wd), np.array(Bd))


def hair_mat(name, color, rough=0.55):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    col = nt.mix(nt.rng(nt.noise(300.0, 2.0, 0.5, vec=o), 0.3, 0.7, 0.0, 1.0), hexc(color, 0.6), hexc(color, 1.25))
    b = principled(nt, col, rough, 0.0)
    b.inputs["Sheen Weight"].default_value = 0.4
    return m


# --------------------------------------------------------------------------- section helpers
JACKET = [(0.78, 0.185, 0.115), (0.90, 0.190, 0.120), (1.05, 0.172, 0.108), (1.20, 0.195, 0.118), (1.32, 0.215, 0.121),
          (1.42, 0.232, 0.108), (1.465, 0.150, 0.085), (1.49, 0.075, 0.070)]
SHIRT = [(1.00, 0.160, 0.098), (1.20, 0.183, 0.108), (1.32, 0.201, 0.110), (1.42, 0.215, 0.100), (1.465, 0.135, 0.078), (1.495, 0.066, 0.064)]


def sec(secs, z):
    zs = [s[0] for s in secs]
    return (float(np.interp(z, zs, [s[1] for s in secs])), float(np.interp(z, zs, [s[2] for s in secs])))


def front_open(z):
    return float(np.interp(z, [1.17, 1.20, 1.32, 1.42, 1.465, 1.49], [0.0, 0.04, 0.22, 0.36, 0.46, 0.5]))


def _child(rig, ob):
    ob.parent = rig
    ob.matrix_parent_inverse = Matrix.Identity(4)
    return ob


def _solid(ob, t, sub=0):
    s = ob.modifiers.new("solid", "SOLIDIFY")
    s.thickness = t
    s.offset = -1
    if sub:
        m = ob.modifiers.new("sub", "SUBSURF")
        m.levels = m.render_levels = sub


# --------------------------------------------------------------------------- the build
def build_traveller(expr="calm", pose="offer", seed=1, with_case=True, with_passport=True):
    rg = np.random.default_rng(seed)
    rng = random.Random(seed)
    ex = EXPR[expr]
    a = P.Asset("traveller")
    skin = skin_mat()
    felt = felt_mat()
    wool = wool_mat("SuitWool", C["suit"], C["suit_shade"], 300.0, 0.6)
    pants = wool_mat("TrouserWool", C["trousers"], "#4A433B", 260.0, 0.4)
    shirt_m = cotton_mat()
    tie_m = silk_mat()
    shoe_m = leather_mat("ShoeLeather", "#2A221C", C["shoe"], grain=300.0, wear=0.5, rough=0.2, coat=0.5, scuff=0.25)
    sole_m = simple_mat("ShoeSole", "#0E0B09", 0.7)
    hairm = hair_mat("BeardHair", C["beard"])
    browm = hair_mat("BrowHair", "#2E241C")
    scalpm = hair_mat("ScalpHair", "#2B221B")
    lipm = mat_new("Lips")
    nt = NT(lipm)
    lb = principled(nt, hexc("#B77C72"), 0.4, 0.0)
    lb.inputs["Subsurface Weight"].default_value = 0.5
    lb.inputs["Subsurface Scale"].default_value = 0.006
    eye_m, cornea_m = eye_mats()
    dark_m = simple_mat("MouthDark", "#240B0B", 0.5)
    teeth_m = simple_mat("Teeth", "#E8E2D2", 0.35)
    bpy.context.view_layer.update()
    rig = empty("head_rig", (0, 0.004, HEAD_Z), parent=a.root)
    rig.scale = (1.12, 1.12, 1.12)                                   # slightly large head: friendlier, matches the cast sheet
    rig.rotation_euler = (math.radians(-1.0), math.radians(ex["tilt"]), math.radians(-ex["look"][0] * 6))
    bpy.context.view_layer.update()

    def add_head(label, bm, mat, smooth=True, bevel=None):
        ob = obj_from_bm("%s_%s" % (a.name, label), bm, mat, smooth=smooth, bevel=bevel, parent=None)
        _child(rig, ob)
        a.objs.append(ob)
        return ob

    # ---- head, kd-tree for snapping features to the surface
    bm = bmesh.new()
    build_head(bm, ex["sm"])
    verts = [(v.co.copy(), v.normal.copy()) for v in bm.verts]
    kd = KDTree(len(verts))
    for i, (p, n) in enumerate(verts):
        kd.insert(p, i)
    kd.balance()

    def surf(x, z, ybias=0.0):
        co, i, d = kd.find(Vector((x, -0.1, z)))
        return co.y + ybias
    head = add_head("head", bm, skin)
    sd = head.modifiers.new("sub", "SUBSURF")
    sd.levels = sd.render_levels = 1

    # ---- eyes, lids
    for sgn in (-1, 1):
        ec = Vector((sgn * 0.034, -0.0735, 0.008))
        for label, r, mat in (("eye", 0.0148, eye_m), ("cornea", 0.0155, cornea_m)):
            b = bmesh.new()
            bmesh.ops.create_uvsphere(b, u_segments=32, v_segments=20, radius=r)
            ob = add_head("%s%d" % (label, sgn), b, mat)
            ob.location = ec
            ob.scale = (1.0, 0.8, 1.0)                           # seated in the socket, not a ping-pong ball
            ob.rotation_euler = (math.radians(-ex["look"][1] * 14), 0, math.radians(ex["look"][0] * 18))
        for label, keep_up, frac in (("lidU", True, ex["up"]), ("lidL", False, ex["lo"])):
            b = bmesh.new()
            bmesh.ops.create_uvsphere(b, u_segments=32, v_segments=20, radius=0.0163)
            zt = 0.0163 * (1 - 2 * frac) if keep_up else -0.0163 * (1 - 2 * frac)
            bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, zt), plane_no=(0, 0, 1),
                                   clear_inner=keep_up, clear_outer=not keep_up)
            for v in b.verts:
                v.co = Vector((v.co.x, v.co.y * 0.86, v.co.z)) + ec
            ob = add_head("%s%d" % (label, sgn), b, skin)
            _solid(ob, 0.0014)

    # ---- eyebrows
    def brow_pred(side):
        def f(p):
            ax = abs(p.x)
            if p.x * side <= 0 or not (0.008 < ax < 0.062) or p.y > -0.07:
                return False
            u = (ax - 0.008) / 0.054
            zb = 0.036 + 0.007 * math.sin(math.pi * u) + ex["bh"] + ex["bi"] * (1 - u) + (ex["ba"] if side > 0 else -ex["ba"] * 0.4) - 0.006 * u * u
            return abs(p.z - zb) < 0.0034
        return f
    for side in (-1, 1):
        pts = region_points_list(verts, brow_pred(side))
        arr = strands_from(pts, rg, 22, (0.010, 0.018), (0.0021, 0.0030), down=0.0, out=0.35, offset=Vector((0, 0, 0)), curl=0.0015, tangent=False,
                           dirfn=lambda q, n, d, side=side: Vector((side * 0.8, -0.05, 0.25)) + n * 0.6)
        ob = P.strands_mesh("%s_brow%d" % (a.name, side), *arr, browm, rig)
        ob.matrix_parent_inverse = Matrix.Identity(4)
        a.objs.append(ob)

    # ---- beard, moustache, scalp hair
    def in_mouth(p):
        return abs(p.x) < 0.031 and -0.076 < p.z < -0.049 and p.y < -0.078

    def beard_pred(p):
        if p.z > -0.022 and not (abs(p.x) > 0.068 and p.z < 0.012 and p.y > -0.045):
            return False
        if p.y > 0.03 and p.z > -0.075:
            return False
        if p.z > -0.05 and abs(p.x) < 0.024 and p.y < -0.07:
            return False
        if in_mouth(p) or (abs(p.x) < 0.04 and -0.054 < p.z < -0.040 and p.y < -0.075):
            return False
        return p.z > -0.128 and abs(p.x) < 0.088
    arr = strands_from(region_points_list(verts, beard_pred), rg, 6, (0.005, 0.013), (0.0013, 0.0019), down=0.6, out=0.05, offset=Vector((0, 0, 0)), curl=0.003)
    ob = P.strands_mesh(a.name + "_beard", *arr, hairm, rig)
    ob.matrix_parent_inverse = Matrix.Identity(4)
    a.objs.append(ob)
    mus = region_points_list(verts, lambda p: abs(p.x) < 0.04 and -0.054 < p.z < -0.040 and p.y < -0.078)
    arr = strands_from(mus, rg, 10, (0.010, 0.020), (0.0014, 0.0020), down=0.5, out=0.1, offset=Vector((0, 0, 0)), tangent=False,
                       dirfn=lambda q, n, d: Vector((math.copysign(0.7, q.x) * min(1.0, abs(q.x) / 0.02), -0.25, -0.6)) + n * 0.2)
    ob = P.strands_mesh(a.name + "_moustache", *arr, hairm, rig)
    ob.matrix_parent_inverse = Matrix.Identity(4)
    a.objs.append(ob)
    hair = region_points_list(verts, lambda p: -0.025 < p.z < 0.07 and ((p.y > 0.012) or (abs(p.x) > 0.072 and p.y > -0.035)))
    arr = strands_from(hair, rg, 5, (0.008, 0.016), (0.0015, 0.0022), down=0.6, out=0.05, offset=Vector((0, 0, 0)), curl=0.003)
    ob = P.strands_mesh(a.name + "_hair", *arr, scalpm, rig)
    ob.matrix_parent_inverse = Matrix.Identity(4)
    a.objs.append(ob)

    # ---- ears
    for sgn in (-1, 1):
        b = bmesh.new()
        r = bmesh.ops.create_uvsphere(b, u_segments=24, v_segments=16, radius=1.0)
        yaw = math.radians(16) * sgn
        for v in r["verts"]:
            d = v.co.copy()
            p = Vector((d.x * 0.011, d.y * 0.022, d.z * 0.032))
            outward = d.x * sgn
            if outward > 0.35:
                p.x -= sgn * 0.0065 * math.exp(-((d.y * 1.2) ** 2 + (d.z + 0.05) ** 2) * 2.2)
            p.x += sgn * 0.0012 * math.sin(d.z * 7) * (outward > 0.3)
            c, s = math.cos(yaw), math.sin(yaw)
            v.co = Vector((sgn * 0.0875 + p.x * c - p.y * s, 0.004 + p.x * s + p.y * c, -0.009 + p.z))
        ear = add_head("ear%d" % sgn, b, skin)
        ear.modifiers.new("sub", "SUBSURF").levels = 1

    # ---- lips and mouth
    zc = -0.0625
    for label, zoff, rad in (("lipU", 0.004, 0.0040), ("lipL", -0.004 - ex["op"] * 0.014, 0.0046)):
        pts = []
        for i in range(13):
            t = -1 + 2 * i / 12
            x = 0.026 * t
            z = zc + zoff + 0.0035 * (1 - t * t) * (1 if label == "lipU" else -0.7) + 0.0075 * ex["sm"] * t * t * (1.0 if abs(t) > 0.3 else 0.4)
            pts.append((x, surf(x, z, 0.0015), z))
        cu = tube_curve("%s_%s" % (a.name, label), pts, rad, lipm, parent=None)
        _child(rig, cu)
        a.objs.append(cu)
    if ex["op"] > 0.08:
        b = bmesh.new()
        n = 24
        w, h = 0.015 + 0.006 * ex["op"], 0.002 + 0.0085 * ex["op"]
        c0 = Vector((0, surf(0, zc - 0.002, 0.0006), zc - 0.001 - ex["op"] * 0.006))
        cv = b.verts.new(c0)
        ring = [b.verts.new((c0.x + w * math.cos(2 * math.pi * k / n), c0.y, c0.z + h * math.sin(2 * math.pi * k / n))) for k in range(n)]
        for k in range(n):
            b.faces.new((cv, ring[k], ring[(k + 1) % n]))
        add_head("mouth", b, dark_m, smooth=False)
        b = bmesh.new()
        box_bm(b, (0, c0.y - 0.0004, zc + 0.0025 - 0.0005), (0.017, 0.0016, 0.0035))
        add_head("teeth", b, teeth_m, smooth=False)

    # ---- the fedora: crown with a centre crease and front pinches, snap brim, grosgrain band
    HZ = 0.066
    H = 0.118
    rings = 11
    segs = 64
    crown = bmesh.new()
    rows = []

    def crown_pt(th, z, k):
        rx, ry = 0.099 * k, 0.112 * k
        return Vector((rx * math.sin(th), -ry * math.cos(th), z))
    for i in range(rings):
        t = i / (rings - 1)
        k = 1 - 0.13 * t ** 1.6
        rows.append([crown.verts.new(crown_pt(2 * math.pi * j / segs, H * t, k)) for j in range(segs)])
    caps = 8
    for c in range(1, caps + 1):
        rho = 1 - c / (caps + 0.35)
        z = H + 0.004 * (1 - rho * rho)
        rows.append([crown.verts.new(crown_pt(2 * math.pi * j / segs, z, 0.87 * rho)) for j in range(segs)])
    for ra, rb in zip(rows[:-1], rows[1:]):
        for j in range(segs):
            crown.faces.new((ra[j], rb[j], rb[(j + 1) % segs], ra[(j + 1) % segs]))
    for v in crown.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        wz = max(0.0, min(1.0, (z - (H - 0.05)) / 0.05)) ** 1.5
        z -= 0.030 * math.exp(-(x / 0.021) ** 2) * wz                           # the crease
        z -= 0.006 * math.exp(-(x / 0.021) ** 2) * wz * (y < 0)
        for sx in (-1, 1):                                                       # front pinches
            d2 = ((x - sx * 0.055) ** 2 + (y + 0.072) ** 2) / (0.017 ** 2)
            pull = 0.010 * math.exp(-d2 * 0.5) * max(0.0, min(1.0, (z - (H - 0.075)) / 0.04))
            x -= sx * pull
            y += pull * 0.5
        v.co = Vector((x, y + 0.0, z + HZ))
    bmesh.ops.recalc_face_normals(crown, faces=crown.faces[:])
    crownob = add_head("crown", crown, felt)
    _solid(crownob, 0.0025, 1)
    brim = bmesh.new()
    nb, sb = 9, 96
    brows = []
    for k in range(nb):
        t = k / (nb - 1)
        row = []
        for j in range(sb):
            th = 2 * math.pi * j / sb
            front = max(0.0, math.cos(th)) ** 2        # th=0 is the front (-Y)
            back = max(0.0, -math.cos(th)) ** 2
            width = 0.044 + 0.008 * front - 0.004 * back
            rin_x, rin_y = 0.099, 0.112
            rx = rin_x + width * t
            ry = rin_y + width * t
            lift = (-0.008 * front * t * t) + (0.012 * back * t * t) + 0.013 * (math.sin(th) ** 2) * t ** 3.0
            if t > 0.9:
                lift += 0.0045 * (t - 0.9) / 0.1
            row.append(brim.verts.new((rx * math.sin(th), -ry * math.cos(th), HZ + lift)))
        brows.append(row)
    for ra, rb in zip(brows[:-1], brows[1:]):
        for j in range(sb):
            brim.faces.new((ra[j], rb[j], rb[(j + 1) % sb], ra[(j + 1) % sb]))
    bmesh.ops.recalc_face_normals(brim, faces=brim.faces[:])
    brimob = add_head("brim", brim, felt)
    _solid(brimob, 0.0032, 1)
    band = bmesh.new()
    for z0, z1 in ((HZ + 0.004, HZ + 0.032),):
        for j in range(segs):
            th0, th1 = 2 * math.pi * j / segs, 2 * math.pi * (j + 1) / segs
            k0 = 1 + 0.0016
            vs = [band.verts.new(crown_pt(th0, z0, k0)), band.verts.new(crown_pt(th1, z0, k0)),
                  band.verts.new(crown_pt(th1, z1, k0 * (1 - 0.13 * (0.28 ** 1.6) / 1))), band.verts.new(crown_pt(th0, z1, k0 * (1 - 0.13 * (0.28 ** 1.6))))]
            band.faces.new(vs)
    bandob = add_head("band", band, ribbon_mat())
    _solid(bandob, 0.0022)
    bm = bmesh.new()                                                              # little bow and tails on the left
    P.frustum_bm(bm, (0.096, -0.016, HZ + 0.018), (0.108, -0.026, HZ + 0.018), 0.012, 0.008, 10)
    P.frustum_bm(bm, (0.098, -0.020, HZ + 0.016), (0.100, -0.030, HZ - 0.004), 0.007, 0.005, 8)
    add_head("bow", bm, ribbon_mat("Bow"))

    # ---- neck, collar, shirt, tie
    bm = bmesh.new()
    limb(bm, [(0, 0.016, 1.43), (0, 0.020, 1.50)], [0.051, 0.049], segs=24, steps=3)
    a.add("neck", bm, skin)
    bm = bmesh.new()
    garment(bm, [(1.435, 0.060, 0.058, 0, 0.012), (1.50, 0.058, 0.056, 0, 0.014)], lambda z: 0.40, segs=40)
    collar = a.add("collar", bm, shirt_m)
    _solid(collar, 0.003)
    bm = bmesh.new()
    for s_ in (-1, 1):
        va = [bm.verts.new(p) for p in ((s_ * 0.030, -0.052, 1.505), (s_ * 0.036, -0.058, 1.445), (s_ * 0.088, -0.083, 1.418), (s_ * 0.064, -0.068, 1.500))]
        bm.faces.new(va if s_ > 0 else va[::-1])
    wings = a.add("collar_wings", bm, shirt_m)
    _solid(wings, 0.003)
    bm = bmesh.new()
    garment(bm, [(z, hw, hd, 0, 0) for (z, hw, hd) in SHIRT], lambda z: 0.0, segs=56, e=2.3)
    a.add("shirt", bm, shirt_m, bevel=None)
    bm = bmesh.new()                                                              # tie: knot + blade following the shirt front
    left, right = [], []
    for z in np.linspace(1.445, 1.03, 24):
        hw, hd = sec(SHIRT, z)
        yfront = -hd - 0.007 + 0.0
        w = float(np.interp(z, [1.03, 1.06, 1.15, 1.30, 1.445], [0.001, 0.040, 0.040, 0.030, 0.016]))
        xs = 0.004 * math.sin(z * 14)
        left.append(Vector((xs - w, yfront - 0.002 * (1.0 if z < 1.3 else 0), z)))
        right.append(Vector((xs + w, yfront - 0.002 * (1.0 if z < 1.3 else 0), z)))
    strip_between(bm, left, right)
    tie = a.add("tie", bm, tie_m)
    _solid(tie, 0.004)
    bm = bmesh.new()
    res = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    hwk, hdk = sec(SHIRT, 1.43)
    for v in res["verts"]:
        v.co = Vector((v.co.x * 0.020, -hdk - 0.008 + v.co.y * 0.011, 1.432 + v.co.z * 0.017))
    a.add("tie_knot", bm, tie_m)

    # ---- jacket: open front above the waist button, lapels, collar, buttons, pockets
    bm = bmesh.new()
    garment(bm, [(z, hw, hd, 0, 0) for (z, hw, hd) in JACKET], front_open, segs=64, e=2.35, wobble=0.012, seed=seed)
    jacket = a.add("jacket", bm, wool)
    _solid(jacket, 0.007, 1)
    bm = bmesh.new()
    for s_ in (-1, 1):
        edge, outer = [], []
        for z in np.linspace(1.19, 1.465, 16):
            hw, hd = sec(JACKET, z)
            g = front_open(z)
            phi = g if s_ > 0 else 2 * math.pi - g
            from tp_char import superellipse
            E = superellipse(phi, hw, hd, 2.35)
            E.z = z
            eps = 0.01
            E2 = superellipse(phi + eps, hw, hd, 2.35)
            tg = (E2 - E).normalized() * (1 if s_ > 0 else -1)
            nrm = Vector((E.x / hw ** 2, E.y / hd ** 2, 0)).normalized()
            w = float(np.interp(z, [1.19, 1.26, 1.31, 1.36, 1.40, 1.44, 1.465], [0.008, 0.050, 0.070, 0.060, 0.042, 0.030, 0.018]))
            edge.append(E + nrm * 0.006)
            outer.append(E + tg * w + nrm * (0.007 + 0.006 * w / 0.07))
        strip_between(bm, edge, outer) if s_ > 0 else strip_between(bm, outer, edge)
    lap = a.add("lapels", bm, wool)
    _solid(lap, 0.0075, 1)
    bm = bmesh.new()
    garment(bm, [(1.475, 0.085, 0.078, 0, 0.0), (1.535, 0.083, 0.074, 0, 0.012)], lambda z: 0.52, segs=40)
    jc = a.add("jacket_collar", bm, wool)
    _solid(jc, 0.006, 1)
    bm = bmesh.new()
    for z in (1.115, 0.995):
        hw, hd = sec(JACKET, z)
        P.frustum_bm(bm, (0, -hd - 0.002, z), (0, -hd - 0.009, z), 0.0115, 0.0105, 16)
    a.add("buttons", bm, simple_mat("Horn", "#241C16", 0.25))
    bm = bmesh.new()
    for sx in (-1, 1):
        hw, hd = sec(JACKET, 0.93)
        P.board(bm, (sx * 0.098, -hd - 0.003, 0.93), (0.115, 0.008, 0.040), rng, 0.0004, sx * 0.05)
    hw, hd = sec(JACKET, 1.27)
    P.board(bm, (0.115, -hd - 0.002, 1.27), (0.092, 0.006, 0.016), rng, 0.0003, -0.14)
    pockets = a.add("pockets", bm, wool, bevel=0.0016)

    # ---- arms (sleeves, cuffs) and hands
    def sleeve(side, pts, radii, wr):
        bmx = bmesh.new()
        limb(bmx, pts, radii, segs=26, steps=12, wrinkle=wr, wr_range=(0.35, 0.85), seed=side)
        o = a.add("sleeve%d" % side, bmx, wool)
        _solid(o, 0.004)
        o.modifiers.new("sub", "SUBSURF").levels = 1
        cuff = Vector(pts[-1])
        d = (Vector(pts[-1]) - Vector(pts[-2])).normalized()
        bmc = bmesh.new()
        limb(bmc, [cuff - d * 0.012, cuff + d * 0.022], [radii[-1] * 0.93, radii[-1] * 0.9], segs=24, steps=2)
        a.add("cuff%d" % side, bmc, shirt_m)
    # character's LEFT (+X) carries the briefcase; RIGHT (-X) offers the passport
    L_sh, L_el, L_wr = (0.228, 0.0, 1.405), (0.300, 0.012, 1.135), (0.300, -0.018, 0.895)
    R_sh, R_el, R_wr = (-0.228, 0.0, 1.405), (-0.318, -0.135, 1.195), (-0.215, -0.370, 1.225)
    sleeve(1, [L_sh, L_el, L_wr], [0.068, 0.056, 0.047], 0.05)
    sleeve(-1, [R_sh, R_el, R_wr], [0.068, 0.056, 0.047], 0.05)
    bm = bmesh.new()
    for s_ in (-1, 1):
        res = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.062)
        for v in res["verts"]:
            v.co = Vector((s_ * 0.224 + v.co.x, v.co.y * 0.95, 1.388 + v.co.z * 0.8))
    a.add("shoulders", bm, wool)
    hb = bmesh.new()
    hand(hb, (L_wr[0], L_wr[1], L_wr[2] - 0.012), (0, 0.04, -1), (-1, 0, 0), side_sign=1.0, curls=(92, 98, 96, 92), thumb=(18, 24))
    hobj = a.add("hand_L", hb, skin)
    hobj.modifiers.new("sub", "SUBSURF").levels = 1
    fwd = (Vector(R_wr) - Vector(R_el)).normalized()
    hb = bmesh.new()
    hand(hb, (Vector(R_wr) + fwd * 0.012), fwd, (0, 0, 1), side_sign=-1.0, curls=(46, 52, 48, 44), thumb=(14, 20))
    hobj = a.add("hand_R", hb, skin)
    hobj.modifiers.new("sub", "SUBSURF").levels = 1

    # ---- trousers, shoes
    for s_ in (-1, 1):
        bm = bmesh.new()
        limb(bm, [(s_ * 0.095, 0.0, 0.915), (s_ * 0.101, -0.012 * (1 if s_ > 0 else 0.4), 0.50), (s_ * 0.100, 0.004, 0.118)],
             [0.093, 0.074, 0.061], segs=28, steps=12, wrinkle=0.045, wr_range=(0.1, 0.95), seed=3 + s_)
        leg = a.add("leg%d" % s_, bm, pants)
        _solid(leg, 0.004)
        leg.modifiers.new("sub", "SUBSURF").levels = 1
        bm = bmesh.new()
        limb(bm, [(s_ * 0.100, 0.004, 0.128), (s_ * 0.100, 0.004, 0.100)], [0.0655, 0.0655], segs=28, steps=2)
        a.add("hem%d" % s_, bm, pants)
        up, so = bmesh.new(), bmesh.new()
        shoe(up, so, (s_ * 0.100, 0.060 - (0.02 if s_ < 0 else 0.0), 0.0), yaw=s_ * 0.14)
        su = a.add("shoe%d" % s_, up, shoe_m, bevel=None)
        su.modifiers.new("sub", "SUBSURF").levels = 1
        a.add("sole%d" % s_, so, sole_m, bevel=0.0015)

    # ---- briefcase (hangs from the left hand), passport (in the right)
    if with_case:
        bar_x, bar_z = L_wr[0] - 0.052, 0.800
        case_m = leather_mat("Briefcase", C["case"], C["case_shade"], grain=240.0, wear=0.9, rough=0.5, coat=0.12)
        steel = painted_metal("ClaspSteel", paint="#9AA3AD", wear=1.0, rust=0.12, rough=0.28)
        cx, cy, cz = bar_x, -0.02, bar_z - 0.04 - 0.15
        bm = bmesh.new()
        box_bm(bm, (cx, cy, cz), (0.105, 0.43, 0.30))
        cs = a.add("case", bm, case_m, bevel=0.018)
        cs.modifiers[0].segments = 4
        bm = bmesh.new()
        box_bm(bm, (cx, cy, cz + 0.115), (0.112, 0.436, 0.075))
        a.add("case_flap", bm, case_m, bevel=0.012)
        bm = bmesh.new()
        for yy in (-0.12, 0.12):
            box_bm(bm, (cx - 0.054, cy + yy, cz + 0.07), (0.010, 0.034, 0.058))
            box_bm(bm, (cx - 0.060, cy + yy, cz + 0.045), (0.006, 0.014, 0.018))
        for yy in (-0.215, 0.215):
            for zz in (cz - 0.15, cz + 0.15):
                box_bm(bm, (cx, cy + yy, zz), (0.112, 0.014, 0.014))
        a.add("case_metal", bm, steel, bevel=0.0012)
        bm = bmesh.new()
        n_st = 44
        for k in range(n_st):                                     # stitching along the flap edge and corners
            tt = -0.205 + 0.41 * k / (n_st - 1)
            box_bm(bm, (cx - 0.0565, cy + tt, cz + 0.077), (0.002, 0.006, 0.0014))
            box_bm(bm, (cx + 0.0565, cy + tt, cz + 0.077), (0.002, 0.006, 0.0014))
        a.add("case_stitch", bm, simple_mat("Thread", "#B8A27C", 0.8))
        pts = [(bar_x, -0.02 + 0.075 * math.cos(math.pi * i / 16), cz + 0.15 + 0.012 + 0.032 * math.sin(math.pi * i / 16)) for i in range(17)]
        hcurve = tube_curve(a.name + "_handle", pts, 0.0085, case_m, parent=a.root)
        a.objs.append(hcurve)
        bm = bmesh.new()
        for yy in (-0.075, 0.075):
            P.frustum_bm(bm, (bar_x, cy + yy + 0.02, cz + 0.152), (bar_x, cy + yy + 0.02, cz + 0.17), 0.012, 0.008, 12)
        a.add("handle_mounts", bm, steel)
    if with_passport:
        pass_m = mat_new("PassportCover")
        nt = NT(pass_m)
        o = nt.coords("Object")
        cl = nt.mix(nt.rng(nt.noise(8.0, 4.0, 0.5, vec=o), 0.3, 0.7, 0.0, 1.0), hexc("#552330"), hexc(C["passport"]))
        weave = nt.noise(900.0, 2.0, 0.5, vec=o)
        principled(nt, cl, 0.62, 0.0, nt.bump(nt.math("ADD", weave, nt.noise(60.0, 3.0, 0.5, vec=o)), 0.4, 0.0005))
        pc = Vector(R_wr) + fwd * 0.118 + Vector((0.01, 0.0, 0.058))
        bm = bmesh.new()
        box_bm(bm, tuple(pc), (0.090, 0.008, 0.126), -0.18)
        pp = a.add("passport", bm, pass_m, bevel=0.0016)
        bm = bmesh.new()
        box_bm(bm, (pc.x + 0.0005, pc.y + 0.0035, pc.z), (0.083, 0.0045, 0.119), -0.18)
        a.add("passport_pages", bm, simple_mat("PassportPages", C["page"], 0.9), bevel=0.0006)
        silver = painted_metal("PassportFoil", paint="#B8C2CC", wear=0.4, rust=0.0, rough=0.3)
        cu = bpy.data.curves.new("passtext", "FONT")
        cu.body = "PASSPORT"
        cu.size = 0.0095
        cu.extrude = 0.0004
        cu.align_x = "CENTER"
        t = bpy.data.objects.new(a.name + "_passtext", cu)
        t.data.materials.append(silver)
        t.rotation_euler = (math.radians(90), 0, -0.18)
        t.location = (pc.x - 0.0003, pc.y - 0.0044, pc.z + 0.030)
        bpy.context.scene.collection.objects.link(t)
        t.parent = a.root
        t.matrix_parent_inverse = a.root.matrix_world.inverted()
        a.objs.append(t)
        bm = bmesh.new()
        lathe([(0.0145, -0.0006), (0.0185, -0.0006), (0.0185, 0.0006), (0.0145, 0.0006)], 36, close_loop=True, bm=bm)
        ca_, sa_ = math.cos(-0.18), math.sin(-0.18)
        for v in bm.verts:                                    # ring lies in the cover plane (XZ), thickness along Y
            lx, ly, lz = v.co.x, v.co.z, v.co.y
            v.co = Vector((pc.x + lx * ca_ - ly * sa_, pc.y - 0.0046 + lx * sa_ + ly * ca_, pc.z - 0.008 + lz))
        a.add("crest", bm, silver)
    bpy.context.view_layer.update()
    return a


def region_points_list(verts, pred):
    return [(p, n) for (p, n) in verts if pred(p)]
