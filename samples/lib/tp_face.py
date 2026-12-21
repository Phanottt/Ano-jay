"""tp_face: a more human face. One dense skin mesh (about 165k vertices) carries the brow ridge, nose, lips, nasolabial folds,
the carved eye openings (lids are skin, with a soft rim) and the mouth; vertex colours mark lid margins, lips and dark cavities
(nostrils, open mouth). Eyes sit behind the openings; lashes, brows, beard, moustache and hair are blade strands.

Head-local coordinates: origin at the head centre, +X to the character's left, -Y is the face, +Z up (metres).
"""
import math

import os
import numpy as np

import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.kdtree import KDTree

from tp_lib import PAL, hexc, NT, principled, mat_new, glass_mat, obj_from_bm, tube_curve, empty, box_bm
import tp_props2 as P

RX, RY, RZ = 0.077, 0.100, 0.114          # head ellipsoid half-sizes
EYE_R = 0.0118                             # eyeball radius (iris diameter = 0.49 of the eye)
EYE_X, EYE_Z, EYE_Y = 0.0315, 0.010, -0.0795
MOUTH_Z, MOUTH_W = -0.0655, 0.0245


def sstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def gauss(Pt, c, s, amp):
    return amp * np.exp(-0.5 * (((Pt[:, 0] - c[0]) / s[0]) ** 2 + ((Pt[:, 1] - c[1]) / s[1]) ** 2 + ((Pt[:, 2] - c[2]) / s[2]) ** 2))


# (centre, sigma, amplitude, mirrored) -> radial displacement of the skin
FEATURES = [
    ((0.034, -0.086, 0.027), (0.024, 0.014, 0.008), 0.0078, True),     # brow ridge (strong, straight)
    ((0.0, -0.089, 0.026), (0.012, 0.010, 0.008), 0.0030, False),      # glabella
    ((0.0, -0.088, 0.070), (0.050, 0.030, 0.035), 0.0035, False),      # forehead
    ((0.0, -0.094, 0.014), (0.010, 0.010, 0.008), -0.0040, False),     # nasion dip between the eyes
    ((0.0315, -0.0905, 0.0225), (0.017, 0.008, 0.0045), 0.0040, True), # upper-lid fold
    ((0.0315, -0.088, -0.0075), (0.017, 0.010, 0.0045), 0.0030, True), # lower-lid bag
    ((0.036, -0.088, -0.020), (0.016, 0.010, 0.008), -0.0020, True),   # infra-orbital hollow
    ((0.0, -0.1005, -0.004), (0.0070, 0.012, 0.024), 0.0125, False),   # nose bridge (long, narrow)
    ((0.0, -0.1000, -0.040), (0.0105, 0.0140, 0.0100), 0.0230, False),  # nose tip
    ((0.0165, -0.0970, -0.040), (0.0080, 0.012, 0.0090), 0.0120, True),  # alae
    ((0.0094, -0.0990, -0.0510), (0.0046, 0.0100, 0.0042), -0.0150, True),  # nostril openings
    ((0.0, -0.0990, -0.0500), (0.0042, 0.0100, 0.0060), 0.0080, False),     # columella
    ((0.0200, -0.1050, -0.0455), (0.0050, 0.0070, 0.0050), 0.0034, True),   # alar rim
    ((0.0, -0.1040, -0.0555), (0.0036, 0.008, 0.007), -0.0034, False),   # philtrum groove
    ((0.0052, -0.1040, -0.0555), (0.0026, 0.007, 0.007), 0.0020, True),   # philtrum columns
    ((0.0222, -0.1000, -0.040), (0.0030, 0.007, 0.012), -0.0048, True),  # alar crease (deeper)
    ((0.031, -0.0925, -0.056), (0.0060, 0.012, 0.020), -0.0035, True),   # nasolabial fold
    ((0.050, -0.076, -0.040), (0.022, 0.022, 0.022), 0.0060, True),      # malar fat (cheek)
    ((0.060, -0.066, -0.008), (0.016, 0.018, 0.014), 0.0062, True),      # cheekbone
    ((0.052, -0.072, -0.052), (0.016, 0.020, 0.020), -0.0042, True),     # hollow under the cheekbone
    ((0.0, -0.1015, -0.0605), (0.0160, 0.010, 0.006), 0.0065, False),    # upper-lip pad
    ((0.0, -0.0985, -0.0835), (0.0160, 0.008, 0.005), -0.0035, False),   # mentolabial dip
    ((0.0, -0.095, -0.1010), (0.0190, 0.014, 0.012), 0.0098, False),     # chin (square)
    ((0.066, -0.020, -0.088), (0.020, 0.030, 0.020), 0.0058, True),      # jaw angle (angular)
    ((0.074, -0.030, 0.030), (0.012, 0.040, 0.030), -0.0035, True),      # temples
]


def build_head_arrays(ex):
    """Return (P, tint) where P (N,3) are final vertex positions and tint (N,4) vertex colours; plus the topology bmesh."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1.0)
    D = np.array([[v.co.x, v.co.y, v.co.z] for v in bm.verts])
    Pt = D * np.array([RX, RY, RZ])
    t = np.clip((-D[:, 2] - 0.15) / 0.85, 0, 1)
    Pt[:, 0] *= 1 - 0.34 * t ** 1.25
    Pt[:, 1] *= 1 - 0.12 * t
    Nrm = Pt / np.linalg.norm(Pt, axis=1, keepdims=True)
    front = Pt[:, 1] < -0.02
    disp = np.zeros(len(Pt))
    sm, op = ex["sm"], ex["op"]
    for (c, s, a, mir) in FEATURES:
        disp += gauss(Pt, c, s, a)
        if mir:
            disp += gauss(Pt, (-c[0], c[1], c[2]), s, a)
    for sx in (-1, 1):                                                       # smile: lifted cheeks, deeper folds
        disp += gauss(Pt, (sx * 0.046, -0.083, -0.040), (0.018, 0.018, 0.016), 0.0050 * max(sm, 0.0))
        disp += gauss(Pt, (sx * 0.031, -0.0925, -0.056), (0.006, 0.012, 0.020), -0.0020 * max(sm, 0.0))
    tint = np.zeros((len(Pt), 4))
    x, z = Pt[:, 0], Pt[:, 2]
    # ---- eye openings (almond shaped; the upper boundary follows how much the upper lid covers the eye)
    for s_ in (-1, 1):
        u = (x - s_ * EYE_X) * s_
        uin, uout = -0.0140, 0.0150
        um = (u - 0.5 * (uin + uout)) / (0.5 * (uout - uin))
        shape = np.clip(1 - um ** 2, 0, 1) ** 0.75
        ht = 0.0064 * (1 - 1.55 * ex["up"]) + 0.0010
        hb = 0.0042 * (1 - 1.4 * ex["lo"]) + 0.0006
        zt = EYE_Z + ht * shape + 0.0014 * np.clip(um, 0, 1)
        zb = EYE_Z - hb * shape + 0.0008 * np.clip(um, 0, 1)
        sd = np.minimum.reduce([zt - z, z - zb, (u - uin) * 0.9, (uout - u) * 0.9])
        mask = sstep(0.0, 0.0016, sd) * front
        disp -= 0.0140 * mask
        tint[:, 0] += np.exp(-(((sd - 0.0002) / 0.0019) ** 2)) * front * (sd > -0.004)      # reddened lid margin
    # ---- lips + mouth
    ax = np.abs(x) / MOUTH_W
    inx = ax < 1.0
    edge = 1 - sstep(0.80, 1.0, ax)
    zm = MOUTH_Z + 0.0062 * sm * ax ** 2 - 0.0004 * (1 - ax ** 2)
    zm_low = zm - op * 0.0150 * np.sqrt(np.clip(1 - ax ** 2, 0, 1))
    up_h = 0.0050 * np.clip(1 - ax ** 2, 0, 1) ** 0.55 + 0.0014 * np.exp(-(x / 0.0055) ** 2)
    lo_h = 0.0086 * np.clip(1 - ax ** 2, 0, 1) ** 0.60
    fu = np.clip((z - zm) / np.maximum(up_h, 1e-6), 0, 1)
    fl = np.clip((zm_low - z) / np.maximum(lo_h, 1e-6), 0, 1)
    in_up = inx & (z > zm) & (z < zm + up_h) & front
    in_lo = inx & (z < zm_low) & (z > zm_low - lo_h) & front
    disp += np.where(in_up, 0.0052 * np.sin(np.pi * fu) ** 0.7 * edge, 0.0)
    disp += np.where(in_lo, 0.0062 * np.sin(np.pi * fl) ** 0.7 * edge, 0.0)
    tint[:, 1] = np.maximum(tint[:, 1], (in_up | in_lo) * 1.0)
    seam = np.exp(-(((z - zm) / 0.0008) ** 2)) * np.clip(1 - ax ** 2, 0, 1) ** 0.4 * front * (1 - min(op, 1.0))
    disp -= 0.0017 * seam
    tint[:, 2] = np.maximum(tint[:, 2], seam * 0.6)
    if op > 0.05:                                                              # open mouth: a dark pit between the lips
        opening = inx & (np.abs(x) < MOUTH_W * 0.86) & (z < zm) & (z > zm_low) & front
        w = sstep(0.0, 0.0012, np.minimum(zm - z, z - zm_low)) * sstep(0.0, 0.004, MOUTH_W * 0.86 - np.abs(x))
        disp -= 0.0125 * w * opening
        tint[:, 2] = np.maximum(tint[:, 2], opening * np.clip(w * 3, 0, 1))
    # corners of the mouth: a small dimple
    for sx in (-1, 1):
        disp += gauss(Pt, (sx * (MOUTH_W + 0.002), -0.0995, zm.mean() + 0.0050 * sm), (0.0030, 0.006, 0.0030), -0.0016)
    # nostril pits are dark
    for sx in (-1, 1):
        d2 = ((x - sx * 0.0085) / 0.0048) ** 2 + ((Pt[:, 2] + 0.0475) / 0.0038) ** 2
        tint[:, 2] = np.maximum(tint[:, 2], np.exp(-d2) * 0.95 * front)
    tint2 = np.zeros((len(Pt), 4))
    for sx in (-1, 1):
        socket = np.exp(-(((x - sx * 0.0335) / 0.019) ** 2 + ((z - 0.008) / 0.015) ** 2))
        bag = np.exp(-(((x - sx * 0.034) / 0.017) ** 2 + ((z + 0.011) / 0.0065) ** 2))
        tint2[:, 0] = np.maximum(tint2[:, 0], np.clip(socket * 0.75 + bag * 0.65, 0, 1) * front)
        nasal = np.exp(-(((np.abs(x) - 0.0175) / 0.0075) ** 2 + ((z + 0.040) / 0.013) ** 2)) * (x * sx > 0)
        tint2[:, 1] = np.maximum(tint2[:, 1], nasal * front)
        fold = np.exp(-(((x - sx * 0.031) / 0.0045) ** 2 + ((z + 0.056) / 0.020) ** 2))
        tint2[:, 2] = np.maximum(tint2[:, 2], fold * front)
    Pf = Pt + Nrm * disp[:, None]
    return bm, Pf, (tint, tint2), Nrm


# --------------------------------------------------------------------------- materials
def skin_mat_v2(name="TravSkin2", base="#E8C4A0", face=True):
    m = mat_new(name)
    nt = NT(m)
    o = nt.coords("Object")
    sx = nt.node("ShaderNodeSeparateXYZ")
    nt.link(o, sx.inputs["Vector"])
    X, Y, Z = sx.outputs["X"], sx.outputs["Y"], sx.outputs["Z"]
    at = nt.node("ShaderNodeAttribute", attribute_name="tint")
    sep = nt.node("ShaderNodeSeparateColor")
    nt.link(at.outputs["Color"], sep.inputs["Color"])
    lid, lip, dark = sep.outputs["Red"], sep.outputs["Green"], sep.outputs["Blue"]
    at2 = nt.node("ShaderNodeAttribute", attribute_name="tint2")
    sep2 = nt.node("ShaderNodeSeparateColor")
    nt.link(at2.outputs["Color"], sep2.inputs["Color"])
    sock, nasal, fold = sep2.outputs["Red"], sep2.outputs["Green"], sep2.outputs["Blue"]
    skin = nt.mix(nt.rng(nt.noise(35.0, 4.0, 0.5, vec=o), 0.3, 0.7, 0.0, 1.0), hexc(base, 0.62), hexc(base, 0.74))
    col = skin
    if face:
        # warm flush on cheeks, nose, ears; cooler, yellower forehead
        cheek = nt.math("MULTIPLY", nt.rng(nt.math("ABSOLUTE", X), 0.030, 0.062, 0.0, 1.0), nt.rng(Z, -0.065, -0.015, 0.0, 1.0))
        cheek = nt.math("MULTIPLY", cheek, nt.rng(Y, -0.02, -0.08, 0.0, 1.0))
        col = nt.mix(nt.math("MULTIPLY", cheek, 0.32), skin, hexc("#C97B6B"))
        nose = nt.math("MULTIPLY", nt.rng(Z, -0.018, -0.040, 0.0, 1.0), nt.rng(nt.math("ABSOLUTE", X), 0.025, 0.0, 0.0, 1.0))
        col = nt.mix(nt.math("MULTIPLY", nose, 0.30), col, hexc("#D88378"))
        eyes = nt.math("MULTIPLY", nt.rng(nt.math("ABSOLUTE", nt.math("SUBTRACT", nt.math("ABSOLUTE", X), 0.0315)), 0.022, 0.006, 0.0, 1.0),
                       nt.rng(nt.math("ABSOLUTE", nt.math("SUBTRACT", Z, 0.004)), 0.020, 0.006, 0.0, 1.0))
        col = nt.mix(nt.math("MULTIPLY", eyes, 0.18), col, hexc("#8B6A66"))                      # slightly darker, bluer eye sockets
        shade = nt.math("MULTIPLY", nt.rng(Z, -0.012, -0.045, 0.0, 0.8), nt.rng(Y, 0.03, -0.02, 0.0, 1.0))      # beard growth under the skin
        shade = nt.math("MULTIPLY", shade, nt.rng(nt.noise(260.0, 3.0, 0.6, vec=o), 0.35, 0.65, 0.55, 1.0))
        col = nt.mix(shade, col, hexc("#6A584B"))
        col = nt.mix(nt.math("MULTIPLY", sock, 0.62), col, hexc("#6E4D52"))                   # deep, slightly blue eye sockets and bags
        col = nt.mix(nt.math("MULTIPLY", nasal, 0.55), col, hexc("#B8665C"))                  # flushed nostril surround
        col = nt.mix(nt.math("MULTIPLY", fold, 0.30), col, hexc("#7A5148"))                   # nasolabial fold shadow
        ear = nt.math("MULTIPLY", nt.rng(nt.math("ABSOLUTE", X), 0.070, 0.082, 0.0, 1.0), 0.55)
        col = nt.mix(ear, col, hexc("#C5705F"))                                               # warm, red ears and head sides
        col = nt.mix(nt.math("MULTIPLY", lid, 0.55), col, hexc("#B4635A"))
        col = nt.mix(nt.math("MULTIPLY", lip, 0.85), col, hexc("#B26A62"))
        col = nt.mix(dark, col, hexc("#2B0F10"))
    cav = nt.cavity(0.012, 10)
    col = nt.mul_col(col, nt.mix(nt.math("MULTIPLY", cav, 0.9), (1, 1, 1), hexc("#8A4A40")), 1.0)
    pores = nt.voronoi(1100.0, "F1", "Distance", vec=o)
    fine = nt.noise(600.0, 4.0, 0.55, vec=o)
    wr = nt.rng(nt.noise(9.0, 4.0, 0.5, vec=nt.mapping(o, (1.0, 0.3, 4.0))), 0.4, 0.6, 0.0, 1.0)            # faint forehead lines
    nrm = nt.bump(nt.math("ADD", nt.math("ADD", nt.math("MULTIPLY", nt.rng(pores, 0.2, 0.5, 0.0, 1.0), 0.5), nt.math("MULTIPLY", fine, 0.4)),
                          nt.math("MULTIPLY", wr, 0.15)), 0.10, 0.0012)
    rough = nt.math("SUBTRACT", nt.rng(nt.noise(28.0, 3.0, 0.5, vec=o), 0.3, 0.7, 0.58, 0.40), nt.math("MULTIPLY", lip, 0.20))
    b = principled(nt, col, rough, 0.0, nrm)
    b.inputs["Subsurface Weight"].default_value = 0.6
    b.inputs["Subsurface Radius"].default_value = (1.0, 0.38, 0.22)
    b.inputs["Subsurface Scale"].default_value = 0.010
    b.inputs["Specular IOR Level"].default_value = 0.55
    b.inputs["Coat Weight"].default_value = 0.07
    b.inputs["Coat Roughness"].default_value = 0.30
    return m


def eye_mats_v2():
    ms = mat_new("EyeBall2")
    nt = NT(ms)
    o = nt.coords("Object")
    sep = nt.node("ShaderNodeSeparateXYZ")
    nt.link(o, sep.inputs["Vector"])
    X, Y, Z = sep.outputs["X"], sep.outputs["Y"], sep.outputs["Z"]
    R = EYE_R
    r = nt.math("DIVIDE", nt.math("SQRT", nt.math("ADD", nt.math("MULTIPLY", X, X), nt.math("MULTIPLY", Z, Z))), R)
    front = nt.rng(Y, -0.2 * R, -0.5 * R, 0.0, 1.0)
    limbal = nt.math("MULTIPLY", nt.rng(r, 0.50, 0.44, 0.0, 1.0), front)
    iris_m = nt.math("MULTIPLY", nt.rng(r, 0.47, 0.43, 0.0, 1.0), front)
    theta = nt.math("ARCTAN2", X, Z)
    fib_vec = nt.node("ShaderNodeCombineXYZ")
    nt.link(nt.math("MULTIPLY", theta, 5.0), fib_vec.inputs["X"])
    nt.link(nt.math("MULTIPLY", r, 3.0), fib_vec.inputs["Y"])
    fibres = nt.noise(14.0, 4.0, 0.6, vec=fib_vec.outputs["Vector"])
    crypts = nt.rng(nt.noise(34.0, 3.0, 0.5, vec=nt.mapping(o, (1.0, 0.0, 1.0))), 0.55, 0.75, 0.0, 0.6)
    iris = nt.mix(nt.rng(r, 0.10, 0.46, 0.0, 1.0), hexc("#9A6B3C"), hexc("#35200F"))
    iris = nt.mix(nt.rng(fibres, 0.35, 0.7, 0.0, 0.7), iris, hexc("#C79A5C"))
    iris = nt.mix(crypts, iris, hexc("#2A180B"))
    iris = nt.mix(nt.rng(r, 0.24, 0.17, 0.0, 0.6), iris, hexc("#B88F55"))               # collarette ring near the pupil
    pupil = nt.math("MULTIPLY", nt.rng(r, 0.205, 0.17, 0.0, 1.0), front)
    veins = nt.rng(nt.noise(55.0, 4.0, 0.6, vec=o), 0.55, 0.75, 0.0, 0.22)
    sclera = nt.mix(veins, hexc("#EEE7DF"), hexc("#CF9A92"))
    sclera = nt.mix(nt.rng(Z, -0.9 * R, 0.8 * R, 0.0, 0.35), sclera, hexc("#9A8F8C"))                # eyelid shadow from above
    col = nt.mix(iris_m, sclera, iris)
    col = nt.mix(limbal, col, hexc("#1A100A"))
    col = nt.mix(pupil, col, (0.008, 0.008, 0.008))
    b = principled(nt, col, 0.22, 0.0)
    b.inputs["Subsurface Weight"].default_value = 0.15
    b.inputs["Subsurface Scale"].default_value = 0.004
    return ms, glass_mat("Cornea2", tint="#FFFFFF", rough=0.008, ior=1.38, dirt=0.0)


# --------------------------------------------------------------------------- the face
def pick(pts_arr, nrm_arr, pred, rg, keep=1.0, prob=None):
    """Indices of vertices where pred(P) (vectorised boolean array) holds; optional per-vertex probability."""
    m = pred
    if prob is not None:
        m = m & (rg.random(len(pts_arr)) < prob * keep)
    elif keep < 1.0:
        m = m & (rg.random(len(pts_arr)) < keep)
    return np.where(m)[0]


def blades(rg, idx, Pf, Nrm, per, length, width, down=0.6, out=0.05, curl=0.003, dirfn=None, tangent=True):
    n = len(idx) * per
    base = np.repeat(Pf[idx], per, axis=0) + rg.normal(0, 0.0012, (n, 3))
    nr = np.repeat(Nrm[idx], per, axis=0)
    base = base - nr * 0.0012
    g = np.array([0, 0, -1.0])
    if tangent:
        t = g[None, :] - nr * (nr @ g)[:, None]
        tl = np.linalg.norm(t, axis=1, keepdims=True)
        side = np.stack([np.sign(base[:, 0] + 1e-6), np.zeros(n), np.zeros(n)], 1) - nr * (np.sign(base[:, 0] + 1e-6) * nr[:, 0])[:, None]
        t = np.where(tl < 0.25, side, t)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        d = t * (0.55 + down) + nr * (0.18 + out) + rg.normal(0, 0.28, (n, 3))
    else:
        d = nr * (0.5 + out) + np.array([0, 0, -down]) + rg.normal(0, 0.25, (n, 3))
    if dirfn is not None:
        d = dirfn(base, nr, d)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    L = rg.uniform(*length, n)
    Wd = rg.uniform(*width, n)
    Bd = rg.normal(0, curl, (n, 3))
    Bd[:, 2] = -np.abs(Bd[:, 2]) * 1.3
    return base, d, L, Wd, Bd


def build_face(a, rig, ex, rg, mats):
    """Create all face parts under `rig`. Returns (head_object, Pf, Nrm). mats: dict with skin, beard, brow, scalp."""
    bm, Pf, (tint, tint2), Nrm = build_head_arrays(ex)
    lay = bm.verts.layers.float_color.new("tint")
    lay2 = bm.verts.layers.float_color.new("tint2")
    for i, v in enumerate(bm.verts):
        v.co = Vector(Pf[i])
        v[lay] = (float(tint[i, 0]), float(tint[i, 1]), float(tint[i, 2]), 1.0)
        v[lay2] = (float(tint2[i, 0]), float(tint2[i, 1]), float(tint2[i, 2]), 1.0)
    ob = obj_from_bm("%s_head" % a.name, bm, mats["skin"], smooth=True, parent=None)
    ob.parent = rig
    ob.matrix_parent_inverse = Matrix.Identity(4)
    a.objs.append(ob)
    kd = KDTree(len(Pf))
    for i in range(len(Pf)):
        kd.insert(Vector(Pf[i]), i)
    kd.balance()
    x, y, z = Pf[:, 0], Pf[:, 1], Pf[:, 2]

    def strand_obj(label, arr, mat):
        o = P.strands_mesh("%s_%s" % (a.name, label), *arr, mat, rig)
        o.matrix_parent_inverse = Matrix.Identity(4)
        a.objs.append(o)

    # ---- eyes: eyeballs behind the carved openings; look direction
    ceye, cornea = eye_mats_v2()
    for sgn in (-1, 1):
        ec = Vector((sgn * EYE_X, EYE_Y, EYE_Z + 0.0004))
        for label, r, mat in (("eye", EYE_R, ceye), ("cornea", EYE_R * 1.045, cornea)):
            b = bmesh.new()
            bmesh.ops.create_uvsphere(b, u_segments=40, v_segments=24, radius=r)
            e = obj_from_bm("%s_%s%d" % (a.name, label, sgn), b, mat, smooth=True, parent=None)
            e.parent = rig
            e.matrix_parent_inverse = Matrix.Identity(4)
            e.location = ec
            e.rotation_euler = (math.radians(-ex["look"][1] * 12), 0, math.radians(ex["look"][0] * 16))
            a.objs.append(e)
        # inner-corner caruncle
        b = bmesh.new()
        bmesh.ops.create_icosphere(b, subdivisions=2, radius=0.0021)
        for v in b.verts:
            v.co = Vector((sgn * (EYE_X - 0.0124) + v.co.x, EYE_Y - 0.0045 + v.co.y * 0.6, EYE_Z - 0.0008 + v.co.z))
        c = obj_from_bm("%s_caruncle%d" % (a.name, sgn), b, mats["lipcol"], smooth=True, parent=None)
        c.parent = rig
        c.matrix_parent_inverse = Matrix.Identity(4)
        a.objs.append(c)

    # ---- eyelashes along the upper (long) and lower (short) lid margins
    for sgn in (-1, 1):
        u = (x - sgn * EYE_X) * sgn
        uin, uout = -0.0140, 0.0150
        um = (u - 0.5 * (uin + uout)) / (0.5 * (uout - uin))
        shape = np.clip(1 - um ** 2, 0, 1) ** 0.75
        ht = 0.0064 * (1 - 1.55 * ex["up"]) + 0.0010
        zt = EYE_Z + ht * shape + 0.0014 * np.clip(um, 0, 1)
        sd_edge = np.abs(z - zt)
        near = (y < -0.075) & (sd_edge < 0.0011) & (um > -0.8) & (um < 1.02) & (np.abs(x) > 0.012)
        idx = np.where(near)[0]
        if len(idx):
            idx = rg.choice(idx, size=min(len(idx), 40), replace=False)
            out_dir = lambda base, nr, d, sg=sgn: np.stack([sg * 0.55 + 0 * d[:, 0], -0.55 + 0 * d[:, 0], 0.95 + 0 * d[:, 0]], 1) + rg.normal(0, 0.12, d.shape)
            arr = blades(rg, idx, Pf, Nrm, 2, (0.0045, 0.0075), (0.0006, 0.0009), curl=0.0008, dirfn=out_dir, tangent=False)
            strand_obj("lashes%d" % sgn, arr, mats["lash"])

    # ---- eyebrows: arched, thicker at the head, tapering to the tail; follow the expression
    for side in (-1, 1):
        ax_ = np.abs(x)
        u = (ax_ - 0.008) / 0.056
        zb = 0.031 + 0.007 * np.sin(np.pi * np.clip(u, 0, 1)) + ex["bh"] + ex["bi"] * (1 - u) + (ex["ba"] if side > 0 else -ex["ba"] * 0.4) - 0.007 * u * u
        band = (x * side > 0) & (ax_ > 0.008) & (ax_ < 0.064) & (y < -0.07) & (np.abs(z - zb) < 0.0036 * (1.25 - 0.8 * np.clip(u, 0, 1)))
        idx = np.where(band)[0]
        arr = blades(rg, idx, Pf, Nrm, 2, (0.009, 0.017), (0.0021, 0.0030), down=0.0, out=0.35, curl=0.0015, tangent=False,
                     dirfn=lambda base, nr, d, side=side: np.stack([np.full(len(d), side * 0.85), np.full(len(d), -0.05), np.full(len(d), 0.22)], 1) + nr * 0.5)
        strand_obj("brow%d" % side, arr, mats["brow"])

    # ---- beard: grows on the lower cheeks, chin, jaw and sideburns with a fading edge; the mouth and nose zone stay clear
    ax_ = np.abs(x)
    cheek = sstep(-0.012, -0.040, z)
    side_burn = sstep(0.060, 0.072, ax_) * sstep(0.028, 0.0, z) * (y > -0.05)
    dens = np.maximum(cheek, side_burn)
    dens *= 1 - sstep(-0.058, -0.042, z) * (ax_ < 0.040) * (y < -0.07)                  # keep the lip + philtrum area for the moustache
    dens *= 1 - ((ax_ < MOUTH_W + 0.004) & (z > MOUTH_Z - 0.010) & (z < MOUTH_Z + 0.011) & (y < -0.07))        # mouth window
    dens *= 1 - ((ax_ < 0.026) & (z > -0.052) & (y < -0.07))
    dens = dens * (((z > -0.125) & (y < 0.035)) | (side_burn > 0))
    NOB = os.environ.get("NOBEARD") == "1"
    idx = pick(Pf, Nrm, (dens > 0.02) & (not NOB), rg, keep=0.22, prob=np.clip(dens, 0, 1))
    arr = blades(rg, idx, Pf, Nrm, 3, (0.004, 0.010), (0.0012, 0.0017), down=0.65, out=0.04, curl=0.0025)
    strand_obj("beard", arr, mats["beard"])
    mus = (ax_ < 0.040) & (z > MOUTH_Z + 0.0125) & (z < MOUTH_Z + 0.0225) & (y < -0.078) & (not NOB)
    idx = pick(Pf, Nrm, mus, rg, keep=0.9)
    arr = blades(rg, idx, Pf, Nrm, 5, (0.009, 0.019), (0.0014, 0.0020), down=0.5, out=0.1, curl=0.002, tangent=False,
                 dirfn=lambda base, nr, d: np.stack([np.sign(base[:, 0] + 1e-6) * np.clip(np.abs(base[:, 0]) / 0.018, 0, 1) * 0.8, np.full(len(d), -0.30), np.full(len(d), -0.55)], 1) + nr * 0.25)
    strand_obj("moustache", arr, mats["beard"])
    hairm = (z > -0.02) & (z < 0.07) & ((y > 0.012) | ((ax_ > 0.066) & (y > -0.035)))
    idx = pick(Pf, Nrm, hairm, rg, keep=0.12)
    arr = blades(rg, idx, Pf, Nrm, 3, (0.008, 0.016), (0.0015, 0.0022), down=0.6, out=0.05, curl=0.003)
    strand_obj("hair", arr, mats["scalp"])

    # ---- ears: helix rim, concha hollow, lobe
    for sgn in (-1, 1):
        b = bmesh.new()
        r = bmesh.ops.create_uvsphere(b, u_segments=40, v_segments=28, radius=1.0)
        yaw = math.radians(14) * sgn
        for v in r["verts"]:
            d = v.co.copy()
            p = Vector((d.x * 0.0105, d.y * 0.0235, d.z * 0.0360))
            outward = d.x * sgn
            if outward > 0.25:
                hollow = math.exp(-(((d.y * 0.9) ** 2) + ((d.z + 0.1) ** 2)) * 3.0)
                rim = math.exp(-((math.hypot(d.y * 1.0, d.z * 0.85) - 0.82) / 0.12) ** 2)
                p.x += sgn * (-0.0050 * hollow + 0.0022 * rim)
            c_, s_ = math.cos(yaw), math.sin(yaw)
            v.co = Vector((sgn * 0.0765 + p.x * c_ - p.y * s_, 0.004 + p.x * s_ + p.y * c_, -0.010 + p.z))
        e = obj_from_bm("%s_ear%d" % (a.name, sgn), b, mats["skin"], smooth=True, parent=None)
        e.parent = rig
        e.matrix_parent_inverse = Matrix.Identity(4)
        e.modifiers.new("sub", "SUBSURF").levels = 1
        a.objs.append(e)

    # ---- teeth + tongue when the mouth is open
    if ex["op"] > 0.3:
        _co, i, _d = kd.find(Vector((0, -0.10, MOUTH_Z)))
        yb = Pf[i][1] + 0.0065
        for label, c, s_, col in (("teeth", (0, yb, MOUTH_Z - 0.0025), (0.0165, 0.0030, 0.0040), "#E8E2D2"),
                                  ("tongue", (0, yb + 0.003, MOUTH_Z - 0.0105 * ex["op"] - 0.003), (0.0115, 0.0045, 0.0040), "#8A3B3B")):
            b = bmesh.new()
            box_bm(b, c, s_)
            t = obj_from_bm("%s_%s" % (a.name, label), b, mats[label], smooth=True, bevel=0.0012, parent=None)
            t.parent = rig
            t.matrix_parent_inverse = Matrix.Identity(4)
            a.objs.append(t)
    return ob, Pf, Nrm
