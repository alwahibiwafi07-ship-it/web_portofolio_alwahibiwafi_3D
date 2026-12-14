# menara stack awak punyo bagian bawah: ui (blueprint), database, backend
import math, random
from mathutils import Vector
from worldlib import MB, piece, rotm, align, round_path, PI
from awak_parts import P, seg, rect, fill, polyline, circle, dot

LV1, LV2, TOP = 4.9, 9.05, 12.4   # lantai backend, platform atas, puncak rangka
BUS = 8.2                          # tinggi pipa cincin data


def clamps(mb, M, pts, r, every=1.3):
    # klem logam di sepanjang pipa
    pts = [Vector(p) for p in pts]
    acc, nxt = 0.0, every * 0.5
    for a, b in zip(pts, pts[1:]):
        ln = (b - a).length
        while ln > 1e-6 and acc + ln >= nxt:
            t = (nxt - acc) / ln
            mb.cyl(a.lerp(b, t), r + 0.035, r + 0.035, 0.12, M["metal"], P["black"], seg=10, rot=align(b - a), sm=False)
            nxt += every
        acc += ln


def pipe(mb, M, pts, r=0.11, rad=0.5, every=1.3):
    path = round_path(pts, rad, 4)
    mb.tube(path, r, M["data"], seg=10, uvlen=10.0)
    clamps(mb, M, path, r, every)


# ---------- lapisan 1: blueprint desain ui ----------
def build_ui(M):
    bl, bp = M["bp_line"], M["bp_plate"]
    Z = 0.064

    def plate(cx, cy, w, d):
        mb = MB(vcol=False)
        mb.box((cx, cy, 0.03), (w, d, 0.06), bp, bev=0.02)
        rect(mb, bl, cx - w / 2 + 0.12, cy - d / 2 + 0.12, cx + w / 2 - 0.12, cy + d / 2 - 0.12, Z, 0.035)
        x0, y0, x1, y1 = cx - w / 2 + 0.38, cy - d / 2 + 0.38, cx + w / 2 - 0.38, cy + d / 2 - 0.38
        L = lambda u, v: (x0 + u * (x1 - x0), y0 + v * (y1 - y0))
        R_ = lambda u0, v0, u1, v1, lw=0.04: rect(mb, bl, *L(u0, v0), *L(u1, v1), Z, lw)
        H = lambda u0, u1, v, lw=0.04: seg(mb, bl, L(u0, v), L(u1, v), Z, lw)
        return mb, L, R_, H

    # layar kasir: menu bergrid + keranjang + total + tombol bayar
    mb, L, R_, H = plate(-6.9, -10.6, 7.6, 4.6)
    R_(0, 0, 1, 1, 0.06)
    R_(0, 0.88, 1, 1)
    dot(mb, bl, *L(0.03, 0.94), 0.09, Z)
    R_(0.25, 0.91, 0.6, 0.97)
    circle(mb, bl, *L(0.965, 0.94), 0.1, Z, 0.03, 16)
    for k in range(5):
        R_(0.02 + k * 0.12, 0.78, 0.12 + k * 0.12, 0.84, 0.03)
    cw, ch = 0.1933, 0.2167
    for i in range(3):
        for j in range(3):
            u0, v0 = 0.02 + i * (cw + 0.02), 0.04 + j * (ch + 0.025)
            R_(u0, v0, u0 + cw, v0 + ch, 0.035)
            R_(u0 + 0.012, v0 + ch * 0.45, u0 + cw - 0.012, v0 + ch - 0.02, 0.025)
            seg(mb, bl, L(u0 + 0.012, v0 + ch * 0.45), L(u0 + cw - 0.012, v0 + ch - 0.02), Z, 0.02)
            H(u0 + 0.015, u0 + cw * 0.75, v0 + ch * 0.33, 0.05)
            H(u0 + 0.015, u0 + cw * 0.45, v0 + ch * 0.17, 0.05)
            circle(mb, bl, *L(u0 + cw - 0.03, v0 + ch * 0.17), 0.07, Z, 0.025, 12)
    R_(0.67, 0.04, 0.98, 0.84, 0.04)
    H(0.69, 0.85, 0.79, 0.07)
    for k in range(5):
        v = 0.71 - k * 0.075
        H(0.69, 0.81, v, 0.045)
        R_(0.835, v - 0.022, 0.885, v + 0.022, 0.025)
        H(0.905, 0.965, v, 0.045)
    H(0.69, 0.96, 0.31, 0.03)
    H(0.69, 0.78, 0.25, 0.06)
    H(0.86, 0.965, 0.25, 0.09)
    R_(0.69, 0.06, 0.96, 0.17, 0.05)
    R_(0.70, 0.075, 0.95, 0.155, 0.025)
    H(0.78, 0.87, 0.115, 0.06)
    piece("ui", mb, (-6.9, -10.6, 0))

    # dashboard pemilik: kartu angka + grafik garis + grafik batang + menu terlaris
    mb, L, R_, H = plate(6.9, -10.6, 7.6, 4.6)
    R_(0, 0, 1, 1, 0.06)
    R_(0, 0, 0.14, 1, 0.04)
    for k in range(6):
        R_(0.035, 0.86 - k * 0.12, 0.105, 0.92 - k * 0.12, 0.025)
    H(0.17, 0.48, 0.94, 0.08)
    R_(0.8, 0.91, 0.98, 0.97, 0.03)
    rnd = random.Random(5)
    for k in range(4):
        u0 = 0.17 + k * 0.205
        R_(u0, 0.7, u0 + 0.19, 0.88, 0.035)
        H(u0 + 0.015, u0 + 0.09, 0.85, 0.035)
        H(u0 + 0.015, u0 + 0.14, 0.79, 0.1)
        sp = [L(u0 + 0.015 + 0.032 * t, 0.725 + 0.03 * rnd.random()) for t in range(6)]
        polyline(mb, bl, sp, Z, 0.025)
    R_(0.17, 0.06, 0.62, 0.64, 0.04)
    H(0.2, 0.6, 0.1, 0.03)
    seg(mb, bl, L(0.2, 0.1), L(0.2, 0.6), Z, 0.03)
    for v in (0.23, 0.36, 0.49):
        for t in range(10):
            H(0.21 + t * 0.04, 0.23 + t * 0.04, v, 0.015)
    pts = [L(0.21 + t * 0.035, 0.14 + 0.03 * t + 0.07 * math.sin(t * 1.3) + 0.04 * rnd.random()) for t in range(12)]
    polyline(mb, bl, pts, Z, 0.04)
    for p in pts:
        dot(mb, bl, p[0], p[1], 0.06, Z, 8)
    R_(0.65, 0.34, 0.98, 0.64, 0.04)
    for t in range(7):
        h = 0.06 + 0.2 * rnd.random()
        R_(0.67 + t * 0.044, 0.37, 0.695 + t * 0.044, 0.37 + h, 0.025)
    R_(0.65, 0.06, 0.98, 0.31, 0.04)
    for k in range(4):
        v = 0.26 - k * 0.055
        H(0.67, 0.78, v, 0.04)
        H(0.8, 0.8 + 0.15 * (1 - k * 0.2), v, 0.06)
    piece("ui", mb, (6.9, -10.6, 0))

    # bingkai denah tapak: 4 sudut siku ganda, garis ukur, bidik sudut, mata angin
    E, z = 14.5, 0.012
    for k, (sx, sy) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
        mb = MB(vcol=False)
        cx, cy = sx * E, sy * E
        for off, lw in ((0.0, 0.06), (0.35, 0.03)):
            ex, ey = cx - sx * off, cy - sy * off
            seg(mb, bl, (ex, ey), (ex - sx * 9.0, ey), z, lw)
            seg(mb, bl, (ex, ey), (ex, ey - sy * 9.0), z, lw)
        for t in range(1, 10):
            seg(mb, bl, (cx - sx * t, cy), (cx - sx * t, cy + sy * 0.3), z, 0.025)
            seg(mb, bl, (cx, cy - sy * t), (cx + sx * 0.3, cy - sy * t), z, 0.025)
        circle(mb, bl, cx, cy, 0.6, z, 0.03, 24)
        seg(mb, bl, (cx - 0.9, cy), (cx + 0.9, cy), z, 0.02)
        seg(mb, bl, (cx, cy - 0.9), (cx, cy + 0.9), z, 0.02)
        if k == 1:
            mx, my = cx - 3.2, cy + 3.0
            circle(mb, bl, mx, my, 1.1, z, 0.035, 32)
            star = []
            for a in range(9):
                r = 1.0 if a % 2 == 0 else 0.3
                ang = PI / 2 + a * PI / 4
                star.append((mx + r * math.cos(ang), my + r * math.sin(ang)))
            polyline(mb, bl, star, z, 0.03)
            dot(mb, bl, mx, my + 1.35, 0.12, z, 3)
        piece("ui", mb, (cx, cy, 0))


# ---------- lapisan 2: database (alas batu, 7 rak server, inti, dek) ----------
def rack(M, th, rng):
    me, led = M["metal"], M["led"]
    w, d, h, z0 = 1.9, 1.25, 3.5, 0.8
    R3 = rotm(rz=th)
    c = Vector((math.sin(th), -math.cos(th), 0)) * 3.55
    L = lambda x, y, z: c + R3 @ Vector((x, y, z))
    mb = MB()
    B = lambda lc, s, m, col, bev=0.0: mb.box(L(*lc), s, m, col, rot=R3, uv=0.8, bev=bev)
    B((0, 0, z0 + 0.06), (w - 0.1, d - 0.1, 0.12), me, P["black"])
    B((0, 0, z0 + 0.12 + (h - 0.22) / 2), (w, d, h - 0.22), me, P["rack"], 0.03)
    B((0, 0, z0 + h - 0.05), (w + 0.06, d + 0.06, 0.1), me, P["black"], 0.02)
    fy = -d / 2
    B((0, fy - 0.01, z0 + 0.25 + (h - 0.6) / 2), (w - 0.24, 0.02, h - 0.6), me, "#121519")
    uw = w - 0.34
    for k in range(9):
        zc = z0 + 0.44 + k * 0.305
        B((0, fy - 0.045, zc), (uw, 0.07, 0.24), me, P["unit"], 0.012)
        ln = rng.uniform(0.22, 0.6) * uw
        B((uw / 2 - 0.1 - ln / 2, fy - 0.085, zc + 0.05), (ln, 0.015, 0.03), led, "#ffffff")
        for dx in (-uw / 2 + 0.1, -uw / 2 + 0.18):
            B((dx, fy - 0.085, zc + 0.05), (0.035, 0.015, 0.035), led, "#ffffff")
        for s in range(4):
            B((-uw / 2 + 0.22 + s * 0.2, fy - 0.083, zc - 0.05), (0.16, 0.012, 0.06), me, "#15181d")
    B((0, fy - 0.02, z0 + h - 0.27), (w - 0.3, 0.03, 0.2), led, "#ffffff")
    for sx in (-1, 1):
        for k in range(3):
            B((sx * (w / 2 + 0.005), 0, z0 + h - 0.6 - k * 0.14), (0.012, d * 0.7, 0.06), me, "#121519")
    piece("database", mb, (c.x, c.y, z0))


def build_db(M):
    st, me, led = M["stone"], M["metal"], M["led"]
    # alas batu bertingkat + batu sudut + strip led di lantai
    mb = MB()
    mb.box((0, 0, 0.1), (12.4, 12.4, 0.2), st, P["stone_d"], uv=2.0, bev=0.05)
    mb.box((0, 0, 0.45), (11.6, 11.6, 0.5), st, P["stone"], uv=3.0, bev=0.04)
    mb.box((0, 0, 0.75), (11.9, 11.9, 0.1), st, P["stone_l"], uv=3.0, bev=0.03)
    for sx in (-1, 1):
        for sy in (-1, 1):
            mb.box((sx * 5.65, sy * 5.65, 0.5), (0.9, 0.9, 1.0), st, P["stone_d"], uv=1.5, bev=0.05)
            mb.box((sx * 5.65, sy * 5.65, 1.04), (1.02, 1.02, 0.08), st, P["stone_l"], uv=1.5, bev=0.02)
    for k in range(4):
        R4 = rotm(rz=k * PI / 2)
        mb.box(R4 @ Vector((0, -5.3, 0.81)), (9.8, 0.07, 0.03), led, "#ffffff", rot=R4)
    piece("database", mb, (0, 0, 0))

    # tangga depan + pipi tangga + lentera batu
    mb = MB()
    for i, (top, ext) in enumerate(((0.2, 7.6), (0.4, 7.15), (0.6, 6.7))):
        mb.box((0, -(5.7 + ext) / 2, top / 2), (5.2, ext - 5.7, top), st, P["stone_l"] if i % 2 else P["stone"], uv=2.0, bev=0.03)
    for sx in (-1, 1):
        mb.box((sx * 2.85, -6.7, 0.35), (0.5, 2.0, 0.7), st, P["stone_d"], uv=1.5, bev=0.04)
        mb.box((sx * 2.85, -7.45, 0.75), (0.5, 0.5, 1.5), st, P["stone_d"], uv=1.5, bev=0.04)
        mb.box((sx * 2.85, -7.45, 1.55), (0.36, 0.36, 0.22), M["lamp"], "#ffffff")
        mb.cyl((sx * 2.85, -7.45, 1.66), 0.38, 0.05, 0.3, me, P["black"], seg=4, base=True, rot=rotm(rz=PI / 4), sm=False)
    piece("database", mb, (0, -6.7, 0))

    # 4 tiang batu di sudut (penopang dek)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        mb = MB()
        x, y = sx * 4.75, sy * 4.75
        mb.box((x, y, 0.93), (1.15, 1.15, 0.26), st, P["stone_l"], uv=1.5, bev=0.04)
        mb.box((x, y, 2.7), (0.9, 0.9, 3.3), st, P["stone_d"], uv=1.5, bev=0.05)
        mb.box((x, y, 4.36), (1.05, 1.05, 0.08), me, P["gold"], bev=0.015)
        piece("database", mb, (x, y, 0.8))

    # inti database: tumpukan 3 cakram + cincin led
    mb = MB()
    mb.cyl((0, 0, 0.8), 1.55, 1.45, 0.25, me, P["black"], seg=32, base=True)
    for z in (1.12, 2.07, 3.02):
        mb.cyl((0, 0, z), 1.15, 1.15, 0.8, me, "#2e4652", seg=32, base=True)
        mb.cyl((0, 0, z + 0.8), 1.19, 1.19, 0.07, led, "#ffffff", seg=32, base=True)
        for k in range(8):
            a = k * PI / 4 + PI / 8
            mb.box((1.16 * math.cos(a), 1.16 * math.sin(a), z + 0.4), (0.05, 0.05, 0.6), me, P["gold"], rot=rotm(rz=a))
    mb.sphere((0, 0, 3.89), 1.15, me, "#2e4652", seg=32, rings=10, scale=(1, 1, 0.22))
    mb.cyl((0, 0, 3.9), 0.22, 0.22, 0.55, me, P["gold"], seg=12, base=True)
    piece("database", mb, (0, 0, 0.8))

    # 7 rak server (User, Category, Menu, Transaction, TransactionItem, StockLog, AiReport)
    rng = random.Random(9)
    for k in range(1, 8):
        rack(M, k * PI / 4, rng)

    # dek lantai backend: pita ukiran + strip led + lis emas
    mb = MB()
    mb.box((0, 0, 4.65), (10.8, 10.8, 0.5), me, "#30353d", uv=2.0, bev=0.04)
    for k in range(4):
        R4 = rotm(rz=k * PI / 2)
        mb.box(R4 @ Vector((0, -5.43, 4.65)), (10.86, 0.05, 0.42), M["carving"], "#ffffff", rot=R4, uv=(3.36, 3.36, 0, 4.44))
        mb.box(R4 @ Vector((0, -5.36, 4.385)), (10.6, 0.06, 0.04), led, "#ffffff", rot=R4)
        mb.box(R4 @ Vector((0, -5.45, 4.9)), (10.95, 0.08, 0.05), me, P["gold"], rot=R4)
    piece("database", mb, (0, 0, 4.4))


# ---------- lapisan 3: backend (rangka baja, modul layanan, pipa data) ----------
def column(M, x, y):
    mb = MB()
    mb.ibeam((x, y, LV1 + 0.08), (x, y, TOP), 0.5, 0.42, M["metal"], P["red"], up=(1, 0, 0))
    mb.box((x, y, LV1 + 0.04), (0.8, 0.8, 0.08), M["metal"], P["black"], bev=0.015)
    for bx in (-0.3, 0.3):
        for by in (-0.3, 0.3):
            mb.cyl((x + bx, y + by, LV1 + 0.08), 0.035, 0.035, 0.07, M["metal"], P["gold"], seg=6, base=True)
    piece("backend", mb, (x, y, LV1))


def beam(M, a, b, z):
    mb = MB()
    mb.ibeam((a[0], a[1], z), (b[0], b[1], z), 0.45, 0.3, M["metal"], P["red"])
    for p in (a, b):
        mb.box((p[0], p[1], z), (0.56, 0.56, 0.5), M["metal"], P["black"], bev=0.02)
    piece("backend", mb, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z))


def braces(M, face):
    mb = MB()
    me = M["metal"]
    for za, zb in ((LV1 + 0.3, 8.35), (8.95, TOP - 0.45)):
        if face in "LR":
            x = -4.75 if face == "L" else 4.75
            mb.bar((x - 0.05, -4.4, za), (x - 0.05, 4.4, zb), 0.22, 0.07, me, P["red"], up=(1, 0, 0))
            mb.bar((x + 0.05, 4.4, za), (x + 0.05, -4.4, zb), 0.22, 0.07, me, P["red"], up=(1, 0, 0))
            mb.cyl((x, 0, (za + zb) / 2), 0.3, 0.3, 0.16, me, P["gold"], seg=8, rot=align((1, 0, 0)), sm=False)
        else:
            for xa, xb in ((-4.45, -2.05), (2.05, 4.45)):
                mb.bar((xa, 4.7, za), (xb, 4.7, zb), 0.18, 0.07, me, P["red"], up=(0, 1, 0))
                mb.bar((xb, 4.8, za), (xa, 4.8, zb), 0.18, 0.07, me, P["red"], up=(0, 1, 0))
                mb.cyl(((xa + xb) / 2, 4.75, (za + zb) / 2), 0.22, 0.22, 0.16, me, P["gold"], seg=8, rot=align((0, 1, 0)), sm=False)
    piv = {"L": (-4.75, 0, 8.65), "R": (4.75, 0, 8.65), "B": (0, 4.75, 8.65)}[face]
    piece("backend", mb, piv)


def qr(mb, M, cx, y, cz, size=1.2, n=21, seed=3):
    # pola kotak hitam-putih bergaya qr (generik), menghadap -y
    rnd = random.Random(seed)
    cell = size / n

    def dark(i, j):
        for fi, fj in ((0, 0), (n - 7, 0), (0, n - 7)):
            if fi <= i < fi + 7 and fj <= j < fj + 7:
                d = max(abs(i - fi - 3), abs(j - fj - 3))
                return d == 3 or d <= 1
            if fi - 1 <= i <= fi + 7 and fj - 1 <= j <= fj + 7:
                return False
        if i == 6 or j == 6:
            return (i + j) % 2 == 0
        return rnd.random() < 0.5

    for j in range(n):
        i = 0
        row = [dark(k, j) for k in range(n)]
        while i < n:
            if row[i]:
                k = i
                while k < n and row[k]:
                    k += 1
                x0, x1 = cx - size / 2 + i * cell, cx - size / 2 + k * cell
                z1, z0 = cz + size / 2 - j * cell, cz + size / 2 - (j + 1) * cell
                mb.quad([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], M["paint"], "#121317")
                i = k
            else:
                i += 1


def build_backend(M):
    me, data = M["metal"], M["data"]
    # kabel data dari 7 rak ke inti + pipa tegak ke hub api
    mb = MB()
    for k in range(1, 8):
        th = k * PI / 4
        d = Vector((math.sin(th), -math.cos(th), 0))
        a, b = d * 2.85 + Vector((0, 0, 0.87)), d * 1.62 + Vector((0, 0, 0.87))
        mb.tube(round_path([a, b, d * 1.5 + Vector((0, 0, 1.0))], 0.1, 3), 0.055, data, seg=6, uvlen=10.0)
    pipe(mb, M, [(0, 1.05, 3.45), (0, 2.55, 3.45), (0, 2.55, LV2)], 0.13, 0.6)
    piece("backend", mb, (0, 1.8, 0.85))

    # inti ai: bola bercahaya dalam dua cincin gimbal + halo data
    mb = MB()
    cx, cy, oz = 0.0, -0.8, 6.9
    mb.cyl((cx, cy, LV1), 1.05, 0.85, 0.3, me, P["black"], seg=24, base=True)
    mb.cyl((cx, cy, LV1 + 0.3), 0.32, 0.26, 0.25, me, P["gold"], seg=16, base=True)
    mb.sphere((cx, cy, oz), 0.92, M["core"], "#ffffff", seg=28, rings=16)
    mb.torus((cx, cy, oz), 1.45, 0.06, me, P["gold"], su=44, sv=8, rot=rotm(rx=PI / 2))
    mb.torus((cx, cy, oz), 1.45, 0.06, me, P["gold"], su=44, sv=8, rot=rotm(rz=PI / 2, rx=PI / 2))
    mb.torus((cx, cy, oz), 1.78, 0.035, data, "#ffffff", su=56, sv=6)
    for k in range(3):
        a = k * 2 * PI / 3 + 0.4
        mb.sphere((cx + 1.78 * math.cos(a), cy + 1.78 * math.sin(a), oz), 0.1, M["core"], "#ffffff", seg=10, rings=6)
    mb.box((cx, cy, oz + 1.52), (0.3, 0.3, 0.16), me, P["black"], bev=0.02)
    piece("backend", mb, (cx, cy, LV1))

    # modul auth: kotak server + gembok besar (jwt/bcrypt)
    mb = MB()
    ax, ay = -3.4, -1.2
    mb.box((ax, ay, LV1 + 0.65), (1.5, 1.3, 1.3), me, "#2a2f37", bev=0.03)
    mb.box((ax, ay, LV1 + 1.34), (1.56, 1.36, 0.08), me, P["black"], bev=0.015)
    for k in range(3):
        mb.box((ax + 0.45, ay - 0.655, LV1 + 0.3 + k * 0.12), (0.4, 0.02, 0.04), me, "#121519")
    fy = ay - 0.65
    mb.box((ax - 0.15, fy - 0.15, LV1 + 0.72), (0.86, 0.28, 0.72), me, P["gold"], bev=0.04)
    sh = [(ax - 0.15 + 0.27 * math.cos(t * PI / 10), fy - 0.15, LV1 + 1.08 + 0.3 * math.sin(t * PI / 10)) for t in range(11)]
    mb.tube([(sh[0][0], sh[0][1], LV1 + 0.98)] + sh + [(sh[-1][0], sh[-1][1], LV1 + 0.98)], 0.07, me, "#b8bec6", seg=8)
    mb.cyl((ax - 0.15, fy - 0.3, LV1 + 0.8), 0.07, 0.07, 0.03, me, "#121519", seg=12, rot=align((0, 1, 0)))
    mb.box((ax - 0.15, fy - 0.3, LV1 + 0.66), (0.05, 0.03, 0.16), me, "#121519")
    for k in range(4):
        R4 = rotm(rz=k * PI / 2)
        L4 = 1.5 if k % 2 == 0 else 1.3
        o = Vector((0, -(0.65 if k % 2 == 0 else 0.75), LV1 + 1.29))
        mb.box(Vector((ax, ay, 0)) + R4 @ o, (L4, 0.03, 0.03), data, "#ffffff", rot=R4)
    piece("backend", mb, (ax, ay, LV1))

    # gerbang pembayaran bermotif qr (qris), bingkai menyala
    mb = MB()
    gx, gy = 3.4, -1.2
    for sx in (-1, 1):
        mb.box((gx + sx * 0.85, gy, LV1 + 1.375), (0.25, 0.45, 2.75), me, P["black"], bev=0.02)
        mb.box((gx + sx * 0.85, gy, LV1 + 0.075), (0.42, 0.7, 0.15), me, P["gold"], bev=0.02)
    mb.box((gx, gy, 7.8), (2.0, 0.5, 0.3), me, P["black"], bev=0.03)
    mb.box((gx, gy, 7.63), (2.02, 0.52, 0.05), me, P["gold"])
    mb.box((gx, gy, 6.25), (1.36, 0.05, 1.36), M["paint"], P["white"])
    qr(mb, M, gx, gy - 0.029, 6.25)
    for k, (sx, sz, w, h) in enumerate(((0, 0.73, 1.5, 0.05), (0, -0.73, 1.5, 0.05), (-0.73, 0, 0.05, 1.5), (0.73, 0, 0.05, 1.5))):
        mb.box((gx + sx, gy - 0.03, 6.25 + sz), (w, 0.03, h), data, "#ffffff")
    for sx in (-0.5, 0.5):
        mb.cyl((gx + sx, gy, 7.3), 0.02, 0.02, 0.6, me, "#b8bec6", seg=6, base=True)
    piece("backend", mb, (gx, gy, LV1))

    for x, y in ((-4.75, -4.75), (-1.75, -4.75), (1.75, -4.75), (4.75, -4.75),
                 (-4.75, 4.75), (-1.75, 4.75), (1.75, 4.75), (4.75, 4.75)):
        column(M, x, y)
    for a, b in (((-4.75, -4.75), (4.75, -4.75)), ((-4.75, 4.75), (4.75, 4.75)),
                 ((-4.75, -4.75), (-4.75, 4.75)), ((4.75, -4.75), (4.75, 4.75))):
        beam(M, a, b, 8.65)

    # pipa cincin data + sambungan ke pipa tegak
    mb = MB()
    h = 3.9
    pipe(mb, M, [(0, -h, BUS), (h, -h, BUS), (h, h, BUS), (-h, h, BUS), (-h, -h, BUS), (0.02, -h, BUS)], 0.12, 0.9, 1.6)
    pipe(mb, M, [(0, 2.55, BUS), (0, h, BUS)], 0.1, 0.2)
    piece("backend", mb, (0, 0, BUS))

    # cabang pipa ke auth, pembayaran, ai
    mb = MB()
    pipe(mb, M, [(-h, ay, BUS), (ax, ay, BUS), (ax, ay, LV1 + 1.38)], 0.09, 0.35, 0.9)
    pipe(mb, M, [(h, gy, BUS), (gx, gy, BUS), (gx, gy, 7.95)], 0.09, 0.2, 0.9)
    pipe(mb, M, [(0, -h, BUS), (0, -2.4, BUS), (0, -1.25, 8.75), (0, -0.8, 8.75), (0, -0.8, oz + 1.6)], 0.09, 0.35, 0.9)
    piece("backend", mb, (0, -1.5, BUS))

    for f in "LRB":
        braces(M, f)

    # platform kisi + pagar depan
    mb = MB()
    mb.box((0, 1.7, 8.9625), (9.6, 6.1, 0.175), me, "#454b54", uv=1.0, bev=0.02)
    for k in range(10):
        x = -4.4 + k * 0.977
        mb.cyl((x, -1.3, LV2), 0.035, 0.035, 1.0, me, P["gold"], seg=6, base=True)
    for z in (LV2 + 0.5, LV2 + 1.0):
        mb.tube([(-4.45, -1.3, z), (4.45, -1.3, z)], 0.04, me, P["gold"], seg=8)
    piece("backend", mb, (0, 1.7, 8.875))

    # hub api (express) di platform
    mb = MB()
    hx, hy = 0.0, 2.55
    mb.cyl((hx, hy, LV2), 0.95, 0.95, 1.25, me, "#2b3038", seg=8, base=True, sm=False)
    mb.cyl((hx, hy, LV2 + 1.25), 1.02, 0.7, 0.18, me, P["black"], seg=8, base=True, sm=False)
    mb.cyl((hx, hy, LV2 + 0.5), 0.98, 0.98, 0.1, data, "#ffffff", seg=8, base=True, sm=False)
    for k in range(4):
        d = rotm(rz=k * PI / 2) @ Vector((1, 0, 0))
        mb.cyl(Vector((hx, hy, LV2 + 0.55)) + d * 0.98, 0.18, 0.18, 0.2, me, P["gold"], seg=10, rot=align(d))
    piece("backend", mb, (hx, hy, LV2))

    # modul antena bot notifikasi
    mb = MB()
    bx, by = 3.25, 2.55
    mb.box((bx, by, LV2 + 0.5), (1.1, 0.95, 1.0), me, "#2f3640", bev=0.02)
    mb.cyl((bx, by, LV2 + 1.0), 0.07, 0.05, 1.95, me, "#b8bec6", seg=8, base=True)
    for k, r in enumerate((0.5, 0.38, 0.26)):
        mb.torus((bx, by, LV2 + 2.15 + k * 0.25), r, 0.025, data, "#ffffff", su=24, sv=6)
    mb.sphere((bx, by, LV2 + 2.98), 0.07, M["lamp"], "#ffffff", seg=8, rings=5)
    dd = Vector((0.6, -1, 0.5)).normalized()
    mb.sphere(Vector((bx, by - 0.5, LV2 + 0.75)) + dd * 0.1, 0.32, me, P["white"], seg=14, rings=6, scale=(1, 1, 0.3), rot=align(dd))
    piece("backend", mb, (bx, by, LV2))

    # modul filter validasi (corong)
    mb = MB()
    fx, fy2 = -3.25, 2.55
    mb.box((fx, fy2, LV2 + 0.3), (1.0, 0.9, 0.6), me, "#2f3640", bev=0.02)
    mb.cyl((fx, fy2, LV2 + 0.6), 0.18, 0.58, 0.7, me, P["gold"], seg=16, base=True, caps=False)
    mb.cyl((fx, fy2, LV2 + 1.3), 0.6, 0.6, 0.06, data, "#ffffff", seg=16, base=True)
    piece("backend", mb, (fx, fy2, LV2))

    # cabang atas: hub ke bot & filter, batang utama naik ke fasad
    mb = MB()
    pipe(mb, M, [(0.95, hy, LV2 + 0.55), (bx - 0.55, hy, LV2 + 0.55)], 0.08, 0.2, 0.8)
    pipe(mb, M, [(-0.95, hy, LV2 + 0.55), (fx + 0.5, hy, LV2 + 0.55)], 0.08, 0.2, 0.8)
    pipe(mb, M, [(0, hy, LV2 + 1.4), (0, hy, 11.7), (0, -3.4, 11.7), (0, -3.4, TOP + 0.02)], 0.12, 0.6)
    piece("backend", mb, (0, 0, 11.0))

    for a, b in (((-4.75, -4.75), (4.75, -4.75)), ((-4.75, 4.75), (4.75, 4.75)),
                 ((-4.75, -4.75), (-4.75, 4.75)), ((4.75, -4.75), (4.75, 4.75))):
        beam(M, a, b, TOP - 0.225)
