# Jam Gadang, Bukittinggi, untuk dunia Routinely
# lapis 0 = rancangan, 1 = pelataran & tangga, 2 = inti susunan batu, 3 = plester, jendela, muka jam, atap gonjong, 4 = lampu
import math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import atap as modul_atap
import numpy as np
from atap import Atap, bubung, gonjong, ijuk, tepi
from kit import Kit, basis, rot, unit

KELUAR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '.out', 'bangunan', 'jam')
k = Kit(21)
r = k.r
modul_atap.pakai(k)
I = np.eye(3)
PUTIH, KREM, ABU = (0.95, 0.93, 0.88), (0.86, 0.8, 0.68), (0.5, 0.5, 0.5)
HITAM = (0.06, 0.05, 0.05)
SISI = [rot(0, i * math.pi / 2, 0) for i in range(4)]  # 0 depan (+z), 1 kanan (+x), 2 belakang, 3 kiri

# ============ LAPIS 1: PELATARAN ============
PW, PH = 13.0, 3.2
hw = PW / 2
AR, AS = 1.25, 1.55  # jari-jari & tinggi pangkal lengkung pintu


def lengkung(x):
    return AS + math.sqrt(max(0.0, AR * AR - x * x)) if abs(x) < AR else 0.0


# dinding pelataran: balok batu berplester, sisi depan berlubang lengkung
for s, R in enumerate(SISI):
    T, N = 4, 10
    for j in range(T):
        for i in range(N):
            x0, x1 = -hw + PW * i / N, -hw + PW * (i + 1) / N
            y0, y1 = PH * j / T, PH * (j + 1) / T
            if s == 0 and x1 > -1.31 and x0 < 1.31:
                continue
            c = R @ np.array([(x0 + x1) / 2, 0, hw - 0.3]) + np.array([0, (y0 + y1) / 2, 0])
            k.piece(1, 0.05 + 0.13 * j + 0.05 * abs(i - 4.5) / 5 + 0.02 * s).box('plester', c, (x1 - x0 - 0.012, y1 - y0 - 0.012, 0.6), R, 0.02, 0.35, PUTIH)
# bidang di atas & samping lengkung pintu
X = np.linspace(-1.3, 1.3, 27)
for i0 in range(0, 26, 2):
    xs = X[i0:i0 + 3]
    G = [[np.array([x, max(lengkung(x) if abs(x) < AR else 0.0, 0.0), hw]) for x in xs], [np.array([x, PH, hw]) for x in xs]]
    UV = [[(p[0] * 0.35 + 3, 3 - p[1] * 0.35) for p in b] for b in G]
    k.piece(1, 0.45 + 0.01 * i0).kisi('plester', G, UV, False, True, PUTIH)
# batu lengkung
NB = 13
for i in range(NB):
    w = math.pi * (i + 0.5) / NB
    c = np.array([-math.cos(w) * (AR + 0.2), AS + math.sin(w) * (AR + 0.2), hw + 0.03])
    besar = 1.25 if i == NB // 2 else 1.0
    k.piece(1, 0.5 + 0.012 * i).box('plester', c, (0.36, 0.46 * besar, 0.24 * besar), rot(0, 0, math.pi / 2 - w), 0.02, 0.5, KREM if i % 2 else (0.74, 0.66, 0.54))
for sg in (-1, 1):
    for j in range(3):
        k.piece(1, 0.46 + 0.01 * j).box('plester', [sg * (AR + 0.2), 0.26 + 0.52 * j, hw + 0.03], (0.46, 0.5, 0.24), I, 0.02, 0.5, KREM if j % 2 else (0.74, 0.66, 0.54))
# lorong gelap di balik pintu
L = 9.0
pr = [(-AR, 0.0)] + [(-AR, AS * q) for q in (0.5, 1.0)] + [(-math.cos(w) * AR, AS + math.sin(w) * AR) for w in np.linspace(0, math.pi, 13)[1:-1]] + [(AR, AS), (AR, AS * 0.5), (AR, 0.0)]
for j in range(6):
    z0, z1 = hw + 0.05 - L * j / 6, hw + 0.05 - L * (j + 1) / 6
    g = 0.85 * (1 - j / 6) ** 2 + 0.02
    G = [[np.array([x, y, z]) for x, y in pr] for z in (z0, z1)]
    U = np.cumsum([0] + [math.hypot(pr[i + 1][0] - pr[i][0], pr[i + 1][1] - pr[i][1]) for i in range(len(pr) - 1)])
    UV = [[(z * 0.4 + 8, u * 0.4) for u in U] for z in (z0, z1)]
    k.piece(1, 0.4 + 0.02 * j).kisi('batu', G, UV, True, False, (0.7 * g, 0.66 * g, 0.6 * g))
    k.piece(1, 0.38 + 0.02 * j).box('batu', [0, -0.02, (z0 + z1) / 2], (2 * AR, 0.06, z0 - z1), I, 0.0, 0.4, (0.6 * g, 0.57 * g, 0.52 * g))
# lantai atas pelataran
for i in range(5):
    for j in range(5):
        c = [-hw + PW * (i + 0.5) / 5, PH + 0.06, -hw + PW * (j + 0.5) / 5]
        k.piece(1, 0.62 + 0.03 * abs(i - 2) + 0.01 * j).box('batu', c, (PW / 5 - 0.015, 0.14, PW / 5 - 0.015), I, 0.015, 0.4, (0.72, 0.7, 0.66))
# tangga kembar di depan, naik dari luar ke tengah
NT = 14
for sg in (-1, 1):
    for i in range(NT):
        h = PH * (i + 1) / NT
        x = sg * (hw + 1.4 - (hw + 1.4 - 2.55) * (i + 0.5) / NT)
        k.piece(1, 0.68 + 0.012 * i).box('batu', [x, h / 2, hw + 1.05], ((hw + 1.4 - 2.55) / NT + 0.004, h, 1.9), I, 0.012, 0.45, (0.78, 0.76, 0.72))
    # dinding luar tangga & bordes
    n = 7
    for i in range(n):
        xa, xb = hw + 1.4 - (hw + 1.4 - 2.55) * i / n, hw + 1.4 - (hw + 1.4 - 2.55) * (i + 1) / n
        ya, yb = PH * i / n + 0.5, PH * (i + 1) / n + 0.5
        G = [[np.array([sg * xa, 0, hw + 2.12]), np.array([sg * xb, 0, hw + 2.12])], [np.array([sg * xa, ya, hw + 2.12]), np.array([sg * xb, yb, hw + 2.12])]]
        UV = [[(p[0] * 0.35 + 6, 3 - p[1] * 0.35) for p in b] for b in G]
        pc = k.piece(1, 0.8 + 0.01 * i)
        pc.kisi('plester', G, UV, False, sg < 0, PUTIH)
        pc.balok('plester', [sg * xa, ya + 0.03, hw + 2.05], [sg * xb, yb + 0.03, hw + 2.05], 0.3, 0.13, uv=0.5, warna=KREM)
    k.piece(1, 0.9).box('batu', [sg * 1.9, PH - 0.03, hw + 1.05], (1.35, 0.16, 1.95), I, 0.015, 0.45, (0.78, 0.76, 0.72))
    k.piece(1, 0.9).box('plester', [sg * 1.9, PH / 2, hw + 1.9], (1.3, PH, 0.4), I, 0.02, 0.35, PUTIH)
    k.piece(1, 0.92).box('plester', [sg * (hw + 1.55), 0.55, hw + 2.0], (0.5, 1.1, 0.5), I, 0.03, 0.5, KREM)
    # bola batu di ujung pagar tangga, profil dari bawah ke atas supaya permukaannya menghadap keluar
    BOLA = [(0.17, 0.0), (0.17, 0.045), (0.11, 0.07), (0.1, 0.1)] + [(0.27 * math.sin(a), 0.35 - 0.27 * math.cos(a)) for a in np.linspace(0.4, math.pi - 0.004, 15)]
    k.piece(1, 0.93).putar('plester', [sg * (hw + 1.55), 1.1, hw + 2.0], BOLA, 28, KREM)


# pagar balustrade di tepi pelataran
def pagar(a, b, u, n=None):
    a, b = np.asarray(a, float), np.asarray(b, float)
    pj = np.linalg.norm(b - a)
    n = n or max(2, round(pj / 0.3))
    pc = k.piece(1, u)
    pc.balok('plester', a + [0, 0.88, 0], b + [0, 0.88, 0], 0.26, 0.13, uv=0.5, warna=KREM)
    pc.balok('plester', a + [0, 0.08, 0], b + [0, 0.08, 0], 0.24, 0.14, uv=0.5, warna=KREM)
    for i in range(n):
        p = a + (b - a) * (i + 0.5) / n
        pc.putar('plester', p + [0, 0.15, 0], [(0.05, 0), (0.05, 0.05), (0.035, 0.1), (0.078, 0.26), (0.045, 0.48), (0.035, 0.56), (0.055, 0.62), (0.055, 0.67)], 7, PUTIH)


YT = PH + 0.13
for s, R in enumerate(SISI):
    for i in range(4):
        x0, x1 = -hw + 0.3 + (PW - 0.6) * i / 4, -hw + 0.3 + (PW - 0.6) * (i + 1) / 4
        if s == 0 and i in (1, 2):
            continue
        pagar(R @ np.array([x0 + 0.18, 0, hw - 0.15]) + [0, YT, 0], R @ np.array([x1 - 0.18, 0, hw - 0.15]) + [0, YT, 0], 0.9 + 0.02 * s)
    for i in range(5):
        x = -hw + 0.3 + (PW - 0.6) * i / 4
        if s == 0 and i == 2:
            continue
        k.piece(1, 0.92 + 0.01 * s).box('plester', R @ np.array([x, 0, hw - 0.15]) + [0, YT + 0.52, 0], (0.36, 1.04, 0.36), R, 0.02, 0.5, KREM)
k.piece(1, 0.94).box('batu', [0, PH - 0.05, hw + 1.05], (2.5, 0.2, 1.95), I, 0.015, 0.45, (0.78, 0.76, 0.72))
k.piece(1, 0.945).box('plester', [0, PH - 0.32, hw + 1.92], (2.5, 0.42, 0.34), I, 0.02, 0.35, KREM)
pagar([-2.5, YT, hw + 1.9], [2.5, YT, hw + 1.9], 0.96)

# ============ TINGKAT MENARA ============
# (y bawah, y atas, lebar bawah, lebar atas, jumlah jendela, tinggi jendela)
TING = [(YT, 9.4, 6.5, 6.25, 3, 3.6), (9.4, 14.6, 5.75, 5.55, 3, 3.0), (14.6, 18.8, 5.15, 5.0, 2, 2.2), (18.8, 22.6, 4.95, 4.9, 0, 0)]
YB = 22.6

# ============ LAPIS 2: INTI SUSUNAN BATU (melilit ke atas) ============
hb = 0.5
nb = int((YB - YT) / hb)
for j in range(nb):
    y = YT + hb * (j + 0.5)
    t = next((q for q in TING if q[0] <= y < q[1]), TING[-1])
    f = (y - t[0]) / (t[1] - t[0])
    w = t[2] + (t[3] - t[2]) * f - 0.36
    for s, R in enumerate(SISI):
        n = max(3, round(w / 1.15))
        ge = 0.5 if (j + s) % 2 else 0.0
        for i in range(n + (1 if ge else 0)):
            a0, a1 = max(0, (i - ge) / n), min(1, (i + 1 - ge) / n)
            if a1 - a0 < 0.02:
                continue
            x = -w / 2 + w * (a0 + a1) / 2
            c = R @ np.array([x, 0, w / 2 - 0.22]) + [0, y, 0]
            v = 0.7 + 0.35 * r.random()
            u = 0.9 * (j + (s + (a0 + a1) / 2) / 4) / nb
            k.piece(2, u).box('bata', c, ((a1 - a0) * w - 0.022, hb - 0.022, 0.42), R @ rot(0, r.uniform(-0.015, 0.015), 0), 0.03, 0.55, (v, v * 0.93, v * 0.84))
# tiang & lengkung belfry
BW = 4.0
for sx in (-1, 1):
    for sz in (-1, 1):
        k.piece(2, 0.93).box('bata', [sx * (BW / 2 - 0.3), YB + 1.65, sz * (BW / 2 - 0.3)], (0.6, 2.7, 0.6), I, 0.03, 0.55, (0.85, 0.78, 0.68))
for R in SISI:
    k.piece(2, 0.97).box('bata', R @ np.array([0, 0, BW / 2 - 0.3]) + [0, YB + 3.1, 0], (BW, 0.4, 0.5), R, 0.03, 0.55, (0.85, 0.78, 0.68))

# ============ LAPIS 3: PLESTER, JENDELA, PELIPIT ============
def pelipit(y, w, u, tebal=0.34, keluar=0.42, gigi=True):
    # pelipit keliling: tiga susun, dengan gigi kecil di bawahnya
    for s, R in enumerate(SISI):
        pc = k.piece(3, u + 0.004 * s)
        for dy, h, o in ((-0.12, 0.16, keluar * 0.45), (0.06, 0.2, keluar * 0.75), (0.22, 0.12, keluar)):
            pc.box('plester', R @ np.array([0, 0, w / 2 + o / 2 - 0.05]) + [0, y + dy, 0], (w + 2 * o, h, o + 0.1), R, 0.018, 0.4, KREM if h > 0.13 else PUTIH)
        if gigi:
            n = round(w / 0.42)
            for i in range(n):
                pc.box('plester', R @ np.array([-w / 2 + w * (i + 0.5) / n, 0, w / 2 + keluar * 0.35]) + [0, y - 0.27, 0], (0.2, 0.16, 0.22), R, 0.01, 0.5, PUTIH)


def jendela(R, x, y, z, w, h, u):
    # ceruk tinggi ramping berbingkai, daun jendela kayu berkisi
    pc = k.piece(3, u)
    P = lambda a, b, c=0.0: R @ np.array([x + a, 0, z + c]) + [0, y + b, 0]
    for sg in (-1, 1):
        pc.box('plester', P(sg * (w / 2 + 0.07), 0, -0.04), (0.14, h + 0.02, 0.26), R, 0.012, 0.5, PUTIH)
    pc.box('plester', P(0, -h / 2 - 0.08, 0.05), (w + 0.46, 0.14, 0.3), R, 0.018, 0.5, KREM)
    pc.box('plester', P(0, h / 2 + 0.08, 0.02), (w + 0.36, 0.16, 0.24), R, 0.018, 0.5, KREM)
    pc.papan('kaca', P(0, 0, -0.16), w, h, (r.random() * 0.5, 0, r.random() * 0.5 + 0.5, 1), R)
    m = max(4, round(h / 0.2))
    for i in range(m):
        pc.box('kayu', P(0, -h / 2 + h * (i + 0.5) / m, -0.1), (w - 0.04, 0.055, 0.05), R @ rot(0.5, 0, 0), 0.004, 'kayu', (0.34, 0.5, 0.42))
    for a in (-w / 2 + 0.03, 0, w / 2 - 0.03):
        pc.box('kayu', P(a, 0, -0.07), (0.05, h, 0.06), R, 0.006, 'kayu', (0.3, 0.45, 0.38))


def bidang(R, w0, w1, y0, y1, z0, z1, lubang, u, warna=PUTIH):
    # dinding plester (boleh sedikit miring) dengan lubang jendela; dipecah per lajur
    pc = None
    tepi_ = sorted({-0.5, 0.5, *[q for a, b, c, d in lubang for q in (a, b)]})
    for i in range(len(tepi_) - 1):
        a, b = tepi_[i], tepi_[i + 1]
        lb = next((q for q in lubang if abs(q[0] - a) < 1e-6 and abs(q[1] - b) < 1e-6), None)
        potong = [(y0, y1)] if not lb else [(y0, lb[2]), (lb[3], y1)]
        for j, (ya, yb) in enumerate(potong):
            nb_ = max(1, round((yb - ya) / 0.55))
            nk = max(2, round((b - a) * w0 / 0.4))
            for q in range(nb_):
                p0, p1 = ya + (yb - ya) * q / nb_, ya + (yb - ya) * (q + 1) / nb_
                G, UV = [], []
                for y in (p0, p1):
                    f = (y - y0) / (y1 - y0)
                    w, z = w0 + (w1 - w0) * f, z0 + (z1 - z0) * f
                    G.append([R @ np.array([w * (a + (b - a) * m / nk), 0, z]) + [0, y, 0] for m in range(nk + 1)])
                    UV.append([((a + (b - a) * m / nk) * w * 0.3 + 4 + y0 * 0.13, 12 - y * 0.3) for m in range(nk + 1)])
                pc = pc if q % 3 else k.piece(3, u + 0.05 * (p0 - y0) / (y1 - y0) + 0.01 * i)
                pc.kisi('plester', G, UV, False, True, warna)


for t, (y0, y1, w0, w1, nj, hj) in enumerate(TING):
    u = 0.03 + 0.15 * t
    for s, R in enumerate(SISI):
        lub = []
        if nj:
            lw = 0.66
            for i in range(nj):
                x = (i - (nj - 1) / 2) * (w0 / (nj + 0.55))
                ym = (y0 + y1) / 2 - 0.1
                lub.append(((x - lw / 2) / w0, (x + lw / 2) / w0, ym - hj / 2, ym + hj / 2))
                jendela(R, x, ym, (w0 + w1) / 4, lw, hj, u + 0.07 + 0.01 * i)
        bidang(R, w0, w1, y0, y1, w0 / 2, w1 / 2, lub, u)
        # pilaster sudut
        for sg in (-1, 1):
            pc = k.piece(3, u + 0.05)
            for i in range(3):
                f = (i + 0.5) / 3
                w = w0 + (w1 - w0) * f
                pc.box('plester', R @ np.array([sg * (w / 2 - 0.3 + 0.07), 0, w / 2 + 0.03]) + [0, y0 + (y1 - y0) * f, 0], (0.6, (y1 - y0) / 3 + 0.004, 0.14), R, 0.012, 0.35, PUTIH)
    if t < 3:
        pelipit(y1 - 0.05, w1, u + 0.12)
# alas menara
pelipit(YT + 0.3, 6.6, 0.05, keluar=0.25, gigi=False)

# muka jam di keempat sisi
YJ, RJ = 20.72, 1.32
for s, R in enumerate(SISI):
    u = 0.6 + 0.02 * s
    z = 2.5
    P = lambda a, b, c=0.0: R @ np.array([a, 0, z + c]) + [0, YJ + b, 0]
    pc = k.piece(3, u)
    S = R @ rot(math.pi / 2, 0, 0)
    pc.putar('kayu', P(0, 0, 0.0), [(RJ + 0.27, 0.0), (RJ + 0.27, 0.12), (RJ + 0.2, 0.19), (RJ + 0.05, 0.2), (RJ - 0.02, 0.12), (RJ - 0.02, 0.0)], 40, HITAM, S)
    n = 40
    G = [[P(0, 0, 0.05)] * (n + 1), [P(math.sin(2 * math.pi * i / n) * RJ, math.cos(2 * math.pi * i / n) * RJ, 0.05) for i in range(n + 1)]]
    # cakram muka jam (uv lingkaran di petak 0..1)
    Pp, Nn, Uu = [], [], []
    nn = R @ np.array([0, 0, 1.0])
    for i in range(n):
        a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        for w, q in ((None, 0), (b, 1), (a, 1)):
            Pp.append(P(0, 0, 0.05) if w is None else P(math.sin(w) * RJ, math.cos(w) * RJ, 0.05))
            Uu.append((0.5, 0.5) if w is None else (0.5 + 0.5 * math.sin(w), 0.5 - 0.5 * math.cos(w)))
            Nn.append(nn)
    pc._add('jam', Pp, Nn, Uu)
    # hiasan segitiga kecil di sudut muka jam
    for sx in (-1, 1):
        for sy in (-1, 1):
            pc.box('plester', P(sx * 1.6, sy * 1.42, 0.02), (0.3, 0.3, 0.07), R @ rot(0, 0, math.pi / 4), 0.03, 0.5, KREM)
# balkon di atas jam
pelipit(YB - 0.1, 4.9, 0.68, keluar=0.7)
for s, R in enumerate(SISI):
    k.piece(3, 0.7 + 0.01 * s).box('plester', R @ np.array([0, 0, 2.75]) + [0, YB + 0.62, 0], (6.05, 0.62, 0.16), R, 0.02, 0.4, PUTIH)
    k.piece(3, 0.72 + 0.01 * s).box('plester', R @ np.array([0, 0, 2.75]) + [0, YB + 0.97, 0], (6.2, 0.1, 0.28), R, 0.02, 0.4, KREM)
    # tiang lengkung belfry berplester
    for sg in (-1, 1):
        k.piece(3, 0.74).box('plester', R @ np.array([sg * (BW / 2 - 0.32), 0, BW / 2]) + [0, YB + 1.6, 0], (0.68, 3.0, 0.12), R, 0.02, 0.4, PUTIH)
    xs = np.linspace(-BW / 2 + 0.6, BW / 2 - 0.6, 13)
    rr = BW / 2 - 0.6
    G = [[R @ np.array([x, 0, BW / 2 + 0.05]) + [0, YB + 1.75 + math.sqrt(max(0, rr * rr - x * x)) * 0.86, 0] for x in xs], [R @ np.array([x, 0, BW / 2 + 0.05]) + [0, YB + 3.35, 0] for x in xs]]
    k.piece(3, 0.76).kisi('plester', G, [[(x * 0.3 + 3, 1.0) for x in xs], [(x * 0.3 + 3, 0.7) for x in xs]], False, True, PUTIH)
pelipit(YB + 3.35, 4.1, 0.78, keluar=0.42)
# lonceng
k.piece(3, 0.79).putar('logam', [0, YB + 1.7, 0], [(0.62, 0.0), (0.58, 0.08), (0.42, 0.35), (0.34, 0.75), (0.26, 0.95), (0.001, 1.02)], 20, (0.8, 0.6, 0.3))
k.piece(3, 0.79).box('kayu', [0, YB + 2.8, 0], (3.4, 0.16, 0.16), I, 0.01, 'kayu', (0.5, 0.35, 0.25))

# ============ ATAP GONJONG SILANG ============
YA = YB + 3.6
a1 = Atap(7.3, 5.5, 2.7, 1.75, 5.7, 0.0, 0.75, (0, YA, 0), 0.0, 2.7)
a2 = Atap(7.3, 5.5, 2.7, 1.75, 5.7, 0.0, 0.75, (0, YA, 0), math.pi / 2, 2.7)
for i, at in enumerate((a1, a2)):
    ijuk(at, 7, 8, 0.8 + 0.01 * i, 0.92)
    bubung(at, 0.92, n=8)
    for t in (-1, 1):
        tepi(at, 0.93, t)
        gonjong(at, 0.95, t, 1.5, 0.17)
        # singkok: segitiga berukir di bawah tiap gonjong
        Q = np.linspace(1.0, 0.1, 6)
        for q in range(5):
            G, UV = [], []
            v = (0.5, 0.75) if q % 2 else (0.75, 1.0)
            for qq, vv in ((Q[q], v[1] - 0.004), (Q[q + 1], v[0] + 0.004)):
                a, b = at.titik(t * 0.9, qq, -1, -0.16), at.titik(t * 0.9, qq, 1, -0.16)
                G.append([a + (b - a) * j / 4 for j in range(5)])
                ww = at.W * qq
                UV.append([((-ww + 2 * ww * j / 4) / 1.7 + 4, vv) for j in range(5)])
            k.piece(3, 0.86 + 0.01 * q).kisi('ukir', G, UV, False, t < 0)

# ============ LAPIS 4: LAMPU SOROT & LENTERA ============
for sg in (-1, 1):
    pc = k.piece(4, 0.1)
    c = np.array([sg * (AR + 0.75), 2.35, hw + 0.28])
    pc.box('kayu', c + [0, 0, -0.12], (0.1, 0.4, 0.16), I, 0.01, 'kayu', HITAM)
    pc.putar('lampu', c + [0, -0.18, 0.06], [(0.001, 0), (0.11, 0.02), (0.13, 0.2), (0.1, 0.36), (0.001, 0.38)], 8)
    pc.putar('kayu', c + [0, 0.2, 0.06], [(0.19, 0), (0.06, 0.12), (0.001, 0.14)], 6, HITAM)
    for sz in (-1, 1):
        q = k.piece(4, 0.2)
        q.box('kayu', [sg * 5.3, YT + 0.2, sz * 5.3], (0.5, 0.36, 0.36), rot(0, sg * sz * 0.78, 0), 0.03, 'kayu', HITAM)
        q.box('lampu', [sg * 5.18, YT + 0.36, sz * 5.18], (0.4, 0.05, 0.26), rot(0, sg * sz * 0.78, 0), 0.0, 1.0)

# ============ LAPIS 0: GAMBAR RANCANGAN ============
for i in range(-12, 13):
    k.line([[i, 0.04, -12], [i, 0.04, 12]], 0.02 + 0.1 * abs(i) / 12)
    k.line([[-12, 0.04, i], [12, 0.04, i]], 0.04 + 0.1 * abs(i) / 12)
k.kotak_garis([0, PH / 2, 0], [PW, PH, PW], 0.16)
for sg in (-1, 1):
    k.line([[sg * (hw + 1.4), 0, hw + 2.1], [sg * 2.55, PH, hw + 2.1], [sg * 2.55, 0, hw + 2.1]], 0.2, 0.24)
k.line([[-AR, 0, hw]] + [[-math.cos(w) * AR, AS + math.sin(w) * AR, hw] for w in np.linspace(0, math.pi, 17)] + [[AR, 0, hw]], 0.2, 0.26)
for t, (y0, y1, w0, w1, nj, hj) in enumerate(TING):
    u = 0.28 + 0.11 * t
    for s, R in enumerate(SISI):
        A = [R @ np.array([x, 0, w0 / 2]) + [0, y0, 0] for x in (-w0 / 2, w0 / 2)]
        B = [R @ np.array([x, 0, w1 / 2]) + [0, y1, 0] for x in (-w1 / 2, w1 / 2)]
        k.line([A[0], A[1], B[1], B[0]], u, u + 0.05, True)
        C = [R @ np.array([x, 0, w1 / 2 + 0.4]) + [0, y1, 0] for x in (-w1 / 2 - 0.4, w1 / 2 + 0.4)]
        k.line(C, u + 0.08)
        for i in range(nj):
            x = (i - (nj - 1) / 2) * (w0 / (nj + 0.55))
            ym = (y0 + y1) / 2 - 0.1
            z = (w0 + w1) / 4
            k.line([R @ np.array([x + a, 0, z]) + [0, ym + b, 0] for a, b in ((-0.36, -hj / 2), (0.36, -hj / 2), (0.36, hj / 2), (0, hj / 2 + 0.36), (-0.36, hj / 2))], u + 0.06, u + 0.09, True)
for R in SISI:
    for rj in (RJ, RJ + 0.25):
        k.line([R @ np.array([math.sin(2 * math.pi * i / 36) * rj, 0, 2.52]) + [0, YJ + math.cos(2 * math.pi * i / 36) * rj, 0] for i in range(37)], 0.68, 0.74)
    for i in range(12):
        w = 2 * math.pi * i / 12
        k.line([R @ np.array([math.sin(w) * q, 0, 2.52]) + [0, YJ + math.cos(w) * q, 0] for q in (RJ * 0.82, RJ)], 0.74)
    k.line([R @ np.array([x, 0, 2.85]) + [0, YB + 0.9, 0] for x in (-3.0, 3.0)], 0.74)
    k.line([R @ np.array([x, 0, BW / 2]) + [0, y, 0] for x, y in ((-BW / 2, YB), (-BW / 2, YA), (BW / 2, YA), (BW / 2, YB))], 0.76, 0.78)
for at in (a1, a2):
    k.line([at.titik(t, 0, 1) for t in np.linspace(-1, 1, 33)], 0.82, 0.92)
    for sisi in (-1, 1):
        k.line([at.titik(t, 1, sisi) for t in np.linspace(-1, 1, 21)], 0.8, 0.88)
        for t in (-1, -0.5, 0.5, 1):
            k.line([at.titik(t, q, sisi) for q in np.linspace(1, 0, 10)], 0.86, 0.92)
    for t in (-1, 1):
        p = at.titik(t, 0, 1)
        a = unit(at.titik(t, 0, 1) - at.titik(t * 0.985, 0, 1))
        k.line([p, p + a * 1.2 + np.array([0, 0.2, 0]), p + a * 2 + np.array([0, 0.7, 0])], 0.93, 0.98)
k.line([[9.5, 0, 0], [9.5, YA + 7, 0]], 0.9)
for y in (0, PH, 9.4, 14.6, 18.8, YB, YA + 7):
    k.line([[9.1, y, 0], [9.9, y, 0]], 0.93)

k.simpan(KELUAR, ao='tanpa-ao' not in sys.argv, lantai=0.0)
