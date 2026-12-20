"""Fog Signal short: an original 1080x1920 animated clip rendered in code.

Night railway in thick fog, a train's headlight approaching, a railway worker
clips three fog signals ("bombs") onto the rail, the train sets them off and brakes.

Usage:  python3 fog_signal_short.py <work_dir> <out.mp4>
"""
import math
import os
import subprocess
import sys
import wave
from multiprocessing import Pool

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 1080, 1920
FPS = 30
DUR = 22.0
NF = int(DUR * FPS)
HOR = 820.0          # horizon line (px)
F = 1100.0           # focal length (px)
CAMH = 1.1           # camera height (m)
CAMX = -1.2          # camera sideways offset (m): track sits right of centre
CX = 540.0
SS = 2               # supersampling for drawn layers
FOGC = np.array([118, 132, 146], np.float32)
FOGD = 14.0
FONT = "/usr/share/fonts/opentype/inter/InterDisplay-Black.otf"
RAIL_X = (-0.7175, 0.7175)
RAIL_TOP = 0.172

# (bomb depth z, time placed, time it goes bang)
BOMBS = [(6.0, 6.2, 15.0), (5.4, 7.6, 15.25), (4.8, 9.0, 15.5)]

CAPTIONS = [
    (0.2, 2.6, "Fog so thick the driver can't see a single signal...", {"signal..."}),
    (2.7, 5.7, "So railway workers carried these:", {"these:"}),
    (5.8, 9.9, "Fog signals. Clipped right onto the rail.", {"Fog", "signals."}),
    (10.0, 14.9, "When a train wheel crushes one...", {"crushes"}),
    (16.3, 19.4, "...the driver hears it and slams the brakes.", {"brakes."}),
    (19.5, 22.1, "Saved by sound, not sight.", {"sound,"}),
]


# ---------------------------------------------------------------- helpers
def proj(X, Y, z):
    return CX + F * (X - CAMX) / z, HOR + F * (CAMH - Y) / z


def fogf(z):
    return 1.0 - math.exp(-z / FOGD)


def fogcol(c, z, k=1.0):
    f = min(1.0, fogf(z) * k)
    return tuple(int(c[i] * (1 - f) + FOGC[i] * f) for i in range(3))


def lerp(a, b, u):
    return a + (b - a) * u


def ease(u):
    u = min(max(u, 0.0), 1.0)
    return u * u * (3 - 2 * u)


def hsh(a, b):
    a = a.astype(np.int64).astype(np.uint64)
    b = b.astype(np.int64).astype(np.uint64)
    n = a * np.uint64(73856093) ^ b * np.uint64(19349663)
    n = (n ^ (n >> np.uint64(13))) * np.uint64(1274126177)
    n = n ^ (n >> np.uint64(16))
    return (n & np.uint64(0xFFFF)).astype(np.float32) / 65535.0


def train_z(t):
    if t < 10:
        return 300.0 * (90.0 / 300.0) ** (t / 10.0)
    if t < 15:
        u = (t - 10) / 5.0
        return 90.0 * (6.0 / 90.0) ** (u ** 1.15)
    if t < 15.5:
        return lerp(6.0, 4.8, (t - 15) / 0.5)
    if t < 18.5:
        u = (t - 15.5) / 3.0
        return 4.8 - 1.1 * (1 - (1 - u) ** 2)
    return 3.7


# ---------------------------------------------------------------- background
def draw_tree(d, X, z, ht, rng):
    bx, by = proj(X, 0, z)
    s = F / z * SS
    bx *= SS
    by *= SS
    pine = fogcol((20, 34, 32), z)
    trunk = fogcol((40, 28, 22), z)
    tw = 0.18 * s
    d.rectangle([bx - tw, by - 2.2 * s, bx + tw, by], fill=trunk)
    tiers = 7
    for k in range(tiers):
        yb = 1.5 + k * (ht - 1.5) / (tiers + 0.2)
        w = ht * 0.36 * (1 - k / (tiers + 0.5)) * (0.9 + 0.2 * rng.random())
        ya = yb + (ht - 1.5) / (tiers + 0.2) * 1.9
        droop = 0.35 * w / ht * 3
        pts = [
            (bx - w * s, by - (yb - droop) * s),
            (bx - w * 0.55 * s, by - (yb + 0.1) * s),
            (bx + (rng.random() - 0.5) * 0.1 * s, by - ya * s),
            (bx + w * 0.55 * s, by - (yb + 0.1) * s),
            (bx + w * s, by - (yb - droop) * s),
            (bx, by - (yb + 0.25) * s),
        ]
        d.polygon(pts, fill=pine)


def draw_pole(d, X, z, znext):
    s = F / z * SS
    col = fogcol((45, 32, 24), z)
    x0, y0 = proj(X, 0, z)
    x1, y1 = proj(X, 8.4, z)
    pw = 0.14 * s
    d.rectangle([x0 * SS - pw, y1 * SS, x0 * SS + pw, y0 * SS], fill=col)
    ax0, ay = proj(X - 0.8, 7.9, z)
    ax1, _ = proj(X + 0.8, 7.9, z)
    d.rectangle([ax0 * SS, ay * SS - 0.07 * s, ax1 * SS, ay * SS + 0.07 * s], fill=col)
    for dx in (-0.65, 0.65):
        pts = []
        for i in range(21):
            u = i / 20
            zz = lerp(z, znext, u)
            yy = 8.0 - 0.7 * math.sin(math.pi * u)
            px, py = proj(X + dx, yy, zz)
            pts.append((px * SS, py * SS))
        wcol = fogcol((15, 15, 18), (z + znext) / 2)
        d.line(pts, fill=wcol, width=max(1, int(0.025 * F / max(z, znext) * SS * 2)))


def build_bg(path):
    hh, ww = H * SS, W * SS
    img = np.zeros((hh, ww, 3), np.float32)
    ys = (np.arange(hh) + 0.5) / SS
    xs = (np.arange(ww) + 0.5) / SS
    # sky
    sky = ys < HOR + 0.5
    u = (ys[sky] / HOR)[:, None]
    top = np.array([20, 26, 38], np.float32)
    hor = np.array([102, 116, 130], np.float32)
    img[sky] = (top * (1 - u ** 1.6) + hor * (u ** 1.6))[:, None, :]
    # ground
    gi = np.where(~sky)[0]
    dy = ys[gi] - HOR
    z = (F * CAMH / dy)[:, None].astype(np.float32)
    X = (CAMX + (xs[None, :] - CX) * z / F).astype(np.float32)
    zz = np.broadcast_to(z, X.shape)
    g1 = hsh(np.floor(X / 0.25), np.floor(zz / 0.25))
    g2 = hsh(np.floor(X / 0.05) + 999, np.floor(zz / 0.05))
    dirt = (np.array([30, 36, 27], np.float32) * (1 - g1[..., None])
            + np.array([54, 56, 42], np.float32) * g1[..., None])
    dirt *= (0.85 + 0.3 * g2)[..., None]
    col = dirt
    # ballast stones: Worley (cellular) noise so each stone is an irregular blob
    cs = 0.07
    gx, gz = X / cs, zz / cs
    ix0, iz0 = np.floor(gx), np.floor(gz)
    f1 = np.full(X.shape, 9.0, np.float32)
    f2 = np.full(X.shape, 9.0, np.float32)
    idx = np.zeros(X.shape, np.float32)
    idz = np.zeros(X.shape, np.float32)
    dzn = np.zeros(X.shape, np.float32)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            ccx, ccz = ix0 + di, iz0 + dj
            px = ccx + 0.1 + 0.8 * hsh(ccx, ccz)
            pz = ccz + 0.1 + 0.8 * hsh(ccx + 57, ccz + 13)
            dd = np.hypot((gx - px) * (0.8 + 0.4 * hsh(ccx + 3, ccz + 3)), gz - pz).astype(np.float32)
            closer = dd < f1
            f2 = np.where(closer, f1, np.minimum(f2, dd))
            idx = np.where(closer, ccx, idx)
            idz = np.where(closer, ccz, idz)
            dzn = np.where(closer, gz - pz, dzn)
            f1 = np.where(closer, dd, f1)
    sh = hsh(idx, idz)
    brown = hsh(idx + 11, idz + 3) > 0.7
    grey = (62 + 95 * sh)[..., None] * np.ones(3, np.float32)
    grey[brown] *= np.array([1.22, 0.98, 0.78], np.float32)
    lit = (1.05 - 0.55 * f1) * (1 + 0.28 * np.clip(dzn * 2.2, -1, 1))
    crack = np.clip((f2 - f1) / 0.14, 0, 1) ** 0.7
    grey *= (lit * (0.22 + 0.78 * crack))[..., None]
    ix, iz = idx, idz
    edge = 1.6 + 0.18 * (hsh(np.floor(zz / 0.3), np.full_like(zz, 7)) - 0.5)
    ballast = np.abs(X) < edge
    slope = (np.abs(X) >= edge) & (np.abs(X) < edge + 0.6)
    col = np.where(ballast[..., None], grey, col)
    col = np.where(slope[..., None], grey * 0.55 + dirt * 0.45, col)
    # ties
    tz = np.mod(zz, 0.65)
    tid = np.floor(zz / 0.65)
    tie = (np.abs(X) < 1.3) & (tz < 0.27) & (zz < 70)
    wood = np.array([118, 78, 48], np.float32) * (0.72 + 0.4 * hsh(tid, np.full_like(tid, 3)))[..., None]
    grain = 0.82 + 0.18 * np.sin(X * 60 + hsh(tid, np.full_like(tid, 5)) * 20 + 6 * np.sin(X * 7))
    wood *= grain[..., None]
    tedge = (tz < 0.025) | (tz > 0.245) | (np.abs(X) > 1.26)
    wood[tedge] *= 0.55
    onwood = hsh(ix + 5, iz + 9) > 0.9
    col = np.where((tie & ~onwood)[..., None], wood, col)
    col *= 0.8
    fog = (1 - np.exp(-zz / FOGD))[..., None]
    col = col * (1 - fog) + FOGC * fog
    img[gi] = col
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(pil)
    # rails
    zs = np.geomspace(1.0, 400, 520)
    for xr in RAIL_X:
        inner = xr + 0.036 if xr < CAMX else xr - 0.036
        for z0, z1 in zip(zs[:-1], zs[1:]):
            zm = (z0 + z1) / 2
            q = [proj(inner, 0.0, z0), proj(inner + (0.06 if xr < CAMX else -0.06), 0.0, z0),
                 proj(inner + (0.06 if xr < CAMX else -0.06), 0.0, z1), proj(inner, 0.0, z1)]
            d.polygon([(a * SS, b * SS) for a, b in q], fill=fogcol((25, 25, 28), zm))
            side = [proj(inner, RAIL_TOP, z0), proj(inner, 0.02, z0), proj(inner, 0.02, z1), proj(inner, RAIL_TOP, z1)]
            d.polygon([(a * SS, b * SS) for a, b in side], fill=fogcol((62, 64, 72), zm))
            topf = [proj(xr - 0.036, RAIL_TOP, z0), proj(xr + 0.036, RAIL_TOP, z0),
                    proj(xr + 0.036, RAIL_TOP, z1), proj(xr - 0.036, RAIL_TOP, z1)]
            d.polygon([(a * SS, b * SS) for a, b in topf], fill=fogcol((172, 178, 188), zm))
    # trees + poles, far to near
    rng = np.random.default_rng(11)
    objs = []
    for _ in range(90):
        zt = rng.uniform(150, 260)
        Xt = rng.uniform(-45, 45)
        if abs(Xt) > 3.5:
            objs.append((zt, "tree", Xt, rng.uniform(9, 15)))
    for _ in range(190):
        zt = 6 + rng.random() ** 1.7 * 150
        side = -1 if rng.random() < 0.5 else 1
        Xt = side * (4.6 + rng.random() * 12 + zt * 0.04)
        objs.append((zt, "tree", Xt, rng.uniform(8, 14)))
    for k in range(9):
        objs.append((9 + 24 * k, "pole", 3.6, 9 + 24 * (k + 1)))
    objs.append((3.0, "wire0", 3.6, 9.0))
    objs.sort(key=lambda o: -o[0])
    for o in objs:
        if o[1] == "tree":
            draw_tree(d, o[2], o[0], o[3], rng)
        elif o[1] == "pole":
            draw_pole(d, o[2], o[0], o[3])
    pil = pil.resize((W, H), Image.LANCZOS)
    np.save(path, np.asarray(pil))


# ---------------------------------------------------------------- per-frame pieces
G = {}


def worker_init(work):
    G["bg"] = np.load(os.path.join(work, "bg.npy")).astype(np.float32)
    rng = np.random.default_rng(5)
    texs = []
    for shape, blur in (((24, 34), 34), ((48, 60), 16)):
        small = Image.fromarray((rng.random(shape) * 255).astype(np.uint8))
        big = small.resize((2 * W, H), Image.BICUBIC)
        from PIL import ImageFilter
        big = big.filter(ImageFilter.GaussianBlur(blur))
        a = np.asarray(big).astype(np.float32) / 255.0
        a = (a - a.min()) / (a.max() - a.min() + 1e-6)
        texs.append(a)
    G["fog"] = texs
    y = np.arange(H, dtype=np.float32)
    ay = 0.10 + 0.36 * np.exp(-((y - 860) / 300) ** 2)
    ay = np.where(y > 1300, ay * np.clip(1 - (y - 1300) / 900, 0.45, 1), ay)
    G["ay"] = ay[:, None]
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r2 = ((xx - 540) / 700) ** 2 + ((yy - 900) / 1150) ** 2
    G["vig"] = np.clip(1 - 0.38 * r2, 0.45, 1)[..., None]
    G["grain"] = [rng.normal(0, 4.5, (H, W, 1)).astype(np.float32) for _ in range(6)]
    G["work"] = work


def ik(p0, p2, a, b, bend):
    dx, dy = p2[0] - p0[0], p2[1] - p0[1]
    L = math.hypot(dx, dy)
    if L >= a + b - 1e-4:
        r = a / (a + b)
        return (p0[0] + dx * r, p0[1] + dy * r)
    L = max(L, abs(a - b) + 1e-4)
    ca = (a * a + L * L - b * b) / (2 * a * L)
    A = math.acos(max(-1, min(1, ca))) * bend
    ux, uy = dx / L, dy / L
    rx = ux * math.cos(A) - uy * math.sin(A)
    ry = ux * math.sin(A) + uy * math.cos(A)
    return (p0[0] + rx * a, p0[1] + ry * a)


def bomb_px(k):
    z = BOMBS[k][0]
    return proj(RAIL_X[0], RAIL_TOP + 0.04, z), z


def char_state(t):
    st = dict(X=-4.5, z=5.4, phase=0.0, walk=False, c=0.0, reach=None, ra=0.0,
              hold=False, ears=0.0, face=1, squint=False, vis=True)
    if t < 1.8:
        st["vis"] = False
        return st
    if t < 4.8:
        st["X"] = lerp(-4.5, -1.45, (t - 1.8) / 3.0)
        st["phase"], st["walk"] = t * 9, True
        st["hold"] = True
        return st
    st["X"] = -1.45
    if t < 10.2:
        st["c"] = ease((t - 4.8) / 0.5) if t < 9.6 else 1 - ease((t - 9.6) / 0.5)
        for k, (bz, tp, tb) in enumerate(BOMBS):
            if tp - 0.55 <= t < tp + 0.6:
                if t < tp:
                    ra = ease((t - (tp - 0.55)) / 0.55)
                elif t < tp + 0.15:
                    ra = 1.0
                else:
                    ra = 1 - ease((t - tp - 0.15) / 0.45)
                st["reach"], st["ra"], st["hold"] = k, ra, t < tp
        if st["reach"] is None and t < 9.0:
            st["hold"] = True
        return st
    if t < 11.8:
        u = (t - 10.2) / 1.6
        st["X"], st["z"] = lerp(-1.45, -2.3, u), lerp(5.4, 6.2, u)
        st["phase"], st["walk"], st["face"] = t * 9, True, -1
        return st
    st["X"], st["z"] = -2.3, 6.2
    st["face"] = 1 if t >= 11.95 else -1
    if 13.6 <= t < 19.7:
        st["ears"] = ease((t - 13.6) / 0.5) if t < 14.1 else (1.0 if t < 19.2 else 1 - ease((t - 19.2) / 0.5))
    st["squint"] = 14.9 < t < 17.8
    return st


def draw_char(d, st):
    z = st["z"]
    s = F / z
    cx, cy = proj(st["X"], 0, z)
    face = st["face"]
    sc = s * SS

    def P(p):
        return ((cx + face * p[0] * s) * SS, (cy - p[1] * s) * SS)

    def fc(c):
        return fogcol(c, z, 0.7)

    OUT = fc((18, 16, 20))
    ow = max(1.5, 0.022 * sc)

    def seg(p, q, w, col):
        a, b = P(p), P(q)
        d.line([a, b], fill=OUT, width=int(w + 2 * ow))
        for e in (a, b):
            r = w / 2 + ow
            d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=OUT)
        d.line([a, b], fill=col, width=int(w))
        for e in (a, b):
            r = w / 2
            d.ellipse([e[0] - r, e[1] - r, e[0] + r, e[1] + r], fill=col)

    def circ(p, r, col, outline=True):
        a = P(p)
        rr = r * sc
        if outline:
            d.ellipse([a[0] - rr - ow, a[1] - rr - ow, a[0] + rr + ow, a[1] + rr + ow], fill=OUT)
        d.ellipse([a[0] - rr, a[1] - rr, a[0] + rr, a[1] + rr], fill=col)

    def ell(p, rx, ry, col, outline=True):
        a = P(p)
        if outline:
            d.ellipse([a[0] - rx * sc - ow, a[1] - ry * sc - ow, a[0] + rx * sc + ow, a[1] + ry * sc + ow], fill=OUT)
        d.ellipse([a[0] - rx * sc, a[1] - ry * sc, a[0] + rx * sc, a[1] + ry * sc], fill=col)

    c, ph, walk = st["c"], st["phase"], st["walk"]
    bob = 0.03 * abs(math.sin(ph)) if walk else 0.0
    hip = (0.06 * c, 0.92 - 0.42 * c + bob)
    feet = []
    for i in (0, 1):
        if walk:
            fu = 0.22 * math.sin(ph + i * math.pi)
            fv = max(0.0, 0.09 * math.cos(ph + i * math.pi))
        else:
            fu = (0.3 if i == 0 else -0.14) * c + (0.07 if i == 0 else -0.07) * (1 - c)
            fv = 0.0
        feet.append((fu, fv))
    neck = (hip[0] + 0.24 * c, hip[1] + 0.56 - 0.04 * c)
    head = (neck[0] + 0.05 + 0.05 * c, neck[1] + 0.22)
    sh = (neck[0] - 0.02, neck[1] - 0.06)
    swing = 0.14 * math.sin(ph) if walk else 0.0
    if st["hold"]:
        hand_f = (sh[0] + 0.34, sh[1] - 0.3)
    else:
        hand_f = (sh[0] + 0.08 + swing, sh[1] - 0.62)
    hand_b = (sh[0] - 0.04 - swing, sh[1] - 0.62)
    if st["reach"] is not None:
        (bx, by), _ = bomb_px(st["reach"])
        tgt = (((bx - cx) / s) * face, (cy - by) / s)
        hand_f = (lerp(hand_f[0], tgt[0], st["ra"]), lerp(hand_f[1], tgt[1], st["ra"]))
    if st["ears"] > 0:
        e = st["ears"]
        hand_f = (lerp(hand_f[0], head[0] - 0.03, e), lerp(hand_f[1], head[1] + 0.01, e))
        hand_b = (lerp(hand_b[0], head[0] + 0.05, e), lerp(hand_b[1], head[1] + 0.03, e))

    navy, navy_d = fc((42, 52, 96)), fc((30, 38, 72))
    sleeve, sleeve_d = fc((58, 70, 120)), fc((42, 50, 90))
    glove = fc((250, 200, 60))
    boot = fc((34, 30, 30))
    vest = fc((242, 122, 24))
    silver = fc((225, 228, 235))
    skin = fc((238, 192, 152))
    skin_d = fc((222, 160, 125))
    cap, cap_d = fc((36, 72, 172)), fc((26, 52, 130))

    # back leg + back arm
    kb = ik(hip, feet[1], 0.47, 0.46, 1)
    seg(hip, kb, 0.15 * sc, navy_d)
    seg(kb, feet[1], 0.14 * sc, navy_d)
    ell((feet[1][0] + 0.06, feet[1][1] + 0.04), 0.13, 0.055, boot)
    eb = ik(sh, hand_b, 0.33, 0.32, -1)
    seg(sh, eb, 0.11 * sc, sleeve_d)
    seg(eb, hand_b, 0.1 * sc, sleeve_d)
    circ(hand_b, 0.055, glove)
    # front leg
    kf = ik(hip, feet[0], 0.47, 0.46, 1)
    seg(hip, kf, 0.15 * sc, navy)
    seg(kf, feet[0], 0.14 * sc, navy)
    ell((feet[0][0] + 0.06, feet[0][1] + 0.04), 0.13, 0.055, boot)
    # torso (hi-vis vest)
    tb = (hip[0], hip[1] + 0.08)
    seg(tb, neck, 0.42 * sc, vest)
    a, b = P(tb), P(neck)
    vx, vy = b[0] - a[0], b[1] - a[1]
    vl = math.hypot(vx, vy) + 1e-6
    nx, ny = -vy / vl, vx / vl
    for f_ in (0.3, 0.62):
        mx, my = a[0] + vx * f_, a[1] + vy * f_
        L = 0.2 * sc
        d.line([(mx - nx * L, my - ny * L), (mx + nx * L, my + ny * L)], fill=silver, width=int(0.055 * sc))
    # head
    circ(head, 0.19, skin)
    circ((head[0] - 0.06, head[1] - 0.01), 0.045, skin_d)
    hc = P((head[0], head[1] + 0.02))
    r = 0.2 * sc
    d.pieslice([hc[0] - r - ow, hc[1] - r - ow, hc[0] + r + ow, hc[1] + r + ow], 180, 360, fill=OUT)
    d.pieslice([hc[0] - r, hc[1] - r, hc[0] + r, hc[1] + r], 180, 360, fill=cap)
    ell((head[0] + 0.19, head[1] + 0.03), 0.12, 0.035, cap_d)
    ex = [(head[0] + 0.05, head[1] + 0.0), (head[0] + 0.14, head[1] + 0.005)]
    if st["squint"]:
        for (u, v) in ex:
            pts = [P((u - 0.035, v + 0.03)), P((u + 0.02, v)), P((u - 0.035, v - 0.03))]
            d.line(pts, fill=OUT, width=int(max(2, 0.02 * sc)))
        ell((head[0] + 0.09, head[1] - 0.12), 0.07, 0.035, fc((250, 250, 250)))
        for k in range(3):
            u = head[0] + 0.05 + k * 0.035
            d.line([P((u, head[1] - 0.15)), P((u, head[1] - 0.09))], fill=OUT, width=max(1, int(0.008 * sc)))
    else:
        for (u, v) in ex:
            ell((u, v), 0.042, 0.055, fc((255, 255, 255)))
            look = 0.012
            circ((u + look, v - 0.005), 0.022, OUT, outline=False)
        d.line([P((head[0] + 0.06, head[1] - 0.13)), P((head[0] + 0.12, head[1] - 0.12))],
               fill=OUT, width=max(1, int(0.015 * sc)))
    circ((head[0] + 0.19, head[1] - 0.03), 0.04, skin_d)
    ell((head[0] + 0.13, head[1] - 0.075), 0.07, 0.028, fc((72, 46, 30)))
    # front arm
    ef = ik(sh, hand_f, 0.33, 0.32, -1)
    seg(sh, ef, 0.11 * sc, sleeve)
    seg(ef, hand_f, 0.1 * sc, sleeve)
    if st["hold"]:
        ell((hand_f[0] + 0.05, hand_f[1] + 0.02), 0.1, 0.045, fc((205, 28, 28)))
        ell((hand_f[0] + 0.05, hand_f[1] + 0.03), 0.055, 0.022, fc((250, 210, 70)), outline=False)
    circ(hand_f, 0.058, glove)


def draw_disc(d, X, Y, z, r, th, top=(214, 30, 30), side=(140, 18, 18), label=True, k=0.6):
    x0, _ = proj(X - r, Y, z)
    x1, _ = proj(X + r, Y, z)
    _, yn = proj(X, Y, z - r)
    _, yf = proj(X, Y, z + r)
    tp = F * th / z
    OUT = fogcol((25, 10, 10), z, k)
    ow = max(1.0, 0.012 * F / z * SS)
    bb = [x0 * SS, yf * SS, x1 * SS, yn * SS]
    sb = [bb[0], bb[1] + tp * SS, bb[2], bb[3] + tp * SS]
    d.ellipse([sb[0] - ow, sb[1] - ow, sb[2] + ow, sb[3] + ow], fill=OUT)
    d.ellipse(sb, fill=fogcol(side, z, k))
    my = (bb[1] + bb[3]) / 2
    d.rectangle([bb[0], my, bb[2], my + tp * SS], fill=fogcol(side, z, k))
    d.line([(bb[0] - ow / 2, my), (bb[0] - ow / 2, my + tp * SS)], fill=OUT, width=int(ow))
    d.line([(bb[2] + ow / 2, my), (bb[2] + ow / 2, my + tp * SS)], fill=OUT, width=int(ow))
    d.ellipse([bb[0] - ow, bb[1] - ow, bb[2] + ow, bb[3] + ow], fill=OUT)
    d.ellipse(bb, fill=fogcol(top, z, k))
    if label:
        cxp, cyp = (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2
        hw, hh = (bb[2] - bb[0]) * 0.28, (bb[3] - bb[1]) * 0.28
        d.ellipse([cxp - hw, cyp - hh, cxp + hw, cyp + hh], fill=fogcol((250, 205, 70), z, k))


def draw_rail_bomb(d, k, t):
    z = BOMBS[k][0]
    X = RAIL_X[0]
    if t >= BOMBS[k][2]:
        x0, _ = proj(X - 0.09, RAIL_TOP, z)
        x1, _ = proj(X + 0.09, RAIL_TOP, z)
        _, yn = proj(X, RAIL_TOP, z - 0.05)
        _, yf = proj(X, RAIL_TOP, z + 0.05)
        d.ellipse([x0 * SS, yf * SS, x1 * SS, yn * SS], fill=fogcol((25, 22, 20), z, 0.6))
        return
    s = F / z * SS
    for dx in (-0.045, 0.045):
        a = proj(X + dx, RAIL_TOP + 0.02, z)
        b = proj(X + dx, RAIL_TOP - 0.07, z)
        d.line([(a[0] * SS, a[1] * SS), (b[0] * SS, b[1] * SS)], fill=fogcol((90, 20, 15), z, 0.6),
               width=max(2, int(0.022 * s)))
    draw_disc(d, X, RAIL_TOP + 0.045, z, 0.1, 0.045)


def draw_crate(d):
    X0, X1, zf, zb, Y1 = -3.6, -2.8, 6.8, 7.6, 0.8

    def Q(pts):
        return [(proj(*p)[0] * SS, proj(*p)[1] * SS) for p in pts]

    OUT = fogcol((20, 16, 10), zf, 0.6)
    k = 0.6
    d.polygon(Q([(X0, Y1, zf), (X1, Y1, zf), (X1, Y1, zb), (X0, Y1, zb)]), fill=fogcol((228, 178, 40), zf, k), outline=OUT)
    d.polygon(Q([(X1, 0, zf), (X1, Y1, zf), (X1, Y1, zb), (X1, 0, zb)]), fill=fogcol((176, 128, 22), zf, k), outline=OUT)
    fx0, fy1 = proj(X0, Y1, zf)
    fx1, fy0 = proj(X1, 0, zf)
    bw = max(2, int(0.02 * F / zf * SS))
    d.rectangle([fx0 * SS, fy1 * SS, fx1 * SS, fy0 * SS], fill=fogcol((246, 198, 38), zf, k), outline=OUT, width=bw)
    fw = (fx1 - fx0) * SS
    fh = (fy0 - fy1) * SS
    band = fogcol((25, 22, 18), zf, k)
    d.rectangle([fx0 * SS, fy1 * SS + fh * 0.06, fx1 * SS, fy1 * SS + fh * 0.13], fill=band)
    d.rectangle([fx0 * SS, fy0 * SS - fh * 0.13, fx1 * SS, fy0 * SS - fh * 0.06], fill=band)
    for word, col, yc, frac in (("DANGER", (20, 18, 16), 0.37, 0.80), ("BOMBS", (215, 30, 25), 0.66, 0.84)):
        f0 = ImageFont.truetype(FONT, 100)
        size = max(8, int(100 * fw * frac / f0.getlength(word)))
        fnt = ImageFont.truetype(FONT, size)
        tw = fnt.getlength(word)
        d.text((fx0 * SS + (fw - tw) / 2, fy1 * SS + fh * yc - size * 0.55), word, font=fnt,
               fill=fogcol(col, zf, k))
    for (Xd, zd, Yo) in ((-3.38, 7.0, 0), (-3.02, 7.05, 0), (-3.36, 7.4, 0), (-3.0, 7.38, 0), (-3.2, 7.2, 0.05)):
        draw_disc(d, Xd, Y1 + 0.02 + Yo, zd, 0.15, 0.045)


def draw_train(d, z, ss):
    def Pp(X, Y):
        x, y = proj(X, Y, z)
        return (x * ss, y * ss)

    k = 1.0 if z > 8 else 0.7
    OUT = fogcol((12, 12, 16), z, k)
    body = fogcol((44, 50, 62), z, k)
    ow = max(1, int(0.05 * F / z * ss))
    pts = [Pp(-1.5, 0.45)]
    for i in range(13):
        a = math.pi * i / 12
        pts.append(Pp(-1.5 * math.cos(a), 3.9 + 0.45 * math.sin(a)))
    pts.append(Pp(1.5, 0.45))
    d.polygon(pts, fill=body, outline=OUT, width=ow)
    d.polygon([Pp(-1.45, 0.62), Pp(1.45, 0.62), Pp(1.0, 0.02), Pp(-1.0, 0.02)], fill=fogcol((30, 32, 38), z, k), outline=OUT, width=ow)
    for i in range(-4, 5):
        d.line([Pp(i * 0.3, 0.6), Pp(i * 0.22, 0.04)], fill=OUT, width=max(1, ow // 2))
    d.rectangle([*Pp(-1.5, 0.95), *Pp(1.5, 0.62)], fill=fogcol((150, 32, 26), z, k), outline=OUT, width=ow)
    for sx in (-1, 1):
        a = Pp(sx * 0.25, 3.75)
        b = Pp(sx * 1.25, 3.05)
        d.rectangle([min(a[0], b[0]), a[1], max(a[0], b[0]), b[1]], fill=fogcol((70, 66, 52), z, k), outline=OUT, width=ow)
    d.rectangle([*Pp(-0.35, 2.05), *Pp(0.35, 1.7)], fill=fogcol((200, 190, 160), z, k), outline=OUT, width=ow)
    for (X, Y, r) in ((0, 2.55, 0.26), (-1.05, 1.2, 0.13), (1.05, 1.2, 0.13)):
        c = Pp(X, Y)
        rr = r * F / z * ss
        d.ellipse([c[0] - rr - ow, c[1] - rr - ow, c[0] + rr + ow, c[1] + rr + ow], fill=OUT)
        d.ellipse([c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr], fill=(255, 246, 215))


def glow(t, zt):
    gh, gw = H // 4, W // 4
    yy, xx = np.mgrid[0:gh, 0:gw].astype(np.float32) * 4
    gx, gy = proj(0, 2.55, zt)
    dist = np.hypot(xx - gx, yy - gy)
    I0 = min(max(25.0 / zt, 0.12), 1.8)
    r = max(5.0, F * 0.3 / zt)
    R = 80 + min(1800 / zt, 380)
    g = 255 * min(I0, 1.3) * np.exp(-(dist / r) ** 2) + 85 * I0 ** 0.8 / (1 + (dist / R) ** 2)
    for X in (-1.05, 1.05):
        lx, ly = proj(X, 1.2, zt)
        dd = np.hypot(xx - lx, yy - ly)
        g += 90 * min(I0, 1.5) * np.exp(-(dd / (r * 0.7)) ** 2)
    img = Image.fromarray(g.astype(np.float32), mode="F").resize((W, H), Image.BILINEAR)
    g = np.asarray(img)[..., None]
    return g * np.array([1.0, 0.93, 0.76], np.float32)


def draw_caption(img, t):
    d = ImageDraw.Draw(img)
    for (t0, t1, text, hi) in CAPTIONS:
        if not (t0 <= t < t1):
            continue
        age = t - t0
        fnt = ImageFont.truetype(FONT, 76)
        words = text.split()
        lines, cur = [], []
        for w_ in words:
            trial = " ".join(cur + [w_])
            if fnt.getlength(trial) > 930 and cur:
                lines.append(cur)
                cur = [w_]
            else:
                cur.append(w_)
        lines.append(cur)
        yoff = 34 * (1 - ease(age / 0.18))
        y = 250 + yoff
        sp = fnt.getlength(" ")
        for ln in lines:
            tw = sum(fnt.getlength(w_) for w_ in ln) + sp * (len(ln) - 1)
            x = (W - tw) / 2
            for w_ in ln:
                col = (255, 214, 0) if w_ in hi else (255, 255, 255)
                d.text((x, y), w_, font=fnt, fill=col, stroke_width=9, stroke_fill=(0, 0, 0))
                x += fnt.getlength(w_) + sp
            y += 96
    # BANG!
    last = None
    for (_, _, tb) in BOMBS:
        if t >= tb:
            last = tb
    if last is not None and t < 16.25:
        age = t - last
        size = int(210 * (1 + 0.55 * math.exp(-age * 11)))
        fnt = ImageFont.truetype(FONT, size)
        tw = fnt.getlength("BANG!")
        layer = Image.new("RGBA", (int(tw + 80), int(size * 1.4)), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.text((40, 10), "BANG!", font=fnt, fill=(236, 38, 28), stroke_width=14, stroke_fill=(255, 226, 90))
        layer = layer.rotate(7, expand=True, resample=Image.BICUBIC)
        img.paste(layer, (int(W / 2 - layer.width / 2), int(470 - layer.height / 2)), layer)


def render(fi):
    t = fi / FPS
    out = os.path.join(G["work"], "frames", f"f{fi:04d}.jpg")
    zt = train_z(t)
    base = Image.fromarray(G["bg"].astype(np.uint8))
    if zt >= 8:
        draw_train(ImageDraw.Draw(base), zt, 1)
    arr = np.asarray(base).astype(np.float32)
    # drifting fog
    n1, n2 = G["fog"]
    o1, o2 = int(t * 30) % W, int(t * 55) % W
    n = 0.62 * n1[:, o1:o1 + W] + 0.38 * n2[:, o2:o2 + W]
    a = np.clip(G["ay"] * (0.35 + 0.9 * n), 0, 0.75)[..., None]
    arr = arr * (1 - a) + FOGC * a
    # near pass (supersampled)
    canvas = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    items = [(7.2, "crate")]
    st = char_state(t)
    if st["vis"]:
        items.append((st["z"], "char"))
    for k, (bz, tp, tb) in enumerate(BOMBS):
        if t >= tp:
            items.append((bz, ("bomb", k)))
    if zt < 8:
        items.append((zt, "train"))
        if 15.4 <= t < 18.6:
            items.append((zt - 0.01, "sparks"))
    items.sort(key=lambda it: -it[0])
    for z_, kind in items:
        if kind == "crate":
            draw_crate(d)
        elif kind == "char":
            draw_char(d, st)
        elif kind == "train":
            draw_train(d, zt, SS)
        elif kind == "sparks":
            rng = np.random.default_rng(fi)
            for X in RAIL_X:
                x0, y0 = proj(X, 0.15, zt + 0.3)
                for _ in range(16):
                    ang = rng.uniform(-math.pi * 0.95, -math.pi * 0.05)
                    L = rng.uniform(0.1, 0.45) * F / zt
                    x1, y1 = x0 + math.cos(ang) * L, y0 + math.sin(ang) * L * 0.7
                    d.line([(x0 * SS, y0 * SS), (x1 * SS, y1 * SS)],
                           fill=(255, int(rng.uniform(170, 245)), 70), width=int(rng.uniform(2, 5)))
        else:
            draw_rail_bomb(d, kind[1], t)
    # bursts + smoke
    smoke = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    sd = ImageDraw.Draw(smoke)
    for k, (bz, tp, tb) in enumerate(BOMBS):
        age = t - tb
        if age < 0:
            continue
        (bx, by), _ = bomb_px(k)
        sc = F / bz * SS
        if age < 2.4:
            rng = np.random.default_rng(100 + k)
            for j in range(8):
                dx, rise = rng.uniform(-0.5, 0.5), rng.uniform(0.4, 1.1)
                px = bx * SS + dx * age * 0.6 * sc
                py = by * SS - rise * age * 0.8 * sc
                rr = (0.1 + 0.32 * age) * sc
                al = int(150 * (1 - age / 2.4))
                g = int(rng.uniform(120, 170))
                sd.ellipse([px - rr, py - rr, px + rr, py + rr], fill=(g, g, g + 6, al))
        if age < 0.32:
            R = (0.3 + 2.2 * age) * 0.6 * sc
            rng = np.random.default_rng(200 + k)
            for (rad, col) in ((R, (255, 140, 25, 255)), (R * 0.6, (255, 236, 140, 255))):
                pts = []
                off = rng.uniform(0, 1)
                for i in range(28):
                    a_ = 2 * math.pi * (i + off) / 28
                    rr = rad * (1.0 if i % 2 == 0 else 0.45) * rng.uniform(0.8, 1.15)
                    pts.append((bx * SS + math.cos(a_) * rr, by * SS + math.sin(a_) * rr * 0.8))
                d.polygon(pts, fill=col)
            rr = R * 0.22
            d.ellipse([bx * SS - rr, by * SS - rr, bx * SS + rr, by * SS + rr], fill=(255, 255, 255, 255))
    canvas.alpha_composite(smoke)
    canvas = canvas.resize((W, H), Image.LANCZOS)
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert("RGBA")
    img.alpha_composite(canvas)
    arr = np.asarray(img.convert("RGB")).astype(np.float32)
    arr += glow(t, zt)
    # flash + shake
    flash, shake = 0.0, 0.0
    for (_, _, tb) in BOMBS:
        age = t - tb
        if age >= 0:
            flash += 0.42 * math.exp(-age * 16)
            shake += 26 * math.exp(-age * 9)
    if 15.5 <= t < 18.5:
        shake += 3
    if flash > 0.003:
        arr = arr + (np.array([255, 240, 210], np.float32) - arr) * min(flash, 0.8)
    arr = arr * G["vig"] + G["grain"][fi % 6]
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    draw_caption(img, t)
    if shake > 0.5:
        dx = int(shake * math.sin(t * 97.0))
        dy = int(shake * math.cos(t * 83.0))
        a2 = np.asarray(img)
        pad = np.pad(a2, ((40, 40), (40, 40), (0, 0)), mode="edge")
        a2 = pad[40 + dy:40 + dy + H, 40 + dx:40 + dx + W]
        img = Image.fromarray(a2)
    img.save(out, quality=93)
    return fi


# ---------------------------------------------------------------- audio
SR = 44100


def lp(x, fc, order=4):
    Xf = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    Xf *= 1 / (1 + (f / fc) ** order)
    return np.fft.irfft(Xf, len(x))


def hp(x, fc, order=4):
    return x - lp(x, fc, order)


def build_audio(path):
    n = int(SR * (DUR + 0.3))
    t = np.arange(n) / SR
    rng = np.random.default_rng(7)
    mix = np.zeros(n)

    def place(sig, t0, gain=1.0):
        i0 = int(t0 * SR)
        i1 = min(n, i0 + len(sig))
        mix[i0:i1] += sig[: i1 - i0] * gain

    # wind
    wind = lp(rng.normal(0, 1, n), 380)
    wind /= np.abs(wind).max()
    mix += wind * (0.55 + 0.45 * np.sin(2 * np.pi * 0.13 * t)) * 0.09
    # tense drone
    drone = np.sin(2 * np.pi * 55 * t) + 0.6 * np.sin(2 * np.pi * 82.4 * t) + 0.3 * np.sin(2 * np.pi * 110.3 * t)
    denv = np.clip(0.4 + t / 14, 0, 1.0) * (t < 15.0) + (t >= 16.5) * np.clip((t - 16.5) / 2, 0, 0.5)
    mix += drone * denv * 0.045

    # horn
    def horn(dur, lpf):
        tt = np.arange(int(dur * SR)) / SR
        s = np.zeros_like(tt)
        for f0 in (311.1, 369.99, 466.16):
            for h in range(1, 9):
                s += np.sin(2 * np.pi * f0 * h * tt + h) / h
        env = np.clip(tt / 0.08, 0, 1) * np.clip((dur - tt) / 0.3, 0, 1)
        s = lp(s * env, lpf)
        return s / np.abs(s).max()

    place(horn(1.5, 700), 0.5, 0.13)
    place(horn(1.1, 2200), 11.0, 0.32)
    # rumble
    br = np.cumsum(rng.normal(0, 1, n))
    br = hp(br, 20, 2)
    br = lp(br, 110)
    br /= np.abs(br).max()
    renv = np.interp(t, [0, 6, 15, 15.5, 18.5, 20.5, 30], [0, 0.05, 1.0, 1.0, 0.45, 0.0, 0.0])
    mix += br * renv * 0.33

    def burst(dur, fc_lo, fc_hi, decay):
        m = int(dur * SR)
        s = rng.normal(0, 1, m)
        s = hp(lp(s, fc_hi), fc_lo)
        s *= np.exp(-np.arange(m) / SR / decay)
        return s / (np.abs(s).max() + 1e-9)

    # wheel clacks
    tc, per = 10.5, 0.55
    while tc < 15.0:
        g = 0.05 + 0.25 * (tc - 10.5) / 4.5
        place(burst(0.06, 900, 4000, 0.015), tc, g)
        place(burst(0.06, 900, 4000, 0.015), tc + per * 0.3, g * 0.8)
        tc += per
        per = max(0.26, per * 0.93)
    # placement clicks
    for (_, tp, _) in BOMBS:
        m = int(0.08 * SR)
        tt = np.arange(m) / SR
        s = (np.sin(2 * np.pi * 2400 * tt) + 0.6 * np.sin(2 * np.pi * 3700 * tt)) * np.exp(-tt / 0.015)
        place(s, tp, 0.22)
        place(burst(0.02, 2000, 9000, 0.004), tp, 0.15)
    # bangs
    for i, (_, _, tb) in enumerate(BOMBS):
        m = int(0.9 * SR)
        tt = np.arange(m) / SR
        s = burst(0.9, 60, 7000, 0.09) + 1.4 * np.sin(2 * np.pi * 52 * tt) * np.exp(-tt / 0.18)
        s = np.tanh(s * 2.2)
        place(s, tb, 0.85)
        place(lp(s, 1500), tb + 0.13, 0.3)
    # brake squeal
    m = int(3.0 * SR)
    tt = np.arange(m) / SR
    fq = 2900 + 70 * np.sin(2 * np.pi * 6.5 * tt) + 40 * np.sin(2 * np.pi * 0.7 * tt)
    ph = 2 * np.pi * np.cumsum(fq) / SR
    sq = np.sin(ph) + 0.35 * np.sin(2 * ph) + 0.15 * np.sin(3 * ph)
    sq *= np.clip(tt / 0.2, 0, 1) * np.clip((3.0 - tt) / 0.6, 0, 1)
    place(sq, 15.6, 0.1)
    place(burst(3.0, 3000, 9000, 1.5) * np.clip((3.0 - tt) / 0.5, 0, 1), 15.6, 0.05)
    # air release hiss + stop clunk
    place(burst(1.6, 1800, 7000, 0.6), 18.7, 0.14)
    m = int(0.4 * SR)
    tt = np.arange(m) / SR
    place(np.sin(2 * np.pi * 70 * tt) * np.exp(-tt / 0.08), 18.5, 0.35)

    mix /= np.abs(mix).max() / 0.9
    fade = np.clip((DUR + 0.3 - t) / 0.8, 0, 1)
    mix *= fade
    pcm = (mix * 32767).astype(np.int16)
    st = np.stack([pcm, pcm], 1)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(st.tobytes())


# ---------------------------------------------------------------- main
def main():
    work, out = sys.argv[1], sys.argv[2]
    os.makedirs(os.path.join(work, "frames"), exist_ok=True)
    bg = os.path.join(work, "bg.npy")
    if not os.path.exists(bg):
        print("building background...", flush=True)
        build_bg(bg)
    only = [int(a) for a in sys.argv[3:]]
    frames = only if only else list(range(NF))
    with Pool(4, initializer=worker_init, initargs=(work,)) as pool:
        for i, _ in enumerate(pool.imap_unordered(render, frames, chunksize=4)):
            if i % 60 == 0:
                print(f"frame {i}/{len(frames)}", flush=True)
    if only:
        return
    wav = os.path.join(work, "audio.wav")
    build_audio(wav)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS),
                    "-i", os.path.join(work, "frames", "f%04d.jpg"), "-i", wav,
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "19", "-preset", "medium",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
    print("wrote", out)


if __name__ == "__main__":
    main()
