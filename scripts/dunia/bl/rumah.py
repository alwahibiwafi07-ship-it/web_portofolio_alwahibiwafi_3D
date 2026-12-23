# rumah makan bagonjong untuk dunia Awak Punyo
# lapis 0 = gambar rancangan (garis), 1 = pondasi batu, 2 = rangka kayu, 3 = dinding ukir & atap ijuk, 4 = lampu, papan nama, etalase
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from kit import Kit, basis, rot, unit

KELUAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.out', 'bangunan', 'rumah')
k = Kit(8)
r = k.r
Y0 = 1.9  # halaman
YF = 2.8  # lantai
e = 0.004
A, B = (e, e, 0.5 - e, 0.5 - e), (0.5 + e, e, 1 - e, 0.5 - e)
MERAH, HITAM, KUNING = (0.30, 0.055, 0.03), (0.055, 0.035, 0.028), (0.62, 0.36, 0.08)
KAYU = (0.62, 0.44, 0.33)


def pita(baris, p0, p1, L=2.0):
    # potongan baris ukiran: C (0.5-0.75) atau D (0.75-1), panjang sesuai meter
    v = (0.5, 0.75) if baris == 'C' else (0.75, 1.0)
    return (p0 / L, v[0] + 0.003, p1 / L, v[1] - 0.003)


# ============ LAPIS 1: PONDASI ============
XB, ZB0, ZB1 = 11.4, -5.6, 5.4
for tingkat in range(3):
    h = 0.3
    y = Y0 + h * (tingkat + 0.5)
    ge = 0.5 * (tingkat % 2)
    for sisi in range(4):
        pj = 2 * XB if sisi < 2 else ZB1 - ZB0
        n = round(pj / 1.05)
        for i in range(n + (tingkat % 2)):
            a0, a1 = max(0, (i - ge) / n), min(1, (i + 1 - ge) / n)
            if a1 - a0 < 0.01:
                continue
            m, w = (a0 + a1) / 2 * pj, (a1 - a0) * pj - 0.02
            if sisi < 2:
                c, s = [-XB + m, y, ZB1 if sisi == 0 else ZB0], [w, h - 0.02, 0.5]
            else:
                c, s = [XB if sisi == 2 else -XB, y, ZB0 + m], [0.5, h - 0.02, w]
            c = np.array(c) + np.array([r.uniform(-0.018, 0.018), 0, r.uniform(-0.018, 0.018)])
            t = 0.62 + r.random() * 0.4
            k.piece(1, 0.05 + 0.2 * tingkat + 0.18 * (abs(m / pj - 0.5) if sisi == 0 else 0.5 + 0.1 * r.random())).box('batu', c, s, rot(0, r.uniform(-0.01, 0.01), 0), 0.035, 0.55, (t, t * 0.96, t * 0.9))
# lantai papan
nx = 38
for i in range(nx):
    x = -XB + (i + 0.5) * 2 * XB / nx
    k.piece(1, 0.68 + 0.2 * abs(x) / XB).box('kayu', [x, YF - 0.03, (ZB0 + ZB1) / 2], [2 * XB / nx - 0.012, 0.06, ZB1 - ZB0 + 0.3], None, 0.006, 'kayu', (0.95, 0.75, 0.58))
# serambi depan (alas tangga) dan anak tangga
for i in range(3):
    for j in range(4):
        t = 0.65 + r.random() * 0.3
        k.piece(1, 0.3 + 0.1 * i + 0.02 * j).box('batu', [-2.25 + 1.5 * j, Y0 + 0.15 + 0.3 * i, 6.35], [1.48, 0.29, 1.5], None, 0.03, 0.5, (t, t * 0.96, t * 0.9))
for j in range(5):
    k.piece(1, 0.75 + 0.02 * j).box('batu', [-2.4 + 1.2 * j, YF - 0.02, 6.35], [1.19, 0.08, 1.7], None, 0.015, 0.5, (0.8, 0.77, 0.72))
NT = 5
for i in range(NT):
    y1 = YF - (i + 1) * (YF - Y0) / (NT + 0.001) + 0.0
    for j in range(3):
        t = 0.72 + r.random() * 0.2
        k.piece(1, 0.86 + 0.02 * (NT - i) + 0.01 * j).box('batu', [-1.4 + 1.4 * j, (Y0 - 0.1 + y1 + 0.18) / 2, 7.35 + 0.36 * i], [1.39, y1 + 0.18 - Y0 + 0.1, 0.38], None, 0.02, 0.5, (t, t * 0.97, t * 0.92))
for sg in (-1, 1):
    k.piece(1, 0.97).box('batu', [sg * 2.3, Y0 + 0.42, 8.05], [0.42, 1.05, 1.9], None, 0.04, 0.5, (0.72, 0.7, 0.66))
    k.piece(1, 0.98).box('batu', [sg * 2.3, Y0 + 1.02, 8.75], [0.56, 0.16, 0.56], None, 0.03, 0.5, (0.8, 0.77, 0.72))

# ============ LAPIS 2: RANGKA ============
XT = [-10.7, -7.7, -4.7, -1.75, 1.75, 4.7, 7.7, 10.7]
ZT = [-4.9, -0.6, 3.0, 5.0]
YW = 6.05  # atas dinding
condong = lambda x, y: x * (1 + 0.012 * (y - YF))
for iz, z in enumerate(ZT):
    for ix, x in enumerate(XT):
        ya = YW + (0.0 if iz in (0, 3) else 0.9)
        p = [np.array([condong(x, y), y, z]) for y in np.linspace(YF - 0.02, ya, 5)]
        u = 0.02 + 0.3 * (abs(x) / 11) + 0.02 * iz
        pc = k.piece(2, u)
        pc.pipa('kayu', p, 0.145 if iz != 3 else 0.12, 8, warna=(0.75, 0.52, 0.4), uvkayu=True)
        pc.box('batu', [x, YF + 0.06, z], [0.46, 0.16, 0.46], None, 0.03, 0.5, (0.72, 0.7, 0.66))
        if iz == 3:  # kepala tiang & cincin
            pc.box('kayu', [condong(x, YW - 0.12), YW - 0.12, z], [0.34, 0.12, 0.34], None, 0.02, 'kayu', KUNING)
            pc.box('kayu', [condong(x, YF + 0.9), YF + 0.95, z], [0.3, 0.07, 0.3], None, 0.015, 'kayu', KUNING)
# tiang serambi
for sg in (-1, 1):
    pc = k.piece(2, 0.36)
    pc.pipa('kayu', [[sg * 2.35, y, 7.0] for y in np.linspace(YF, 5.75, 4)], 0.13, 8, warna=(0.75, 0.52, 0.4), uvkayu=True)
    pc.box('batu', [sg * 2.35, YF + 0.07, 7.0], [0.46, 0.18, 0.46], None, 0.03, 0.5, (0.72, 0.7, 0.66))
    pc.box('kayu', [sg * 2.35, 5.62, 7.0], [0.34, 0.12, 0.34], None, 0.02, 'kayu', KUNING)
# balok datar
for iz, z in enumerate(ZT):
    y = YW + (0.0 if iz in (0, 3) else 0.9)
    for i in range(len(XT) - 1):
        k.piece(2, 0.4 + 0.02 * i + 0.01 * iz).balok('kayu', [condong(XT[i], y) - 0.1, y, z], [condong(XT[i + 1], y) + 0.1, y, z], 0.17, 0.24, warna=KAYU)
for ix, x in enumerate(XT):
    X = condong(x, YW)
    k.piece(2, 0.5 + 0.01 * ix).balok('kayu', [X, YW, ZT[0] - 0.5], [X, YW, ZT[3] + 0.5], 0.15, 0.22, warna=KAYU)
for sg in (-1, 1):
    k.piece(2, 0.56).balok('kayu', [sg * 2.35, 5.75, 4.6], [sg * 2.35, 5.75, 8.0], 0.14, 0.2, warna=KAYU)
k.piece(2, 0.57).balok('kayu', [-2.7, 5.75, 7.0], [2.7, 5.75, 7.0], 0.14, 0.2, warna=KAYU)


# ============ BENTUK ATAP PELANA BAGONJONG ============
class Atap:
    def __init__(s, Lr, Le, W, ym, yt, em, ee, c=(0, 0, 0), putar=0.0, p=2.5):
        s.Lr, s.Le, s.W, s.ym, s.yt, s.em, s.ee, s.p = Lr, Le, W, ym, yt, em, ee, p
        s.c, s.R = np.array(c, float), rot(0, putar, 0)

    def lokal(s, t, q, sisi):
        at = abs(t)
        xr, yr = s.Lr / 2 * t, s.ym + (s.yt - s.ym) * at ** s.p
        xe, ye = s.Le / 2 * t, s.em + (s.ee - s.em) * at ** 2.4
        a = max(0.0, 1 - q)
        kk = at ** 6
        x = xe + (xr - xe) * a ** (1 + 1.7 * kk)
        y = ye + (yr - ye) * a ** (1.13 + 0.8 * kk)
        return np.array([x, y, sisi * s.W * q])

    def titik(s, t, q, sisi, naik=0.0):
        p = s.lokal(t, q, sisi)
        if naik:
            d = 0.01
            a = s.lokal(t, min(1, q + d), sisi) - s.lokal(t, max(0, q - d), sisi)
            b = s.lokal(min(1, t + d), q, sisi) - s.lokal(max(-1, t - d), q, sisi)
            n = unit(np.cross(a, b)) * sisi
            if n[1] < 0:
                n = -n
            p = p + n * naik
        return s.R @ p + s.c


def ijuk(at, M, T, u0, u1, t0=-1.0, t1=1.0, q0=0.0):
    # kulit atap: jalur ijuk bertumpuk dari bawah ke atas, tiap jalur dibagi beberapa keping
    for sisi in (-1, 1):
        for m in range(M):
            qa, qb = q0 + (1 - q0) * m / M, q0 + (1 - q0) * (m + 1) / M
            for i in range(T):
                ta, tb = t0 + (t1 - t0) * i / T, t0 + (t1 - t0) * (i + 1) / T
                ta, tb = max(-1, ta - 0.006), min(1, tb + 0.006)
                n = 5
                goyah = r.uniform(-0.02, 0.02)
                atas, bawah, bibir = [], [], []
                U1, U2 = [], []
                for j in range(n + 1):
                    t = ta + (tb - ta) * j / n
                    atas.append(at.titik(t, max(0, qa - 0.035), sisi, 0.075))
                    tb_ = 0.2 + goyah + r.uniform(-0.012, 0.012)
                    q_ = min(1, qb + (0.012 if m == M - 1 else 0.0) + r.uniform(-0.004, 0.004))
                    bawah.append(at.titik(t, q_, sisi, tb_))
                    bibir.append(at.titik(t, q_, sisi, -0.03 if m < M - 1 else -0.16))
                    pj = at.Lr / 2 * t / 1.7
                    U1.append((pj, m * 0.31))
                    U2.append((pj, m * 0.31 + (np.linalg.norm(bawah[-1] - atas[-1])) / 1.7))
                tengah = [(a + b) / 2 + np.array([0, 0.012, 0]) for a, b in zip(atas, bawah)]
                Um = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in zip(U1, U2)]
                w = 0.75 + 0.35 * r.random()
                urut = u0 + (u1 - u0) * ((M - 1 - m) / M * 0.85 + 0.15 * abs(ta + tb) / 2)
                pc = k.piece(3, urut)
                pc.kisi('ijuk', [atas, tengah, bawah], [U1, Um, U2], True, sisi < 0, (w, w * 0.98, w * 0.95))
                pc.kisi('ijuk', [bawah, bibir], [U2, [(a[0], a[1] + 0.14) for a in U2]], False, sisi < 0, (w * 0.8, w * 0.76, w * 0.7))
        # sisi bawah atap (terlihat dari bawah tritisan)
        for i in range(T):
            ta, tb = max(-1, t0 + (t1 - t0) * i / T - 0.012), min(1, t0 + (t1 - t0) * (i + 1) / T + 0.012)
            G = [[at.titik(ta + (tb - ta) * j / 3, q0 + (1 - q0) * m / 5, sisi, -0.12) for j in range(4)] for m in range(6)]
            UV = [[(m * 0.6, (i * 3 + j) * 0.18) for j in range(4)] for m in range(6)]
            k.piece(3, u0 + 0.02 * i / T).kisi('kayu', G, UV, True, sisi > 0, (0.7, 0.5, 0.38))


def tepi(at, u, t=1.0, lap=3):
    # pinggiran tebal di ujung atap: gulungan ijuk dari sudut tritisan naik ke puncak lalu menjadi gonjong
    for sisi in (-1, 1):
        g = [at.titik(t, q, sisi, 0.02) for q in np.linspace(1.0, 0.03, 16)]
        k.piece(lap, u).pipa('ijuk', g, np.linspace(0.17, 0.19, 16), 8, (0.5, 0.6), warna=(0.72, 0.7, 0.66))


def gonjong(at, u, t=1.0, pj=2.5, jr=0.24):
    p = at.titik(t, 0, 1, 0.05)
    a = unit(at.titik(t, 0, 1) - at.titik(t * 0.985, 0, 1))
    pts, d = [p - a * 0.5], a.copy()
    atas = np.array([0, 1.0, 0])
    for i in range(14):
        pts.append(pts[-1] + d * (pj + 0.5) / 14)
        d = unit(d + atas * 0.055)
    n = 10
    pc = k.piece(3, u)
    pc.pipa('ijuk', pts[:n], np.linspace(jr, jr * 0.42, n), 10, (1, 0.6), warna=(0.8, 0.78, 0.74))
    # selubung logam & bola di ujung
    pc = k.piece(3, min(0.995, u + 0.02))
    pc.pipa('logam', pts[n - 2:], np.linspace(jr * 0.5, 0.03, 15 - n + 2), 10)
    for i, f in ((2, 1.5), (5, 1.35), (8, 1.3)):
        rr = jr * (1 - 0.06 * i) * 1.04
        q = pts[i]
        dd = unit(pts[i + 1] - pts[i - 1])
        pc.pipa('logam', [q - dd * 0.05, q + dd * 0.05], rr + 0.012, 12)
    R = basis(d) @ rot(math.pi / 2, 0, 0)
    q = pts[-1]
    for rad, h in ((0.085, 0.0), (0.062, 0.16), (0.042, 0.28)):
        pc.putar('logam', q + d * h, [(rad * math.sin(math.pi * i / 8), -rad * math.cos(math.pi * i / 8)) for i in range(9)], 12, R=R)
    pc.pipa('logam', [q, q + d * 0.75], [0.02, 0.002], 8)


def bubung(at, u, t0=-1.0, t1=1.0, n=14):
    # punggung atap dengan jepitan logam
    T = np.linspace(t0, t1, n + 1)
    for i in range(n):
        g = [at.titik(t, 0, 1, 0) + np.array([0, 0.1, 0]) for t in np.linspace(T[i], T[i + 1], 5)]
        pc = k.piece(3, u + 0.03 * abs(T[i]))
        pc.pipa('ijuk', g, 0.19, 9, (0.6, 0.6), warna=(0.7, 0.68, 0.64))
        m, d = g[2], unit(g[3] - g[1])
        pc.pipa('logam', [m - d * 0.055, m + d * 0.055], 0.215, 12)


def rangka_atap(at, u, n, t0=-1.0, t1=1.0, gording=4):
    # kasau & gording: tulang atap yang tampak saat rangka berdiri
    for sisi in (-1, 1):
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            g = [at.titik(t * 0.985, q, sisi, -0.24) for q in np.linspace(0.0, 0.985, 5)]
            pc = k.piece(2, u + 0.2 * abs(t) + 0.02 * r.random())
            pc.pipa('kayu', g, 0.045, 5, warna=KAYU, uvkayu=True)
            if i % 2 == 0:
                k.line([at.titik(t, q, sisi) for q in np.linspace(0, 1, 6)], 0.72 + 0.16 * abs(t))
        for m in range(1, gording + 1):
            q = m / (gording + 0.2)
            seg = 5
            for i in range(seg):
                T = np.linspace(t0, t1, seg + 1)
                g = [at.titik(t * 0.985, q, sisi, -0.33) for t in np.linspace(T[i], T[i + 1], 5)]
                k.piece(2, u - 0.05 + 0.02 * m).pipa('kayu', g, 0.06, 5, warna=KAYU, uvkayu=True)
        k.line([at.titik(t, 1, sisi) for t in np.linspace(t0, t1, 25)], 0.6, 0.7)
        for t in (t0, t1):
            if abs(t) == 1:
                k.line([at.titik(t, q, sisi) for q in np.linspace(1, 0, 12)], 0.7, 0.8)
    seg = 8
    T = np.linspace(t0, t1, seg + 1)
    for i in range(seg):
        g = [at.titik(t, 0, 1, -0.2) for t in np.linspace(T[i], T[i + 1], 5)]
        k.piece(2, u - 0.08 + 0.02 * abs(T[i])).pipa('kayu', g, 0.1, 6, warna=KAYU, uvkayu=True)
    k.line([at.titik(t, 0, 1) for t in np.linspace(t0, t1, 41)], 0.78, 0.92)


def singkok(at, u, t=0.9, q0=0.06, baris=7, L=1.8):
    # dinding segitiga di ujung atap: pita-pita ukiran mendatar
    Q = np.linspace(1.0, q0, baris + 1)
    s = 1 if t > 0 else -1
    for i in range(baris):
        G, UV = [], []
        v = (0.5, 0.75) if i % 2 else (0.75, 1.0)
        for q, vv in ((Q[i], v[1] - 0.004), (Q[i + 1], v[0] + 0.004)):
            a, b = at.titik(t, q, -1, -0.28), at.titik(t, q, 1, -0.28)
            G.append([a + (b - a) * j / 6 for j in range(7)])
            w = at.W * q
            UV.append([((-w + 2 * w * j / 6) / L + 4, vv) for j in range(7)])
        k.piece(3, u + 0.02 * i).kisi('ukir', G, UV, False, s < 0)
        a, b = at.titik(t, Q[i], -1, -0.26), at.titik(t, Q[i], 1, -0.26)
        k.piece(3, u + 0.02 * i).balok('kayu', a, b, 0.07, 0.07, warna=KUNING if i % 2 else HITAM)


ZC = 0.0
bawah = Atap(26.4, 23.0, 6.9, 8.9, 14.2, 5.75, 6.35, (0, 0, ZC))
atas = Atap(14.6, 9.8, 4.3, 11.0, 16.4, 8.55, 9.15, (0, 0, ZC))
depan = Atap(13.6, 9.6, 3.3, 7.5, 11.0, 5.75, 6.0, (0, 0, 3.4), -math.pi / 2)  # setengah saja, menghadap depan

rangka_atap(bawah, 0.62, 26)
rangka_atap(atas, 0.72, 14)
rangka_atap(depan, 0.7, 7, 0.0, 1.0, 3)
for sg in (-1, 1):  # tiang penyangga atap atas
    for x in (-4.0, 0, 4.0):
        k.piece(2, 0.6).balok('kayu', [x, YW, sg * 3.4], [x, 9.0, sg * 3.4], 0.16, 0.16, (1, 0, 0), warna=KAYU)

# ============ LAPIS 3: DINDING ============
def bingkai(pc, c, w, h, R, tb=0.09, warna=HITAM, dalam=0.1):
    c = np.asarray(c, float)
    for sx in (-1, 1):
        pc.box('kayu', c + R @ np.array([sx * (w / 2 - tb / 2), 0, 0]), (tb, h, dalam), R, 0.01, 'kayu', warna)
    for sy in (-1, 1):
        pc.box('kayu', c + R @ np.array([0, sy * (h / 2 - tb / 2), 0]), (w - 2 * tb, tb, dalam), R, 0.01, 'kayu', warna)


def jendela(c, w, h, R, u, buka=1.9):
    # bingkai merah, kisi-kisi, kaca menyala, dua daun jendela ukir terbuka
    c = np.asarray(c, float)
    pc = k.piece(3, u)
    bingkai(pc, c, w, h, R, 0.085, (0.5, 0.12, 0.05), 0.16)
    for i in range(1, 6):
        pc.box('kayu', c + R @ np.array([-w / 2 + w * i / 6, 0, 0.0]), (0.028, h - 0.16, 0.04), R, 0.006, 'kayu', HITAM)
    pc.box('kayu', c + R @ np.array([0, h * 0.2, 0.01]), (w - 0.16, 0.05, 0.05), R, 0.008, 'kayu', (0.5, 0.12, 0.05))
    pc.papan('kaca', c + R @ np.array([0, 0, -0.09]), w - 0.12, h - 0.12, (r.random() * 0.7, 0, r.random() * 0.7 + 0.3, 1), R)
    for sg in (-1, 1):
        S = R @ rot(0, sg * buka, 0)
        lw = w / 2 - 0.03
        pv = c + R @ np.array([sg * (w / 2 - 0.02), 0, 0.1])
        cc = pv + S @ np.array([-sg * lw / 2, 0, 0])
        pd = k.piece(3, min(0.98, u + 0.05))
        pd.box('kayu', cc, (lw, h - 0.06, 0.045), S, 0.01, 'kayu', MERAH)
        for tt, RR in ((0.024, S), (0.024, S @ rot(0, math.pi, 0))):
            ub = B if r.random() < 0.5 else A
            um = (ub[0] + 0.125, ub[1], ub[0] + 0.375, ub[3])
            pd.papan('ukir', cc, lw - 0.09, h - 0.2, um, RR, tt)


def petak_dinding(x0, x1, z, R, u, dua=True, c0=None):
    # satu bidang di antara dua tiang: panel ukir bawah, jendela, hiasan atas
    w = x1 - x0
    m = np.array([(x0 + x1) / 2, 0, z]) if c0 is None else np.asarray(c0, float)
    P = lambda x, y, zz=0.0: m + R @ np.array([x, 0, zz]) + np.array([0, y, 0])
    # papan dasar
    pc = k.piece(3, u)
    pc.box('kayu', P(0, YF + 0.47, -0.05), (w, 0.94, 0.07), R, 0.01, 'kayu', MERAH)
    n = max(1, round(w / 0.86))
    s = w / n
    for i in range(n):
        q = k.piece(3, u + 0.015 * i + 0.02)
        x = -w / 2 + s * (i + 0.5)
        bingkai(q, P(x, YF + 0.49, 0.0), s - 0.02, 0.86, R, 0.055)
        q.papan('ukir', P(x, YF + 0.49, -0.01), s - 0.12, 0.76, A if (i + n) % 2 else B, R)
    pc = k.piece(3, u + 0.06)
    pc.box('kayu', P(0, YF + 1.0, 0.02), (w, 0.1, 0.2), R, 0.015, 'kayu', KUNING)
    # jendela
    jw, jh, jy = min(1.12, w / 2 - 0.22), 1.42, YF + 1.05 + 0.75
    pos = (-w / 4 - 0.02, w / 4 + 0.02) if dua else (0,)
    for i, x in enumerate(pos):
        jendela(P(x, jy), jw, jh, R, u + 0.1 + 0.03 * i, 1.75 + r.random() * 0.25)
    # pengisi kiri, tengah, kanan jendela
    tepi_ = [-w / 2] + sum([[x - jw / 2, x + jw / 2] for x in pos], []) + [w / 2]
    for i in range(0, len(tepi_), 2):
        a, b = tepi_[i], tepi_[i + 1]
        if b - a < 0.03:
            continue
        q = k.piece(3, u + 0.08)
        q.box('kayu', P((a + b) / 2, jy, -0.05), (b - a, jh, 0.07), R, 0.008, 'kayu', MERAH)
        if b - a > 0.12:
            q.papan('ukir', P((a + b) / 2, jy, -0.01), b - a - 0.04, jh - 0.06, pita('C', 0, 1.36, 2.72) if False else (0.125, 0.004, 0.125 + 0.25 * min(1, (b - a) / 0.6), 0.496), R)
    # hiasan atas
    y1 = jy + jh / 2
    q = k.piece(3, u + 0.16)
    q.box('kayu', P(0, y1 + 0.05, 0.02), (w, 0.1, 0.18), R, 0.015, 'kayu', KUNING)
    tinggi = 7.0 - y1 - 0.1
    q.box('kayu', P(0, y1 + 0.1 + tinggi / 2, -0.05), (w, tinggi, 0.07), R, 0.01, 'kayu', MERAH)
    ge = r.random()
    q.papan('ukir', P(0, y1 + 0.1 + 0.2, -0.008), w, 0.38, pita('C', ge, ge + w, 1.55), R)
    q.box('kayu', P(0, y1 + 0.52, 0.0), (w, 0.045, 0.1), R, 0.01, 'kayu', KUNING)
    q.papan('ukir', P(0, y1 + 0.1 + 0.65, -0.008), w, 0.4, pita('D', ge, ge + w, 1.6), R)


Zw = ZT[2]
I = np.eye(3)
for i in range(7):
    if i == 3:
        continue
    x0, x1 = condong(XT[i], YF + 1.5) + 0.13, condong(XT[i + 1], YF + 1.5) - 0.13
    petak_dinding(x0, x1, Zw, I, 0.04 + 0.05 * abs(i - 3))
# pintu masuk di tengah
x0, x1 = -1.62, 1.62
pc = k.piece(3, 0.1)
bingkai(pc, [0, YF + 1.3, Zw], 2.5, 2.6, I, 0.12, (0.5, 0.12, 0.05), 0.2)
pc.papan('kaca', [0, YF + 1.3, Zw - 0.1], 2.4, 2.5, (0, 0, 1, 1), I)
for sg in (-1, 1):
    q = k.piece(3, 0.14)
    q.box('kayu', [sg * 1.43, YF + 1.3, Zw - 0.05], (0.38, 2.6, 0.07), I, 0.01, 'kayu', MERAH)
    q.papan('ukir', [sg * 1.43, YF + 1.3, Zw - 0.01], 0.32, 2.5, (0.13, 0.004, 0.13 + 0.12, 0.496), I, ny=2)
    S = rot(0, sg * 1.95, 0)
    pv = np.array([sg * 1.2, YF + 1.28, Zw + 0.12])
    cc = pv + S @ np.array([-sg * 0.56, 0, 0])
    q = k.piece(3, 0.2)
    q.box('kayu', cc, (1.12, 2.42, 0.06), S, 0.012, 'kayu', MERAH)
    for RR in (S, S @ rot(0, math.pi, 0)):
        q.papan('ukir', cc + np.array([0, 0.62, 0]), 0.94, 1.0, A, RR, 0.032)
        q.papan('ukir', cc + np.array([0, -0.55, 0]), 0.94, 1.0, B, RR, 0.032)
q = k.piece(3, 0.18)
q.box('kayu', [0, YF + 3.3, Zw - 0.05], (3.24, 1.4, 0.07), I, 0.01, 'kayu', MERAH)
q.papan('ukir', [0, YF + 2.95, Zw - 0.008], 3.2, 0.6, pita('C', 0.2, 3.4, 2.4), I)
q.papan('ukir', [0, YF + 3.55, Zw - 0.008], 3.2, 0.5, pita('D', 0.0, 3.2, 2.0), I)
# dinding samping
for sg in (-1, 1):
    R = rot(0, sg * math.pi / 2, 0)
    X = sg * condong(10.7, YF + 1.5)
    for j in range(2):
        a, b = ZT[j] + 0.13, ZT[j + 1] - 0.13
        petak_dinding(0, b - a, 0, R, 0.2 + 0.04 * j, True, (X, 0, (a + b) / 2))
# dinding belakang: papan biasa
for i in range(44):
    x = -10.6 + 21.2 * (i + 0.5) / 44
    w = 0.7 + r.random() * 0.3
    k.piece(3, 0.12 + 0.3 * i / 44).box('kayu', [x, (YF + 7.0) / 2, ZT[0]], (0.47, 7.0 - YF, 0.05), I, 0.008, 'kayu', (w * 0.6, w * 0.4, w * 0.3))
# pagar serambi
for i in range(7):
    if i == 3:
        continue
    x0, x1 = XT[i] + 0.12, XT[i + 1] - 0.12
    pc = k.piece(3, 0.32 + 0.02 * abs(i - 3))
    for y, h in ((YF + 0.92, 0.09), (YF + 0.16, 0.07)):
        pc.balok('kayu', [x0, y, 5.0], [x1, y, 5.0], 0.09, h, warna=(0.42, 0.1, 0.05))
    n = 15
    for j in range(n):
        x = x0 + (x1 - x0) * (j + 0.5) / n
        pc.putar('kayu', [x, YF + 0.2, 5.0], [(0.018, 0), (0.034, 0.1), (0.018, 0.2), (0.03, 0.36), (0.018, 0.52), (0.018, 0.68)], 6, KUNING if j % 2 else (0.5, 0.12, 0.05))
# lisplang ukir di bawah tritisan depan & belakang
for sisi in (1, -1):
    for i in range(12):
        ta, tb = -1 + 2 * i / 12, -1 + 2 * (i + 1) / 12
        G, UV = [], []
        for dy, v in ((-0.42, 0.996), (0.0, 0.754)):
            G.append([bawah.titik(t, 0.985, sisi, -0.17) + np.array([0, dy, 0]) for t in np.linspace(ta, tb, 5)])
            UV.append([(bawah.Le / 2 * t / 1.75 + 8, v) for t in np.linspace(ta, tb, 5)])
        k.piece(3, 0.42 + 0.05 * abs(ta)).kisi('ukir', G, UV, False, sisi > 0)
# dinding di antara dua atap
for sg in (-1, 1):
    R = rot(0, 0 if sg > 0 else math.pi, 0)
    for i in range(4):
        w = 2.3
        x = (-1.5 + i) * w
        q = k.piece(3, 0.5 + 0.01 * i)
        q.box('kayu', [x, 8.1, sg * 3.45], (w, 1.9, 0.07), R, 0.01, 'kayu', MERAH)
        q.papan('ukir', [x, 8.35, sg * 3.45], w, 0.55, pita('C', i * w, (i + 1) * w, 2.3), R, 0.04)
        q.papan('ukir', [x, 7.78, sg * 3.45], w, 0.55, pita('D', i * w, (i + 1) * w, 2.3), R, 0.04)
        q.box('kayu', [x, 8.06, sg * 3.45], (w, 0.06, 0.12), R, 0.01, 'kayu', KUNING)
# atap
ijuk(bawah, 13, 14, 0.36, 0.86)
ijuk(atas, 9, 9, 0.6, 0.92)
ijuk(depan, 7, 4, 0.55, 0.88, 0.0, 1.0)
bubung(bawah, 0.88, n=16)
bubung(atas, 0.93, n=10)
bubung(depan, 0.88, 0.1, 1.0, 5)
for at, u, tt in ((bawah, 0.9, (-1, 1)), (atas, 0.94, (-1, 1)), (depan, 0.9, (1,))):
    for t in tt:
        tepi(at, u, t)
for t in (-1, 1):
    singkok(bawah, 0.5, 0.9 * t)
    singkok(atas, 0.6, 0.86 * t, baris=6, L=1.5)
    gonjong(bawah, 0.92, t, 2.9, 0.25)
    gonjong(atas, 0.95, t, 3.1, 0.25)
singkok(depan, 0.55, 0.9, baris=6, L=1.6)
gonjong(depan, 0.93, 1.0, 2.2, 0.21)

# ============ LAPIS 4: DEPLOY ============
def lentera(c, u, s=1.0, tali=0.5):
    c = np.asarray(c, float)
    pc = k.piece(4, u)
    pc.pipa('kayu', [c + [0, 0.2 * s, 0], c + [0, 0.2 * s + tali, 0]], 0.008, 4, warna=HITAM)
    pc.putar('lampu', c, [(0.001, -0.17 * s), (0.085 * s, -0.16 * s), (0.105 * s, 0), (0.085 * s, 0.15 * s), (0.001, 0.16 * s)], 8)
    for i in range(4):
        w = math.pi / 4 + i * math.pi / 2
        pc.box('kayu', c + np.array([math.cos(w) * 0.125 * s, 0, math.sin(w) * 0.125 * s]), (0.018, 0.38 * s, 0.018), None, 0.003, 'kayu', HITAM)
    for y, w in ((0.2, 0.27), (-0.2, 0.25)):
        pc.box('kayu', c + np.array([0, y * s, 0]), (w * s, 0.035 * s, w * s), None, 0.008, 'kayu', HITAM)
    pc.putar('kayu', c + np.array([0, 0.215 * s, 0]), [(0.15 * s, 0), (0.05 * s, 0.09 * s), (0.001, 0.1 * s)], 4, HITAM)


titik_lampu = []
for i in range(7):
    if i == 3:
        continue
    x = (XT[i] + XT[i + 1]) / 2
    c = [x, 5.05, 5.0]
    lentera(c, 0.25 + 0.06 * abs(i - 3), 1.15, 0.75)
    titik_lampu.append(c)
for sg in (-1, 1):
    lentera([sg * 1.75, 4.95, 7.0], 0.18, 1.3, 0.55)
    lentera([sg * 2.3, Y0 + 1.36, 8.75], 0.12, 1.25, 0.02)
    lentera([sg * 12.2, 5.4, 5.6], 0.5, 1.1, 0.6)
# papan nama
pc = k.piece(4, 0.05)
pc.box('kayu', [0, 5.28, 7.18], (3.5, 0.82, 0.08), None, 0.02, 'kayu', HITAM)
pc.papan('nama', [0, 5.28, 7.18], 3.36, 0.7, (0, 0, 1, 1), None, 0.045)
bingkai(pc, [0, 5.28, 7.2], 3.52, 0.84, I, 0.05, KUNING, 0.1)
# etalase kaca berisi piring bertumpuk, ciri khas rumah makan padang
for ex in (3.25, -3.25):
    pc = k.piece(4, 0.55)
    pc.box('kayu', [ex, YF + 0.42, 4.0], (2.3, 0.84, 0.72), None, 0.015, 'kayu', (0.42, 0.1, 0.05))
    pc.papan('ukir', [ex, YF + 0.42, 4.37], 2.1, 0.62, pita('C', 0, 2.1, 2.5), None)
    for sx in (-1, 1):
        for sz in (-1, 1):
            pc.box('kayu', [ex + sx * 1.12, YF + 1.4, 4.0 + sz * 0.33], (0.045, 1.12, 0.045), None, 0.006, 'kayu', HITAM)
    for y in (0.86, 1.4, 1.96):
        pc.box('cat', [ex, YF + y, 4.0], (2.26, 0.03, 0.68), None, 0.004, 1.0, (0.62, 0.6, 0.55))
    pc.box('lampu', [ex, YF + 1.93, 4.12], (2.0, 0.025, 0.05), None, 0.003, 1.0)
    LAUK = [(0.42, 0.1, 0.02), (0.55, 0.25, 0.03), (0.16, 0.25, 0.04), (0.3, 0.06, 0.03), (0.6, 0.4, 0.1), (0.25, 0.1, 0.04)]
    for lv, y in enumerate((0.875, 1.415)):
        for i in range(6):
            x = ex - 0.92 + i * 0.37
            tum = r.choice((2, 3, 3)) if lv == 0 else r.choice((1, 2, 2))
            q = k.piece(4, 0.6 + 0.05 * lv + 0.03 * i)
            for j in range(tum):
                yy = YF + y + j * 0.1
                rr = 0.155 - 0.012 * j
                q.putar('cat', [x, yy, 4.05], [(0.05, 0.005), (rr * 0.75, 0.03), (rr, 0.085), (rr - 0.012, 0.085), (rr * 0.7, 0.04)], 12, (0.85, 0.83, 0.78))
                q.putar('cat', [x, yy, 4.05], [(rr * 0.92, 0.062), (rr * 0.5, 0.088), (0.001, 0.094)], 9, LAUK[(i * 2 + j + lv) % 6])
# meja & bangku di serambi
for mx in (-9.2, -6.2, 6.2, 9.2):
    pc = k.piece(4, 0.7)
    pc.box('kayu', [mx, YF + 0.74, 4.05], (1.3, 0.05, 0.72), None, 0.012, 'kayu', (0.95, 0.62, 0.4))
    for sx in (-1, 1):
        for sz in (-1, 1):
            pc.box('kayu', [mx + sx * 0.56, YF + 0.36, 4.05 + sz * 0.28], (0.06, 0.72, 0.06), None, 0.008, 'kayu', (0.8, 0.5, 0.33))
    for sx in (-1, 1):
        q = k.piece(4, 0.74)
        q.box('kayu', [mx + sx * 0.95, YF + 0.44, 4.05], (0.36, 0.04, 0.4), None, 0.01, 'kayu', (0.95, 0.62, 0.4))
        for a in (-1, 1):
            for b in (-1, 1):
                q.box('kayu', [mx + sx * 0.95 + a * 0.14, YF + 0.21, 4.05 + b * 0.15], (0.04, 0.42, 0.04), None, 0.005, 'kayu', (0.8, 0.5, 0.33))

# ============ LAPIS 0: GAMBAR RANCANGAN ============
for i in range(-14, 15):
    k.line([[i * 1.0, Y0 + 0.04, -8], [i * 1.0, Y0 + 0.04, 10]], 0.02 + 0.12 * abs(i) / 14)
for j in range(-8, 11):
    k.line([[-14, Y0 + 0.04, j], [14, Y0 + 0.04, j]], 0.04 + 0.12 * abs(j) / 10)
k.kotak_garis([0, Y0 + 0.45, (ZB0 + ZB1) / 2], [2 * XB, 0.9, ZB1 - ZB0], 0.2)
for iz, z in enumerate(ZT):
    for x in XT:
        for dx, dz in ((-0.13, -0.13), (0.13, 0.13), (-0.13, 0.13), (0.13, -0.13)):
            k.line([[x + dx, YF, z + dz], [condong(x, YW) + dx, YW, z + dz]], 0.3 + 0.08 * abs(x) / 11)
    k.line([[condong(-10.7, YW), YW, z], [condong(10.7, YW), YW, z]], 0.42)
for x in XT:
    k.line([[condong(x, YW), YW, ZT[0]], [condong(x, YW), YW, ZT[3]]], 0.45)
for i in range(7):
    a, b = XT[i], XT[i + 1]
    k.line([[a, YF + 1, Zw], [b, YF + 1, Zw]], 0.5)
    if i != 3:
        for f in (0.27, 0.73):
            m = a + (b - a) * f
            k.line([[m - 0.55, YF + 1.1, Zw], [m + 0.55, YF + 1.1, Zw], [m + 0.55, YF + 2.5, Zw], [m - 0.55, YF + 2.5, Zw]], 0.52, 0.56, True)
k.line([[-1.2, YF, Zw], [-1.2, YF + 2.6, Zw], [1.2, YF + 2.6, Zw], [1.2, YF, Zw]], 0.52, 0.56)
for i in range(NT):
    y = YF - i * (YF - Y0) / NT
    k.line([[-2.1, y, 7.2 + 0.36 * i], [2.1, y, 7.2 + 0.36 * i]], 0.25)
for at, tt in ((bawah, (-1, 1)), (atas, (-1, 1)), (depan, (1,))):
    for t in tt:
        p = at.titik(t, 0, 1)
        a = unit(at.titik(t, 0, 1) - at.titik(t * 0.985, 0, 1))
        k.line([p, p + a * 1.6 + np.array([0, 0.25, 0]), p + a * 2.7 + np.array([0, 0.9, 0])], 0.92, 0.98)
# garis ukuran
k.line([[-13.2, Y0 + 0.05, 9.4], [13.2, Y0 + 0.05, 9.4]], 0.9)
for x in (-13.2, 13.2):
    k.line([[x, Y0 + 0.05, 9.0], [x, Y0 + 0.05, 9.8]], 0.92)
k.line([[-14.6, Y0, 0], [-14.6, 17.6, 0]], 0.92)
for y in (Y0, 17.6):
    k.line([[-15.0, y, 0], [-14.2, y, 0]], 0.95)

k.simpan(KELUAR, ao='tanpa-ao' not in sys.argv, lantai=Y0)
print('LAMPU', titik_lampu)
