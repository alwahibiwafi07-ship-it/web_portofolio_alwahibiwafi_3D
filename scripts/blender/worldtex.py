# tekstur prosedural (numpy) untuk dunia proyek, semua bisa diulang (tileable)
# nilai piksel dalam sRGB; warna akhir = tekstur x warna vertex (tint x AO)
import numpy as np
import bpy


def vn(n, cx, rng, cy=None):
    # value noise tileable, jumlah sel boleh beda per sumbu (cx kolom, cy baris)
    cy = cy or cx
    g = rng.random((cy, cx))
    x = np.arange(n) * cx / n
    y = np.arange(n) * cy / n
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    tx, ty = x - x0, y - y0
    tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
    x0 %= cx
    y0 %= cy
    x1, y1 = (x0 + 1) % cx, (y0 + 1) % cy
    a = g[:, x0] * (1 - tx) + g[:, x1] * tx
    return a[y0, :] * (1 - ty)[:, None] + a[y1, :] * ty[:, None]


def fbm(n, rng, octs=((4, .5), (8, .25), (16, .15), (32, .1))):
    return sum(w * vn(n, c, rng) for c, w in octs) / sum(w for _, w in octs)


def to_image(name, rgb):
    # simpan ke bpy image (baris 0 = bawah), balikan (image, rata2 linear)
    rgb = np.clip(rgb, 0, 1).astype(np.float32)
    if rgb.ndim == 2:
        rgb = np.repeat(rgb[..., None], 3, axis=2)
    h, w = rgb.shape[:2]
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = rgb
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img, float(np.mean(((rgb + 0.055) / 1.055) ** 2.4))


def tex_stone(n=1024, seed=11):
    # paving batu: 16 baris, blok selang-seling, nat gelap, tepi aus
    rng = np.random.default_rng(seed)
    rows, per = 16, 7
    h = n // rows
    xs = np.arange(n)
    bid = np.zeros((n, n), int)
    dx = np.zeros((n, n))
    for ri in range(rows):
        w = rng.uniform(0.6, 1.4, per)
        e = np.concatenate([[0], np.cumsum(w)]) / w.sum() * n
        xx = (xs - rng.uniform(0, n)) % n
        k = np.clip(np.searchsorted(e, xx, side="right") - 1, 0, per - 1)
        bid[ri * h:(ri + 1) * h, :] = ri * per + k
        dx[ri * h:(ri + 1) * h, :] = np.minimum(xx - e[k], e[k + 1] - xx)
    yy = np.arange(n) % h
    d = np.minimum(dx, np.minimum(yy, h - yy)[:, None])
    base = rng.uniform(0.70, 0.98, rows * per)[bid]
    nz, fine = fbm(n, rng), vn(n, 160, rng)
    bev = np.clip(d / 7.0, 0, 1) ** 0.5
    v = base * (0.80 + 0.20 * bev) + 0.14 * (nz - 0.5) + 0.07 * (fine - 0.5)
    mortar = np.clip((d - 1.5) / 1.5, 0, 1)
    v = v * mortar + (0.30 + 0.10 * nz) * (1 - mortar)
    return to_image("T_Stone", v)


def tex_wood(n=512, seed=12):
    # papan kayu tegak: serat, sambungan, mata kayu
    rng = np.random.default_rng(seed)
    pw = n // 8
    x = np.arange(n)
    pid, xl = x // pw, x % pw
    base = rng.uniform(0.74, 0.96, 8)[pid][None, :]
    warp = vn(n, 5, rng, 3) * 14
    grain = np.sin((xl[None, :] + warp) * 2 * np.pi / 7.0)
    streak = vn(n, 96, rng, 6)
    v = base * (0.90 + 0.05 * grain + 0.16 * (streak - 0.5)) + 0.08 * (fbm(n, rng) - 0.5)
    d = np.minimum(xl, pw - xl)[None, :]
    v = v * (0.50 + 0.50 * np.clip(d / 2.5, 0, 1))
    yy = np.arange(n)[:, None]
    joint = rng.integers(0, n, 8)[pid][None, :]
    v = v * (0.55 + 0.45 * np.clip(np.abs(yy - joint) / 2.0, 0, 1))
    gy, gx = np.mgrid[0:n, 0:n]
    for _ in range(5):
        cx, cy = rng.integers(0, n, 2)
        r = np.hypot((gx - cx + n / 2) % n - n / 2, ((gy - cy + n / 2) % n - n / 2) * 0.45)
        v = v * (1 - 0.35 * np.exp(-(r / 5.0) ** 2)) * (1 - 0.08 * np.cos(r * 1.3) * np.exp(-(r / 14.0) ** 2))
    return to_image("T_Wood", v)


def tex_metal(n=512, seed=13):
    # logam disikat + panel, paku keling, goresan
    rng = np.random.default_rng(seed)
    v = 0.80 + 0.16 * (vn(n, 4, rng, 256) - 0.5) + 0.16 * (fbm(n, rng) - 0.5)
    q = n // 2
    x = np.arange(n)
    dl = np.minimum(x % q, q - x % q)
    seam = np.minimum(dl[None, :], dl[:, None])
    v = v * (0.45 + 0.55 * np.clip((seam - 1) / 2.0, 0, 1))
    gy, gx = np.mgrid[0:n, 0:n]
    pts = [(e, 16 + 32 * k) for e in (10, q - 10, q + 10, n - 10) for k in range(n // 32)]
    pts += [(b, a) for a, b in pts]
    best = np.full((n, n), 99.0)
    for px_, py_ in pts:
        best = np.minimum(best, np.hypot(gx - px_, gy - py_))
    v = v + 0.18 * (best < 2.2) - 0.22 * ((best >= 2.2) & (best < 3.6))
    for _ in range(45):
        x0, y0 = rng.uniform(0, n, 2)
        a, ln = rng.uniform(0, np.pi), rng.uniform(20, 110)
        t = np.linspace(0, ln, int(ln * 2))
        xi = ((x0 + np.cos(a) * t) % n).astype(int)
        yi = ((y0 + np.sin(a) * t) % n).astype(int)
        v[yi, xi] += 0.10
    return to_image("T_Metal", v)


def tex_roof(n=512, seed=14):
    # atap ijuk: lapisan bertumpuk + serat tegak
    rng = np.random.default_rng(seed)
    ch = n // 8
    gy = np.arange(n)[:, None] + 7 * vn(n, 12, rng, 2) * 2
    t = (gy % ch) / ch
    band = 0.35 + 0.65 * t ** 0.6
    strands = 0.6 * vn(n, 192, rng, 5) + 0.4 * vn(n, 96, rng, 3)
    v = band * (0.70 + 0.45 * strands) + 0.06 * (fbm(n, rng) - 0.5)
    return to_image("T_Roof", v * 0.95)


def tex_fabric(n=256, seed=15):
    # kain kanvas: anyaman halus + belang samar
    rng = np.random.default_rng(seed)
    gy, gx = np.mgrid[0:n, 0:n]
    weave = np.sin(gx * np.pi / 2) * np.sin(gy * np.pi / 2)
    v = 0.86 + 0.06 * weave + 0.10 * (fbm(n, rng, ((4, .6), (16, .4))) - 0.5) + 0.04 * (vn(n, 128, rng) - 0.5)
    return to_image("T_Fabric", v)


def tex_ground(n=512, seed=16):
    # tanah/rumput belang
    rng = np.random.default_rng(seed)
    clump = np.clip((vn(n, 48, rng) - 0.55) * 4, 0, 1)
    v = 0.74 + 0.30 * (fbm(n, rng) - 0.5) + 0.10 * clump + 0.08 * (vn(n, 128, rng) - 0.5)
    return to_image("T_Ground", v)


def tex_carving(n=1024, seed=17):
    # ukiran minang berwarna: pucuak rabuang, kaluak paku (spiral), belah ketupat + bunga
    rng = np.random.default_rng(seed)
    C = {k: np.array(v) for k, v in dict(
        red=(0.52, 0.09, 0.07), dred=(0.30, 0.05, 0.05), gold=(0.90, 0.67, 0.26),
        blk=(0.07, 0.05, 0.05), teal=(0.13, 0.40, 0.34), cream=(0.93, 0.85, 0.66)).items()}
    gy, gx = np.mgrid[0:n, 0:n].astype(np.float32)
    img = np.zeros((n, n, 3), np.float32)
    hgt = np.zeros((n, n), np.float32)

    def paint(mask, col, h):
        img[mask] = C[col]
        hgt[mask] = h

    def tri_band(y0, y1, up):
        cw = n / 8
        band = (gy >= y0) & (gy < y1)
        paint(band, "blk", 0.0)
        lx = gx % cw - cw / 2
        ty = (gy - y0) / (y1 - y0)
        ty = ty if up else 1 - ty
        hw = (1 - ty) * cw / 2
        paint(band & (np.abs(lx) < hw * 0.97), "gold", 1.0)
        paint(band & (np.abs(lx) < hw * 0.97 - 9) & (ty > 0.07), "red", 0.3)
        paint(band & (np.abs(lx) < hw * 0.97 - 20) & (ty > 0.16), "gold", 1.0)
        lx2 = (gx + cw / 2) % cw - cw / 2
        paint(band & (np.abs(lx2) < ty * cw / 2 - 14) & (ty < 0.9), "teal", 0.5)

    def strip(y0, y1):
        band = (gy >= y0) & (gy < y1)
        paint(band, "gold", 0.8)
        paint(band & ((gy < y0 + 3) | (gy >= y1 - 3)), "blk", 0.0)
        cy = (y0 + y1) / 2
        dot = np.hypot((gx % 32) - 16, gy - cy) < 5
        paint(band & dot, "dred", 0.2)

    def spirals(y0, y1):
        band = (gy >= y0) & (gy < y1)
        paint(band, "red", 0.0)
        cw, cy = 256, (y0 + y1) / 2
        lx = gx % cw
        stem = np.abs(gy - (cy + 26 * np.sin(gx * 2 * np.pi / cw))) < 4
        paint(band & stem, "gold", 1.0)
        for c1x, sgn in ((cw * 0.27, 1), (cw * 0.73, -1)):
            dx, dy = (lx - c1x) * sgn, gy - cy
            r = np.hypot(dx, dy)
            f = r / 21.0 - np.arctan2(dy, dx) / (2 * np.pi)
            d = np.abs(f - np.round(f)) * 21.0
            ok = band & (r < 96) & (r > 5)
            paint(ok & (d < 7.5), "blk", 0.1)
            paint(ok & (d < 4.5), "gold", 1.0)
        for lxc in (0.0, cw / 2):
            ddx = np.abs((gx - lxc + cw / 2) % cw - cw / 2)
            leaf = (ddx / 22 + np.abs(gy - cy - 70) / 34 < 1) | (ddx / 22 + np.abs(gy - cy + 70) / 34 < 1)
            paint(band & leaf, "teal", 0.6)

    def diamonds(y0, y1):
        band = (gy >= y0) & (gy < y1)
        paint(band, "red", 0.0)
        cw, chh = 128, (y1 - y0) / 2
        lx = gx % cw - cw / 2
        ly = (gy - y0) % chh - chh / 2
        dd = np.abs(lx) / (cw / 2) + np.abs(ly) / (chh / 2)
        paint(band & (dd < 0.97), "gold", 1.0)
        paint(band & (dd < 0.86), "blk", 0.0)
        r = np.hypot(lx, ly)
        th = np.arctan2(ly, lx)
        paint(band & (r < 34 * (0.45 + 0.55 * np.abs(np.cos(2 * th)))), "teal", 0.6)
        paint(band & (r < 9), "cream", 1.0)

    tri_band(0, 128, True)
    strip(128, 160)
    spirals(160, 520)
    strip(520, 552)
    diamonds(552, 860)
    strip(860, 896)
    tri_band(896, n, False)
    # relief: tinggi diburamkan, lalu disinari dari kiri atas
    hb = hgt.copy()
    for ax in (0, 1):
        hb = (np.roll(hb, 1, ax) + hb + np.roll(hb, -1, ax)) / 3
    shade = 1 + 1.4 * (np.roll(np.roll(hb, 1, 1), -1, 0) - np.roll(np.roll(hb, -1, 1), 1, 0))
    img *= np.clip(shade, 0.55, 1.35)[..., None]
    img *= (0.88 + 0.16 * vn(n, 96, rng, 12))[..., None]
    return to_image("T_Carving", img)
