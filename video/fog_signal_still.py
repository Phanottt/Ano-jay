"""4K still of the fog-signal scene with high-detail, 3D-shaded ballast gravel.

Reuses the scene pieces from fog_signal_short.py but replaces the ground with a
per-pixel height field (angular Worley stones + chips + grit), lit by moonlight
and the distant train headlight.

Usage: python3 fog_signal_still.py <out.jpg> [t]
"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import fog_signal_short as fs

K = 3                      # internal render = 3x the 1080x1920 base, saved at 2x (2160x3840)
fs.W, fs.H = 1080 * K, 1920 * K
fs.CX, fs.HOR, fs.F = 540.0 * K, 820.0 * K, 1100.0 * K
fs.SS = 1
fs.CAMX = -0.6
W, H, F, HOR, CAMH, CAMX = fs.W, fs.H, fs.F, fs.HOR, fs.CAMH, fs.CAMX
hsh, proj = fs.hsh, fs.proj
FOGC = fs.FOGC


def vnoise(X, Z, cell, seed):
    x, z = X / cell, Z / cell
    ix, iz = np.floor(x), np.floor(z)
    fx, fz = x - ix, z - iz
    fx, fz = fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)
    a, b = hsh(ix + seed, iz), hsh(ix + 1 + seed, iz)
    c, d = hsh(ix + seed, iz + 1), hsh(ix + 1 + seed, iz + 1)
    return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz


def worley(gx, gz, seed):
    ix0, iz0 = np.floor(gx), np.floor(gz)
    f1 = np.full(gx.shape, 9.0, np.float32)
    f2 = np.full(gx.shape, 9.0, np.float32)
    idx = np.zeros(gx.shape, np.float32)
    idz = np.zeros(gx.shape, np.float32)
    ddx = np.zeros(gx.shape, np.float32)
    ddz = np.zeros(gx.shape, np.float32)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            cx, cz = ix0 + di, iz0 + dj
            px = cx + 0.1 + 0.8 * hsh(cx + seed, cz)
            pz = cz + 0.1 + 0.8 * hsh(cx + 57 + seed, cz + 13)
            sx = 0.75 + 0.55 * hsh(cx + 3 + seed, cz + 3)
            dx, dz = (gx - px) * sx, gz - pz
            # blend of euclidean + chebyshev distance -> angular, crushed-rock facets
            dd = (0.55 * np.hypot(dx, dz) + 0.45 * np.maximum(np.abs(dx), np.abs(dz))).astype(np.float32)
            closer = dd < f1
            f2 = np.where(closer, f1, np.minimum(f2, dd))
            idx = np.where(closer, cx, idx)
            idz = np.where(closer, cz, idz)
            ddx = np.where(closer, dx, ddx)
            ddz = np.where(closer, dz, ddz)
            f1 = np.where(closer, dd, f1)
    return f1, f2, idx, idz, ddx, ddz


ROCK = np.array([
    [0.50, 0.49, 0.48],   # grey granite
    [0.62, 0.60, 0.57],   # light granite
    [0.30, 0.30, 0.31],   # basalt
    [0.56, 0.46, 0.37],   # warm sandstone
    [0.44, 0.38, 0.32],   # brown
    [0.70, 0.67, 0.62],   # pale quartzite
    [0.47, 0.42, 0.40],   # pinkish granite
    [0.38, 0.37, 0.35],   # dark grey
], np.float32)


def stones(X, Z, cell, seed, hscale, base=0.0, fill=(0.55, 1.0)):
    f1, f2, idx, idz, ddx, ddz = worley(X / cell, Z / cell, seed)
    t = np.clip(f1 / (0.5 * (f1 + f2) + 1e-6), 0, 1)
    rsz = fill[0] + (fill[1] - fill[0]) * hsh(idx + 41, idz + seed)   # per-stone size -> gaps
    inside = t < rsz
    tt = np.clip(t / rsz, 0, 1)
    dome = np.sqrt(np.clip(1 - tt ** 2.2, 0, 1))
    r1, r2, r3 = hsh(idx + seed, idz + 1), hsh(idx + 2, idz + seed), hsh(idx + 9, idz + 4 + seed)
    tiltx, tiltz = (r1 - 0.5) * 1.1, (r2 - 0.5) * 1.1
    h = base + cell * rsz * hscale * ((0.45 + 0.55 * r3) * dome + (tiltx * ddx + tiltz * ddz) * 0.4 * dome)
    h = np.where(inside, h, -1.0)
    pick = np.clip((hsh(idx + 21, idz + 7 + seed) * len(ROCK)).astype(np.int32), 0, len(ROCK) - 1)
    alb = ROCK[pick] * (0.8 + 0.4 * hsh(idx + 5, idz + 31 + seed))[..., None]
    crack = np.clip((1 - tt) / 0.35, 0, 1)
    ks = 0.1 + 0.45 * hsh(idx + 77, idz + seed)
    return h, alb, crack, ks


def ground_fields():
    Hm = np.zeros((H, W), np.float32)
    alb = np.zeros((H, W, 3), np.float32)
    ao = np.ones((H, W), np.float32)
    ksp = np.zeros((H, W), np.float32)
    ys = np.arange(H) + 0.5
    xs = np.arange(W) + 0.5
    y0 = int(HOR) + 1
    for r0 in range(y0, H, 240):
        r1 = min(H, r0 + 240)
        z = (F * CAMH / (ys[r0:r1] - HOR))[:, None].astype(np.float32)
        X = (CAMX + (xs[None, :] - fs.CX) * z / F).astype(np.float32)
        Z = np.broadcast_to(z, X.shape).astype(np.float32)
        far = Z > 45
        # three sizes of crushed stone + a floor of fines/dust
        g1 = vnoise(X, Z, 0.0045, 11)
        g2 = vnoise(X, Z, 0.012, 23)
        layers = [stones(X, Z, 0.066, 0, 0.6, 0.0, (0.62, 1.0)),
                  stones(X, Z, 0.037, 300, 0.55, -0.006, (0.55, 1.0)),
                  stones(X, Z, 0.016, 500, 0.5, -0.013, (0.5, 0.95))]
        h = -0.019 + 0.003 * g2 + 0.002 * g1
        fines = np.array([0.30, 0.28, 0.26], np.float32) * (0.6 + 0.7 * vnoise(X, Z, 0.003, 91))[..., None]
        a = fines
        crack = np.full(X.shape, 0.15, np.float32)
        ks = np.full(X.shape, 0.05, np.float32)
        for (hl, al, cl, kl) in layers:
            win = hl > h
            h = np.where(win, hl, h)
            a = np.where(win[..., None], al, a)
            crack = np.where(win, cl, crack)
            ks = np.where(win, kl, ks)
        grit = 0.72 + 0.42 * g1 * g2 + 0.14 * (hsh(np.floor(X / 0.0022), np.floor(Z / 0.0022)) > 0.93)
        h = h + 0.0016 * (g1 - 0.5) + 0.0012 * (g2 - 0.5)
        a = a * grit[..., None]
        # ballast extent / shoulder, dirt outside
        edge = 1.6 + 0.25 * (vnoise(X * 0 + 1, Z, 0.4, 3) - 0.5)
        ax = np.abs(X)
        inb = ax < edge
        shoulder = (ax >= edge) & (ax < edge + 0.7)
        dirt_a = np.array([0.20, 0.19, 0.15], np.float32) * (0.7 + 0.6 * vnoise(X, Z, 0.08, 41))[..., None]
        dirt_a *= (0.85 + 0.3 * g1)[..., None]
        stone_here = h > -0.012
        _, _, pid, pidz, _, _ = worley(X / 0.04, Z / 0.04, 900)
        dens = np.where(shoulder, 0.6, 0.1)
        keep = inb | ((hsh(pid, pidz) < dens) & stone_here)
        h = np.where(keep, h, -0.02 + 0.004 * g2)
        a = np.where(keep[..., None], a, dirt_a)
        # rust staining near the rails
        rust = np.zeros_like(X)
        for xr in fs.RAIL_X:
            rust = np.maximum(rust, np.exp(-np.abs(X - xr) / 0.18))
        rust *= 0.55 * (0.6 + 0.8 * vnoise(X, Z, 0.05, 61))
        a = a * (1 - rust[..., None] * 0.55) + np.array([0.36, 0.18, 0.09], np.float32) * rust[..., None] * 0.55
        # sleepers (ties): flat wooden tops, stones spill over the edges
        tz = np.mod(Z, 0.65)
        tid = np.floor(Z / 0.65)
        tiem = (ax < 1.3) & (tz > 0.02) & (tz < 0.27)
        bev = np.minimum(np.minimum(tz - 0.02, 0.27 - tz), 1.3 - ax)
        th = 0.022 - 0.02 * np.clip(1 - bev / 0.02, 0, 1)
        grain = (0.78 + 0.22 * np.sin(X * 90 + 25 * vnoise(X, Z, 0.08, 71) + hsh(tid, tid * 0 + 5) * 30)
                 * (0.85 + 0.3 * vnoise(X, Z * 4, 0.01, 73)))
        cracks = vnoise(X * 0.2, Z * 3, 0.02, 79) > 0.82
        wood = np.array([0.42, 0.29, 0.19], np.float32) * (0.7 + 0.45 * hsh(tid, tid * 0 + 3))[..., None]
        wood = wood * grain[..., None]
        wood[cracks] *= 0.35
        tie_on = tiem & (th + 0.0015 * g1 > h)
        h = np.where(tie_on, th + 0.0015 * g1, h)
        a = np.where(tie_on[..., None], wood, a)
        ks = np.where(tie_on, 0.08, ks)
        crack = np.where(tie_on, 1.0, crack)
        # ambient occlusion: cracks + low points
        occ = (0.3 + 0.7 * crack ** 0.6) * np.clip(0.35 + (h + 0.012) / 0.03, 0.3, 1.0)
        # far away: flatten (fog hides it, avoids aliasing)
        h = np.where(far, 0, h)
        Hm[r0:r1] = h
        alb[r0:r1] = a
        ao[r0:r1] = occ
        ksp[r0:r1] = ks
    return Hm, alb, ao, ksp


def shade(Hm, alb, ao, ksp, zt):
    out = np.zeros((H, W, 3), np.float32)
    ys = np.arange(H) + 0.5
    xs = np.arange(W) + 0.5
    gy_all, gx_all = np.gradient(Hm)
    y0 = int(HOR) + 1
    Lm = np.array([-0.45, 1.0, 0.55], np.float32)
    Lm /= np.linalg.norm(Lm)
    cm = np.array([0.66, 0.68, 0.74], np.float32) * 1.0
    ch = np.array([1.0, 0.86, 0.62], np.float32)
    amb = np.array([0.22, 0.23, 0.26], np.float32)
    for r0 in range(y0, H, 240):
        r1 = min(H, r0 + 240)
        z = (F * CAMH / (ys[r0:r1] - HOR))[:, None].astype(np.float32)
        X = (CAMX + (xs[None, :] - fs.CX) * z / F).astype(np.float32)
        dXpx = z / F
        dZpx = -(z ** 2) / (F * CAMH)
        dhdX = np.clip(gx_all[r0:r1] / dXpx, -3, 3)
        dhdZ = np.clip(gy_all[r0:r1] / dZpx, -3, 3)
        n = np.stack([-dhdX, np.ones_like(dhdX), -dhdZ], -1)
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        h = Hm[r0:r1]
        V = np.stack([CAMX - X, CAMH - h, -np.broadcast_to(z, X.shape)], -1)
        V /= np.linalg.norm(V, axis=-1, keepdims=True)
        Lh = np.stack([0 - X, 2.55 - h, zt - np.broadcast_to(z, X.shape)], -1)
        Lh /= np.linalg.norm(Lh, axis=-1, keepdims=True)
        dm = np.clip((n * Lm).sum(-1), 0, 1)
        dh = np.clip((n * Lh).sum(-1), 0, 1)
        Hm_ = Lm + V
        Hm_ /= np.linalg.norm(Hm_, axis=-1, keepdims=True)
        Hh_ = Lh + V
        Hh_ /= np.linalg.norm(Hh_, axis=-1, keepdims=True)
        ks = ksp[r0:r1][..., None]
        sm = np.clip((n * Hm_).sum(-1), 0, 1) ** 45
        sh_ = np.clip((n * Hh_).sum(-1), 0, 1) ** 70
        a = alb[r0:r1]
        o = ao[r0:r1][..., None]
        col = a * (amb * o + cm * dm[..., None] * (0.55 + 0.45 * o) + ch * 0.5 * dh[..., None] * o)
        col += ks * (cm * sm[..., None] * 0.55 + ch * sh_[..., None] * 0.9) * o
        col = col * 255 * 0.95
        fog = (1 - np.exp(-np.broadcast_to(z, X.shape) / fs.FOGD))[..., None]
        out[r0:r1] = col * (1 - fog) + FOGC * fog
    # sky
    sky = ys < HOR + 0.5
    u = (ys[sky] / HOR)[:, None, None]
    top = np.array([20, 26, 38], np.float32)
    hor = np.array([102, 116, 130], np.float32)
    out[sky] = top * (1 - u ** 1.6) + hor * (u ** 1.6)
    return out


def draw_track_hardware(d):
    zs = np.geomspace(0.6, 400, 760)
    # tie plates + spikes
    for tid in range(1, 120):
        z0, z1 = tid * 0.65 + 0.045, tid * 0.65 + 0.245
        if z1 < 1.0:
            continue
        zm = (z0 + z1) / 2
        for xr in fs.RAIL_X:
            q = [proj(xr - 0.12, 0.024, z0), proj(xr + 0.12, 0.024, z0),
                 proj(xr + 0.12, 0.024, z1), proj(xr - 0.12, 0.024, z1)]
            d.polygon(q, fill=fs.fogcol((52, 38, 30), zm), outline=fs.fogcol((25, 18, 14), zm))
            for sx in (-0.09, 0.09):
                for sz in (z0 + 0.05, z1 - 0.05):
                    c = proj(xr + sx, 0.03, sz)
                    r = max(1.0, 0.014 * F / sz)
                    d.rectangle([c[0] - r, c[1] - r * 0.6, c[0] + r, c[1] + r * 0.6],
                                fill=fs.fogcol((36, 30, 28), sz))
    # rails: foot, rusty web/side, polished head
    for xr in fs.RAIL_X:
        inner = 1 if xr < CAMX else -1
        for z0, z1 in reversed(list(zip(zs[:-1], zs[1:]))):
            zm = (z0 + z1) / 2
            foot = [proj(xr - 0.075, 0.035, z0), proj(xr + 0.075, 0.035, z0),
                    proj(xr + 0.075, 0.035, z1), proj(xr - 0.075, 0.035, z1)]
            d.polygon(foot, fill=fs.fogcol((70, 46, 34), zm))
            xs_ = xr + inner * 0.016
            web = [proj(xs_, 0.135, z0), proj(xs_, 0.04, z0), proj(xs_, 0.04, z1), proj(xs_, 0.135, z1)]
            rr = 0.5 + 0.5 * math.sin(zm * 7.3) * math.sin(zm * 2.1)
            d.polygon(web, fill=fs.fogcol((int(78 + 20 * rr), int(48 + 8 * rr), 34), zm))
            xh = xr + inner * 0.036
            side = [proj(xh, fs.RAIL_TOP, z0), proj(xh, 0.135, z0), proj(xh, 0.135, z1), proj(xh, fs.RAIL_TOP, z1)]
            d.polygon(side, fill=fs.fogcol((88, 84, 82), zm))
            top = [proj(xr - 0.036, fs.RAIL_TOP, z0), proj(xr + 0.036, fs.RAIL_TOP, z0),
                   proj(xr + 0.036, fs.RAIL_TOP, z1), proj(xr - 0.036, fs.RAIL_TOP, z1)]
            d.polygon(top, fill=fs.fogcol((196, 200, 208), zm))
            band = [proj(xr - 0.012, fs.RAIL_TOP, z0), proj(xr + 0.016, fs.RAIL_TOP, z0),
                    proj(xr + 0.016, fs.RAIL_TOP, z1), proj(xr - 0.012, fs.RAIL_TOP, z1)]
            d.polygon(band, fill=fs.fogcol((232, 236, 242), zm))


def main():
    out = sys.argv[1]
    t = float(sys.argv[2]) if len(sys.argv) > 2 else 7.5
    zt = fs.train_z(t)
    print("ground fields...", flush=True)
    Hm, alb, ao, ksp = ground_fields()
    print("shading...", flush=True)
    img = shade(Hm, alb, ao, ksp, zt)
    del Hm, alb, ao, ksp
    pil = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8))
    del img
    d = ImageDraw.Draw(pil)
    print("hardware, trees...", flush=True)
    draw_track_hardware(d)
    rng = np.random.default_rng(11)
    objs = []
    for _ in range(90):
        zz = rng.uniform(150, 260)
        Xt = rng.uniform(-45, 45)
        if abs(Xt) > 3.5:
            objs.append((zz, "tree", Xt, rng.uniform(9, 15)))
    for _ in range(190):
        zz = 6 + rng.random() ** 1.7 * 150
        side = -1 if rng.random() < 0.5 else 1
        objs.append((zz, "tree", side * (4.6 + rng.random() * 12 + zz * 0.04), rng.uniform(8, 14)))
    for k in range(9):
        objs.append((9 + 24 * k, "pole", 3.6, 9 + 24 * (k + 1)))
    objs.sort(key=lambda o: -o[0])
    for o in objs:
        if o[1] == "tree":
            fs.draw_tree(d, o[2], o[0], o[3], rng)
        else:
            fs.draw_pole(d, o[2], o[0], o[3])
    fs.draw_train(d, zt, 1)
    arr = np.asarray(pil).astype(np.float32)
    # fog banks
    rng2 = np.random.default_rng(5)
    small = Image.fromarray((rng2.random((24, 34)) * 255).astype(np.uint8))
    nz = np.asarray(small.resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(34 * K))).astype(np.float32) / 255
    nz = (nz - nz.min()) / (nz.max() - nz.min() + 1e-6)
    y = np.arange(H, dtype=np.float32)[:, None]
    ay = 0.10 + 0.36 * np.exp(-((y - 860 * K) / (300 * K)) ** 2)
    ay = np.where(y > 1300 * K, ay * np.clip(1 - (y - 1300 * K) / (900 * K), 0.25, 1), ay)
    a = np.clip(ay * (0.35 + 0.9 * nz), 0, 0.75)[..., None]
    arr = arr * (1 - a) + FOGC * a
    # near objects: crate, worker, fog signals
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(canvas)
    st = fs.char_state(t)
    items = [(7.2, "crate"), (st["z"], "char")]
    for k, (bz, tp, tb) in enumerate(fs.BOMBS):
        if t >= tp:
            items.append((bz, k))
    for z_, kind in sorted(items, key=lambda it: -it[0]):
        if kind == "crate":
            fs.draw_crate(cd)
        elif kind == "char":
            if st["vis"]:
                fs.draw_char(cd, st)
        else:
            fs.draw_rail_bomb(cd, kind, t)
    base = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).convert("RGBA")
    base.alpha_composite(canvas)
    arr = np.asarray(base.convert("RGB")).astype(np.float32)
    # headlight glow (computed at quarter res)
    gh, gw = H // 4, W // 4
    yy, xx = np.mgrid[0:gh, 0:gw].astype(np.float32) * 4
    gx, gy = proj(0, 2.55, zt)
    dist = np.hypot(xx - gx, yy - gy)
    I0 = min(max(25.0 / zt, 0.12), 1.8)
    g = 255 * 1.1 * np.exp(-(dist / (16 * K)) ** 2) + 95 * I0 ** 0.6 / (1 + (dist / (110 * K)) ** 2)
    g = np.asarray(Image.fromarray(g.astype(np.float32), mode="F").resize((W, H), Image.BILINEAR))[..., None]
    arr += g * np.array([1.0, 0.93, 0.76], np.float32)
    # vignette + fine grain
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    r2 = ((xx - 540 * K) / (700 * K)) ** 2 + ((yy - 900 * K) / (1150 * K)) ** 2
    arr *= np.clip(1 - 0.36 * r2, 0.45, 1)[..., None]
    arr += np.random.default_rng(1).normal(0, 2.5, (H, W, 1)).astype(np.float32)
    final = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).resize((2160, 3840), Image.LANCZOS)
    final.save(out, quality=95)
    print("wrote", out)


if __name__ == "__main__":
    main()
