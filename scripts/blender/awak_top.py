# menara stack awak punyo bagian atas: frontend (fasad + 2 layar), deploy (mahkota gonjong + suar)
import math
from mathutils import Vector
from worldlib import MB, piece, empty, rotm, align, PI
from awak_parts import P, gonjong, gable

FE0 = 12.75                 # lantai fasad
SW, SH, BZ = 6.6, 6.6 * 9 / 16, 0.18
Z1 = FE0 + 0.4 + (SH + 2 * BZ) / 2
Z2 = Z1 + SH + 2 * BZ + 0.3
PTOP, D0 = 21.7, 22.1       # atas tiang fasad, dasar mahkota


def build_frontend(M):
    me, gl, blk = M["metal"], M["glass"], P["black"]
    # pelat lantai fasad
    mb = MB()
    mb.box((0, 0, 12.575), (10.7, 10.7, 0.35), me, "#30353d", uv=2.0, bev=0.03)
    for k in range(4):
        R4 = rotm(rz=k * PI / 2)
        mb.box(R4 @ Vector((0, -5.37, 12.73)), (10.8, 0.05, 0.05), me, P["gold"], rot=R4)
    piece("frontend", mb, (0, 0, 12.4))

    # inti gelap + garis lampu tiap lantai (terlihat lewat kaca)
    mb = MB()
    mb.box((0, 0.2, FE0 + 4.45), (8.6, 8.6, 8.9), me, "#16181d", uv=2.0)
    for k in range(5):
        z = FE0 + 1.0 + k * 1.7
        mb.box((-4.31, 0.2, z), (0.02, 8.2, 0.12), M["window"], "#ffffff")
        mb.box((4.31, 0.2, z), (0.02, 8.2, 0.12), M["window"], "#ffffff")
        mb.box((0, 4.51, z), (8.2, 0.02, 0.12), M["window"], "#ffffff")
        for sx in (-1, 1):
            mb.box((sx * 3.95, -4.11, z), (0.7, 0.02, 0.12), M["window"], "#ffffff")
    piece("frontend", mb, (0, 0.2, FE0))

    # 4 tiang sudut hitam berkepala emas
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        mb = MB()
        x, y = sx * 4.75, sy * 4.75
        mb.box((x, y, (FE0 + PTOP) / 2), (0.5, 0.5, PTOP - FE0), me, blk, bev=0.03)
        mb.box((x, y, FE0 + 0.08), (0.64, 0.64, 0.16), me, P["gold"], bev=0.02)
        mb.box((x, y, PTOP - 0.08), (0.64, 0.64, 0.16), me, P["gold"], bev=0.02)
        piece("frontend", mb, (x, y, FE0))

    # dinding samping & belakang: pita ukiran bawah + kaca bergrid
    band = 1.85
    uvc = (5.262, 5.262, 0, FE0 - 0.15625 * 5.262)

    def wall(face):
        mb = MB()
        if face in "LR":
            x = -4.75 if face == "L" else 4.75
            mb.box((x, 0, FE0 + band / 2), (0.12, 9.5, band), M["carving"], "#ffffff", uv=uvc)
            mb.box((x, 0, (FE0 + band + PTOP) / 2), (0.04, 9.0, PTOP - FE0 - band), gl)
            for k in range(7):
                mb.box((x, -4.5 + k * 1.5, (FE0 + band + PTOP) / 2), (0.1, 0.1, PTOP - FE0 - band), me, blk)
            for k in range(4):
                mb.box((x, 0, FE0 + band + k * 2.35), (0.12, 9.5, 0.1), me, blk if k else P["gold"])
            piv = (x, 0, FE0)
        else:
            y = 4.75
            mb.box((0, y, FE0 + band / 2), (9.5, 0.12, band), M["carving"], "#ffffff", uv=uvc)
            mb.box((0, y, (FE0 + band + PTOP) / 2), (9.0, 0.04, PTOP - FE0 - band), gl)
            for k in range(7):
                mb.box((-4.5 + k * 1.5, y, (FE0 + band + PTOP) / 2), (0.1, 0.1, PTOP - FE0 - band), me, blk)
            for k in range(4):
                mb.box((0, y, FE0 + band + k * 2.35), (9.5, 0.12, 0.1), me, blk if k else P["gold"])
            piv = (0, y, FE0)
        piece("frontend", mb, piv)

    for f in "LRB":
        wall(f)

    # kaca depan di kiri-kanan layar
    mb = MB()
    for sx in (-1, 1):
        cx = sx * 4.04
        mb.box((cx, -4.95, (FE0 + PTOP) / 2), (0.92, 0.04, PTOP - FE0), gl)
        for k in range(7):
            mb.box((cx, -4.98, FE0 + 0.05 + k * 1.49), (0.98, 0.08, 0.08), me, blk)
        mb.box((sx * 3.56, -4.98, (FE0 + PTOP) / 2), (0.06, 0.08, PTOP - FE0), me, blk)
    piece("frontend", mb, (0, -4.95, FE0))

    # balkon kecil di bawah layar kasir
    mb = MB()
    mb.box((0, -5.5, FE0 + 0.15), (7.6, 0.75, 0.12), me, blk, bev=0.02)
    for k in range(9):
        mb.cyl((-3.6 + k * 0.9, -5.82, FE0 + 0.21), 0.025, 0.025, 0.55, me, P["gold"], seg=6, base=True)
    mb.tube([(-3.65, -5.82, FE0 + 0.76), (3.65, -5.82, FE0 + 0.76)], 0.035, me, P["gold"], seg=8)
    piece("frontend", mb, (0, -5.5, FE0))

    # dua layar besar: kasir (bawah) dan dashboard pemilik (atas)
    for name, zc in (("Screen_FE_01", Z1), ("Screen_FE_02", Z2)):
        ms = MB(vcol=False)
        y = -5.06
        ms.quad([(-SW / 2, y, zc - SH / 2), (SW / 2, y, zc - SH / 2), (SW / 2, y, zc + SH / 2), (-SW / 2, y, zc + SH / 2)],
                M["screen"], uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        scr = ms.done(name, (0, y, zc))
        scr["screen"] = "kasir" if name.endswith("1") else "dashboard"
        mb = MB()
        ow, oh = SW + 2 * BZ, SH + 2 * BZ
        mb.box((0, -5.0, zc + SH / 2 + BZ / 2), (ow, 0.3, BZ), me, blk, bev=0.03)
        mb.box((0, -5.0, zc - SH / 2 - BZ / 2), (ow, 0.3, BZ), me, blk, bev=0.03)
        mb.box((-SW / 2 - BZ / 2, -5.0, zc), (BZ, 0.3, SH), me, blk, bev=0.03)
        mb.box((SW / 2 + BZ / 2, -5.0, zc), (BZ, 0.3, SH), me, blk, bev=0.03)
        mb.box((0, -4.9, zc), (SW, 0.1, SH), me, "#0b0d10")
        for dz in (oh / 2 - 0.02, -oh / 2 + 0.02):
            mb.box((0, -5.16, zc + dz), (ow, 0.02, 0.03), me, P["gold"])
        for sx in (-2.2, 2.2):
            mb.box((sx, -4.47, zc), (0.2, 0.75, 0.3), me, blk)
        piece("frontend", mb, (0, -5.0, zc), children=[scr])

    # lis atas fasad
    mb = MB()
    for k in range(4):
        R4 = rotm(rz=k * PI / 2)
        mb.box(R4 @ Vector((0, -5.0, 21.9)), (10.6, 0.6, 0.4), me, blk, rot=R4, bev=0.03)
        mb.box(R4 @ Vector((0, -5.06, 21.72)), (10.7, 0.62, 0.05), me, P["gold"], rot=R4)
    piece("frontend", mb, (0, 0, PTOP))


def build_deploy(M):
    me, blk = M["metal"], P["black"]
    # pita dasar mahkota berukir
    mb = MB()
    mb.box((0, 0, D0 + 0.45), (10.2, 10.2, 0.9), me, blk)
    uvc = (2.56, 2.56, 0, D0 - 0.4)
    for k in range(4):
        R4 = rotm(rz=k * PI / 2)
        mb.box(R4 @ Vector((0, -5.12, D0 + 0.45)), (10.3, 0.05, 0.9), M["carving"], "#ffffff", rot=R4, uv=uvc)
        for z in (D0 + 0.02, D0 + 0.88):
            mb.box(R4 @ Vector((0, -5.16, z)), (10.4, 0.06, 0.05), me, P["gold"], rot=R4)
    piece("deploy", mb, (0, 0, D0))

    # atap gonjong silang: 4 tanduk + dinding segitiga berukir
    gs = []
    for rz, L, D, rise, tip in ((0.0, 15.0, 11.6, 2.7, 5.2), (PI / 2, 14.0, 10.6, 2.45, 4.8)):
        mb = MB()
        g = gonjong(mb, M, (0, 0), L, D, D0 + 0.9, rise, tip, rz=rz, thick=0.45, nu=34, nv=10)
        for s in (-5.05, 5.05):
            gable(mb, M, g, s, D0 + 0.9, 10.0, rz, (0, 0), uv=(2.6, 2.6, 0, 0))
        gs.append((g, rz))
        piece("deploy", mb, (0, 0, D0 + 0.9))

    # modul kontainer generik di dudukan samping kanan (db jalan di docker)
    mb = MB()
    cx = 6.45
    mb.box((cx, 0, 22.0), (2.5, 2.8, 0.2), me, blk, bev=0.02)
    mb.box((cx, 0, 22.11), (2.55, 2.85, 0.03), me, P["gold"])
    for sy in (-1.1, 1.1):
        mb.bar((5.1, sy, 20.4), (7.5, sy, 21.88), 0.16, 0.12, me, blk, up=(0, 1, 0))
    for k in range(5):
        mb.cyl((7.62, -1.3 + k * 0.65, 22.1), 0.025, 0.025, 0.6, me, P["gold"], seg=6, base=True)
    mb.tube([(7.62, -1.35, 22.7), (7.62, 1.35, 22.7)], 0.03, me, P["gold"], seg=6)
    cz = 22.13 + 0.6
    mb.box((cx, 0, cz), (1.05, 2.5, 1.2), me, P["blue"], bev=0.02)
    for sx in (-1, 1):
        for k in range(14):
            mb.box((cx + sx * 0.535, -1.1 + k * 0.17, cz), (0.03, 0.07, 1.08), me, P["blue"])
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (-1, 1):
                mb.box((cx + sx * 0.5, sy * 1.22, cz + sz * 0.57), (0.1, 0.1, 0.1), me, blk)
    for k in range(4):
        mb.cyl((cx - 0.36 + k * 0.24, -1.27, cz), 0.022, 0.022, 1.1, me, "#b8bec6", seg=6)
    mb.box((cx, -1.26, cz), (0.02, 0.01, 1.1), me, "#1d3f5e")
    piece("deploy", mb, (cx, 0, 22.1))

    # lampu hias di sepanjang cucuran atap (ikut menyala saat live)
    mb = MB()
    for g, rz in gs:
        for v in (-1, 1):
            pts = []
            for k in range(23):
                s = -g["S"] * 0.78 + 2 * g["S"] * 0.78 * k / 22
                p = g["pt"](s, v) - Vector((0, 0, 0.14))
                pts.append(p)
                mb.ico(p - Vector((0, 0, 0.09)), 0.09, M["lamp"], "#ffffff", sub=1, sm=True)
            mb.tube(pts, 0.012, me, blk, seg=4, caps=False)
    piece("deploy", mb, (0, 0, 24.0))

    # lentera suar di puncak
    rz0 = gs[0][0]["ridge"](0)
    b = rz0 - 0.15
    mb = MB()
    mb.cyl((0, 0, b), 0.55, 0.42, 0.45, me, P["gold"], seg=16, base=True)
    for k in range(4):
        a = k * PI / 2 + PI / 4
        mb.box((0.4 * math.cos(a), 0.4 * math.sin(a), b + 1.02), (0.07, 0.07, 1.15), me, blk, rot=rotm(rz=a))
    mb.cyl((0, 0, b + 0.45), 0.36, 0.36, 1.1, M["glass"], "#ffffff", seg=16, base=True)
    mb.sphere((0, 0, b + 1.0), 0.27, M["beacon"], "#ffffff", seg=16, rings=10)
    mb.cyl((0, 0, b + 0.62), 0.12, 0.12, 0.75, M["beacon"], "#ffffff", seg=10, base=True)
    mb.cyl((0, 0, b + 1.6), 0.64, 0.05, 0.6, me, blk, seg=8, base=True, sm=False)
    mb.cyl((0, 0, b + 1.58), 0.66, 0.66, 0.06, me, P["gold"], seg=16, base=True)
    mb.cyl((0, 0, b + 2.15), 0.05, 0.0, 0.95, me, P["gold"], seg=8, base=True)
    lp = empty("Beacon_LightPos", (0, 0, b + 1.0), 0.3)
    piece("deploy", mb, (0, 0, b), children=[lp])
    return b + 3.1


def build_markers():
    # titik label html per lapisan (depan-kiri) + saran kamera
    for name, p in (("Anchor_ui", (-10.6, -12.8, 0.15)), ("Anchor_database", (-5.9, -5.9, 2.6)),
                    ("Anchor_backend", (-5.0, -5.0, 8.6)), ("Anchor_frontend", (-4.95, -5.2, 17.4)),
                    ("Anchor_deploy", (-5.2, -5.2, 24.4))):
        empty(name, p, 0.4)
    cams = [("Cam_Arrive", (17.0, -44.0, 7.5)), ("Cam_Arrive_Target", (0.0, 0.0, 11.0)),
            ("Cam_Info", (-15.0, -46.0, 9.0)), ("Cam_Info_Target", (-11.5, 0.0, 12.5))]
    for name, p in cams:
        empty(name, p, 0.6)
    c = empty("Cam_Build_Center", (0, 0, 12.0), 1.0)
    c["orbit_radius"], c["orbit_height"] = 45.0, 9.0
    c["angle_start_deg"], c["angle_end_deg"] = 22.0, -18.0
