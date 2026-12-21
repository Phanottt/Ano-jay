"""tp_char: building blocks for detailed (non-flat) characters: smooth limbs, open-front garment lofts, hands, shoes.

All functions add geometry to a bmesh and return nothing unless noted. Characters face -Y (toward a camera at -Y); the character's
RIGHT hand is therefore at -X. Units are metres, Z up, origin on the floor between the feet.
"""
import math
import random

import bpy
import bmesh
from mathutils import Vector, Quaternion, noise


# --------------------------------------------------------------------------- smooth tubes
def catmull(pts, steps=10):
    P = [Vector(p) for p in pts]
    out = []
    for i in range(len(P) - 1):
        p0 = P[i - 1] if i > 0 else P[i] * 2 - P[i + 1]
        p1, p2 = P[i], P[i + 1]
        p3 = P[i + 2] if i + 2 < len(P) else P[i + 1] * 2 - P[i]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-1])
    return out


def limb(bm, pts, radii, segs=22, steps=10, ellip=1.0, wrinkle=0.0, wr_range=(0.0, 1.0), seed=0, cap_r=1.0):
    """Smooth tube through control points; radius interpolated per control point; round capped ends.
    wrinkle: amplitude (fraction of radius) of soft folds inside wr_range (0..1 along the tube) for sleeves / trousers."""
    path = catmull(pts, steps)
    n = len(path)
    rad = []
    nseg = len(pts) - 1
    for i in range(n):
        u = i / (n - 1) * nseg
        k = min(int(u), nseg - 1)
        f = u - k
        rad.append(radii[k] * (1 - f) + radii[k + 1] * f)
    T = [(path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized() for i in range(n)]
    N = T[0].cross(Vector((0, 0, 1)))
    if N.length < 1e-3:
        N = T[0].cross(Vector((1, 0, 0)))
    N.normalize()
    rings = []
    ph = seed * 13.1
    for i in range(n):
        if i > 0:                                      # parallel transport
            axis = T[i - 1].cross(T[i])
            if axis.length > 1e-6:
                ang = math.asin(min(1.0, axis.length))
                N = N.copy()
                N.rotate(Quaternion(axis.normalized(), ang))
        B = T[i].cross(N)
        t = i / (n - 1)
        r0 = rad[i]
        ring = []
        for j in range(segs):
            a = 2 * math.pi * j / segs
            r = r0
            if wrinkle and wr_range[0] <= t <= wr_range[1]:
                w = math.sin(math.pi * (t - wr_range[0]) / max(wr_range[1] - wr_range[0], 1e-6))
                r *= 1 + wrinkle * w * (0.6 * noise.noise(Vector((t * 9 + ph, math.cos(a) * 1.6, math.sin(a) * 1.6))) +
                                         0.4 * math.sin(t * 38 + a * 2 + ph))
            ring.append(bm.verts.new(path[i] + (N * math.cos(a) * ellip + B * math.sin(a)) * r))
        rings.append(ring)
    for i in range(n - 1):
        for j in range(segs):
            j2 = (j + 1) % segs
            bm.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][j2], rings[i][j2]))
    for ring, tip, d in ((rings[0], path[0] - T[0] * rad[0] * 0.55 * cap_r, 0), (rings[-1], path[-1] + T[-1] * rad[-1] * 0.55 * cap_r, 1)):
        c = bm.verts.new(tip)
        for j in range(segs):
            j2 = (j + 1) % segs
            bm.faces.new((c, ring[j2], ring[j]) if d == 0 else (c, ring[j], ring[j2]))
    return path


# --------------------------------------------------------------------------- open-front garment loft
def superellipse(phi, hw, hd, e=2.4):
    """Point on a superellipse; phi = 0 at the front (-Y), +phi toward +X."""
    s, c = math.sin(phi), math.cos(phi)
    x = hw * math.copysign(abs(s) ** (2 / e), s)
    y = -hd * math.copysign(abs(c) ** (2 / e), c)
    return Vector((x, y, 0))


def garment(bm, sections, open_fn, segs=60, e=2.4, wobble=0.0, seed=0):
    """Loft rings (z, half_w, half_d, x_shift, y_shift). open_fn(z) -> half-gap angle at the front (0 = closed).
    Returns a list of rings (lists of verts) so callers can find the front edge."""
    rings = []
    for (z, hw, hd, dx, dy) in sections:
        g = open_fn(z)
        ring = []
        for j in range(segs):
            u = j / (segs - 1) if g > 0 else j / segs
            phi = g + u * (2 * math.pi - 2 * g)
            p = superellipse(phi, hw, hd, e)
            if wobble:
                p *= 1 + wobble * noise.noise(Vector((p.x * 9 + seed, p.y * 9, z * 7)))
            ring.append(bm.verts.new((p.x + dx, p.y + dy, z)))
        rings.append((ring, g))
    for (ra, ga), (rb, gb) in zip(rings[:-1], rings[1:]):
        closed = ga == 0 and gb == 0
        for j in range(segs if closed else segs - 1):
            j2 = (j + 1) % segs
            bm.faces.new((ra[j], ra[j2], rb[j2], rb[j]))
    return [r for r, _ in rings]


def strip_between(bm, edge_a, edge_b):
    """Quad strip between two polylines of Vectors (same length)."""
    va = [bm.verts.new(p) for p in edge_a]
    vb = [bm.verts.new(p) for p in edge_b]
    for i in range(len(va) - 1):
        bm.faces.new((va[i], va[i + 1], vb[i + 1], vb[i]))


# --------------------------------------------------------------------------- hands
def hand(bm, origin, fwd, nrm, side_sign=1.0, curls=(40, 50, 40, 45), thumb=(20, 25), spread=0.0, scale=1.0):
    """Adult hand, palm + 4 fingers (3 phalanges) + thumb. fwd = wrist -> fingertips, nrm = direction the fingers curl toward.
    curls: per-finger total curl in degrees (spread over the three joints 0.25/0.4/0.35)."""
    f = Vector(fwd).normalized()
    n = Vector(nrm).normalized()
    s = f.cross(n).normalized() * side_sign                  # across the hand toward the little finger
    O = Vector(origin)
    sc = scale
    # palm (rounded box; the caller adds a Subsurf modifier to the object)
    res = bmesh.ops.create_cube(bm, size=1.0)
    for v in res["verts"]:
        x, y, z = v.co.x, v.co.y, v.co.z
        taper = 1.0 - 0.10 * (z + 0.5)
        v.co = O + s * (x * 0.084 * sc * taper) + n * (y * 0.024 * sc) + f * ((z + 0.5) * 0.092 * sc)
    lens = (1.0, 1.08, 1.0, 0.82)
    xoff = (-0.030, -0.010, 0.010, 0.029)
    base_len = (0.040, 0.044, 0.041, 0.033)
    for k in range(4):
        base = O + s * (xoff[k] * sc) + f * (0.088 * sc) + n * (0.002 * sc)
        pos = base
        ang = 0.0
        pts = [pos]
        phal = (base_len[k] * sc, base_len[k] * 0.66 * sc, base_len[k] * 0.5 * sc)
        weights = (0.25, 0.40, 0.35)
        sp = spread * (k - 1.5) * 0.12
        for pl, wgt in zip(phal, weights):
            ang += math.radians(curls[k]) * wgt
            d = (f * math.cos(ang) + n * math.sin(ang) + s * sp).normalized()
            pos = pos + d * pl
            pts.append(pos)
        rr = 0.0098 * sc
        limb(bm, pts, [rr, rr * 0.93, rr * 0.84, rr * 0.74], segs=12, steps=3, cap_r=0.9)
    # thumb
    tb = O + s * (-0.044 * sc) + f * (0.022 * sc) + n * (0.006 * sc)
    d0 = (f * 0.62 + s * -0.62 + n * 0.25).normalized()
    t1 = tb + d0 * (0.045 * sc)
    a1 = math.radians(thumb[0])
    d1 = (d0 * math.cos(a1) + n * math.sin(a1)).normalized()
    t2 = t1 + d1 * (0.036 * sc)
    a2 = a1 + math.radians(thumb[1])
    d2 = (d0 * math.cos(a2) + n * math.sin(a2)).normalized()
    t3 = t2 + d2 * (0.028 * sc)
    limb(bm, [tb, t1, t2, t3], [0.0125 * sc, 0.0112 * sc, 0.0100 * sc, 0.0088 * sc], segs=12, steps=3, cap_r=0.9)


# --------------------------------------------------------------------------- shoe
def shoe(bm_upper, bm_sole, centre, yaw=0.0, side=1.0):
    """Leather dress shoe, ~28 cm. Toe points to -Y after yaw. Returns nothing; upper and sole go to separate bmeshes."""
    cx, cy, cz = centre
    ca, sa = math.cos(yaw), math.sin(yaw)

    def T(p):
        return Vector((cx + p.x * ca - p.y * sa, cy + p.x * sa + p.y * ca, cz + p.z))
    # sections along the length (y: +heel ... -toe): half width, height of the upper top, centre-line z offset
    secs = [(0.095, 0.040, 0.050), (0.075, 0.046, 0.068), (0.030, 0.050, 0.074), (-0.030, 0.049, 0.062), (-0.085, 0.046, 0.046),
            (-0.140, 0.040, 0.038), (-0.185, 0.028, 0.030), (-0.205, 0.012, 0.022)]
    rings = []
    for (y, hw, h) in secs:
        ring = []
        for j in range(20):
            a = math.pi * 2 * j / 20
            x = hw * math.cos(a)
            z = 0.026 + (h - 0.026) * (0.5 + 0.5 * math.sin(a)) if math.sin(a) > -0.2 else 0.026
            ring.append(bm_upper.verts.new(T(Vector((x, y, z)))))
        rings.append(ring)
    for ra, rb in zip(rings[:-1], rings[1:]):
        for j in range(20):
            bm_upper.faces.new((ra[j], rb[j], rb[(j + 1) % 20], ra[(j + 1) % 20]))
    for ring, d in ((rings[0], 0), (rings[-1], 1)):
        c = bm_upper.verts.new(sum((v.co for v in ring), Vector()) / len(ring))
        for j in range(20):
            bm_upper.faces.new((c, ring[(j + 1) % 20], ring[j]) if d == 0 else (c, ring[j], ring[(j + 1) % 20]))
    # sole slab + heel block
    prof = [(0.095, 0.041), (0.07, 0.049), (0.0, 0.054), (-0.08, 0.052), (-0.15, 0.043), (-0.200, 0.025), (-0.212, 0.0), (-0.200, -0.025), (-0.15, -0.043),
            (-0.08, -0.052), (0.0, -0.054), (0.07, -0.049), (0.095, -0.041), (0.102, 0.0)]
    top = [bm_sole.verts.new(T(Vector((-px, py, 0.026)))) for (py, px) in prof]
    bot = [bm_sole.verts.new(T(Vector((-px, py, 0.0)))) for (py, px) in prof]
    bm_sole.faces.new(top)
    bm_sole.faces.new(bot[::-1])
    for i in range(len(prof)):
        j = (i + 1) % len(prof)
        bm_sole.faces.new((top[i], bot[i], bot[j], top[j]))
    bmesh.ops.recalc_face_normals(bm_upper, faces=bm_upper.faces[:])
    bmesh.ops.recalc_face_normals(bm_sole, faces=bm_sole.faces[:])
