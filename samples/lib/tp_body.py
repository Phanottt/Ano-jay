"""tp_body: an anatomical male body (athletic build, V taper, broad deltoids, strong trapezius) built procedurally, used as the
base the clothes are cut from. Proportions follow the reference body (a rotating athletic male sculpt, ~7.6 heads tall: deltoid
width about 0.32 of chin-to-sole height, pronounced trapezius slope into the neck, deep chest, narrow waist, defined thighs/calves).

Everything is in metres, Z up, facing -Y; origin on the floor between the feet; chin at about z = 1.50.
"""
import math

import numpy as np

import bpy
import bmesh
from mathutils import Vector

from tp_char import limb, garment, hand, shoe

# --------------------------------------------------------------------------- the body's cross-sections
# (z, half-width, half-depth, x_shift, y_shift): nude torso, hips up to the neck base
BODY_SECS = [
    (0.80, 0.158, 0.102, 0, 0.0), (0.90, 0.168, 0.106, 0, 0.0), (1.00, 0.150, 0.095, 0, 0.0), (1.10, 0.138, 0.090, 0, 0.0),
    (1.20, 0.165, 0.103, 0, 0.0), (1.30, 0.192, 0.119, 0, 0.0), (1.38, 0.203, 0.112, 0, 0.0), (1.43, 0.199, 0.098, 0, 0.004),
    (1.47, 0.130, 0.078, 0, 0.008), (1.50, 0.074, 0.068, 0, 0.012),
]

# arm and leg control points + radii (nude). Character's LEFT = +X.
POSE = dict(
    L_arm=([(0.228, 0.0, 1.405), (0.262, 0.006, 1.27), (0.300, 0.012, 1.135), (0.300, -0.004, 1.01), (0.300, -0.018, 0.895)],
           [0.064, 0.060, 0.047, 0.050, 0.031]),
    R_arm=([(-0.228, 0.0, 1.405), (-0.282, -0.060, 1.30), (-0.318, -0.135, 1.195), (-0.275, -0.255, 1.21), (-0.215, -0.370, 1.225)],
           [0.064, 0.060, 0.047, 0.050, 0.031]),
)


def leg_points(s):
    return ([(s * 0.095, 0.0, 0.915), (s * 0.099, -0.010 * (1 if s > 0 else 0.4), 0.70), (s * 0.101, -0.012 * (1 if s > 0 else 0.4), 0.50),
             (s * 0.101, 0.008, 0.32), (s * 0.100, 0.004, 0.118)],
            [0.098, 0.088, 0.058, 0.060, 0.037])


def secs_dense(secs, step=0.02):
    zs = np.array([s[0] for s in secs])
    out = []
    for z in np.arange(secs[0][0], secs[-1][0] + 1e-6, step):
        out.append((float(z), float(np.interp(z, zs, [s[1] for s in secs])), float(np.interp(z, zs, [s[2] for s in secs])),
                    float(np.interp(z, zs, [s[3] for s in secs])), float(np.interp(z, zs, [s[4] for s in secs]))))
    hw = np.array([o[1] for o in out])
    hd = np.array([o[2] for o in out])
    k = np.array([0.25, 0.5, 0.25])
    hw[1:-1] = np.convolve(hw, k, mode="same")[1:-1]
    hd[1:-1] = np.convolve(hd, k, mode="same")[1:-1]
    return [(o[0], float(hw[i]), float(hd[i]), o[3], o[4]) for i, o in enumerate(out)]


def _g(x, z, c, s, amp):
    return amp * math.exp(-0.5 * (((x - c[0]) / s[0]) ** 2 + ((z - c[1]) / s[1]) ** 2))


def torso_muscle(x, y, z):
    """Radial displacement (m) of the nude torso skin: pecs, abs, obliques, clavicle (front); spine, traps, lats, glutes (back)."""
    d = 0.0
    ax = abs(x)
    if y < 0:
        for sx in (-1, 1):
            d += _g(x, z, (sx * 0.078, 1.305), (0.050, 0.036), 0.017)               # pectoralis
            d += _g(x, z, (sx * 0.110, 1.34), (0.026, 0.030), 0.006)                 # front deltoid blend
            for zr in (1.17, 1.095, 1.025):
                d += _g(x, z, (sx * 0.031, zr), (0.017, 0.017), 0.0055)             # rectus abdominis blocks
            d += _g(x, z, (sx * 0.112, 1.14), (0.022, 0.055), 0.0045)               # obliques / serratus
        d += _g(x, z, (0.0, 1.30), (0.006, 0.075), -0.0055)                          # sternal groove
        d += _g(x, z, (0.0, 1.41), (0.095, 0.011), 0.0040)                           # clavicles
        d += _g(x, z, (0.0, 1.075), (0.004, 0.105), -0.0040)                         # linea alba
        d += _g(x, z, (0.0, 0.95), (0.07, 0.020), 0.0030)                            # pelvic ridge
    else:
        for sx in (-1, 1):
            d += _g(x, z, (sx * 0.070, 1.385), (0.055, 0.030), 0.011)               # trapezius
            d += _g(x, z, (sx * 0.095, 1.22), (0.055, 0.075), 0.013)                # latissimus
            d += _g(x, z, (sx * 0.024, 1.18), (0.012, 0.090), 0.0045)               # erector spinae
            d += _g(x, z, (sx * 0.052, 0.885), (0.046, 0.055), 0.021)               # gluteus
            d += _g(x, z, (sx * 0.150, 1.33), (0.030, 0.030), 0.007)                # rear deltoid blend
        d += _g(x, z, (0.0, 1.15), (0.005, 0.24), -0.0065)                           # spine
    return d


def build_torso(bm):
    secs = secs_dense(BODY_SECS)
    rings = garment(bm, secs, lambda z: 0.0, segs=120, e=2.5)
    for ring, (z, hw, hd, dx, dy) in zip(rings, secs):
        for v in ring:
            x, y = v.co.x - dx, v.co.y - dy
            n = Vector((x / hw ** 2, y / hd ** 2, 0)).normalized()
            d = torso_muscle(x, y, z)
            v.co = v.co + n * d
    bm.normal_update()


def build_nude(a, skin_mat, parts=("neck", "torso", "arms", "legs", "feet", "hands"), hands=True):
    """Add the nude body parts to asset `a` (tp_props2.Asset). Hands are always built when hands=True."""
    from tp_lib import obj_from_bm

    def put(label, bm, sub=1):
        ob = a.add(label, bm, skin_mat, smooth=True)
        if sub:
            ob.modifiers.new("sub", "SUBSURF").levels = sub
        return ob
    if "torso" in parts:
        bm = bmesh.new()
        build_torso(bm)
        put("body_torso", bm, 1)
    if "neck" in parts:
        bm = bmesh.new()
        limb(bm, [(0, 0.014, 1.40), (0, 0.018, 1.47), (0, 0.022, 1.55)], [0.066, 0.058, 0.052], segs=32, steps=6)
        put("body_neck", bm, 1)
    if "arms" in parts:
        for key in ("L_arm", "R_arm"):
            pts, rad = POSE[key]
            bm = bmesh.new()
            limb(bm, pts, rad, segs=28, steps=10)
            put("body_" + key, bm, 1)
    if "legs" in parts:
        for s in (-1, 1):
            pts, rad = leg_points(s)
            bm = bmesh.new()
            limb(bm, pts, rad, segs=28, steps=10)
            put("body_leg%d" % s, bm, 1)
    if "feet" in parts:
        for s in (-1, 1):
            up, so = bmesh.new(), bmesh.new()
            shoe(up, so, (s * 0.100, 0.060 - (0.02 if s < 0 else 0.0), 0.0), yaw=s * 0.14)
            put("body_foot%d" % s, up, 1)
            a.add("body_foot_sole%d" % s, so, skin_mat, smooth=True)
