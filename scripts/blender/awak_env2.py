# lingkungan awak punyo bagian 2: rumah gadang, lapak, lampu, props, pohon, burung, motor
import math, random
from mathutils import Vector
from worldlib import MB, proto, place, empty, rotm, align, PI
from awak_parts import P, gonjong, gable


def polar(th_deg, r):
    t = math.radians(th_deg)
    return Vector((r * math.sin(t), -r * math.cos(t), 0))


def face_center(p):
    return math.atan2(-p.x, p.y)


def face_out(p):
    return math.atan2(p.x, -p.y)


# ---------- rumah gadang ----------
def rumah_gadang(M, name, L, D, horns4, roof_col, seed):
    rng = random.Random(seed)
    st, wd, cv, me = M["stone"], M["wood"], M["carving"], M["metal"]
    mb = MB()
    F, W, fx, fy = 1.9, 2.5, 0.25, 0.35
    nx = max(3, int(L / 2.6) + 1)
    for i in range(nx):
        x = -L / 2 + 0.35 + i * (L - 0.7) / (nx - 1)
        for y in (-D / 2 + 0.35, D / 2 - 0.35):
            mb.box((x, y, 0.12), (0.5, 0.5, 0.24), st, P["stone_d"], bev=0.05)
            mb.cyl((x, y, 0.24), 0.15, 0.13, F - 0.24, wd, P["wood_d"], seg=8, base=True)
    mb.box((0, 0, F - 0.15), (L + 0.4, D + 0.4, 0.3), wd, P["wood_d"], uv=2.0, bev=0.04)
    b0 = [(-L / 2, -D / 2), (L / 2, -D / 2), (L / 2, D / 2), (-L / 2, D / 2)]
    t0 = [(-L / 2 - fx, -D / 2 - fy), (L / 2 + fx, -D / 2 - fy), (L / 2 + fx, D / 2 + fy), (-L / 2 - fx, D / 2 + fy)]
    for k in range(4):
        a, b = b0[k], b0[(k + 1) % 4]
        c, d = t0[(k + 1) % 4], t0[k]
        q = [(a[0], a[1], F), (b[0], b[1], F), (c[0], c[1], F + W), (d[0], d[1], F + W)]
        if k == 2:
            mb.quad(q, wd, P["wood"], uv=2.0)
        else:
            mb.quad(q, cv, "#ffffff", uv=(W, W, 0, F))
    # jendela depan: sebagian menyala hangat, daun jendela terbuka merah
    nw = max(3, int(L / 2.2))
    for k in range(nw):
        x = -L / 2 + (k + 0.5) * L / nw
        if abs(x) < 1.2:
            continue
        z0, z1 = F + 0.75, F + 1.8
        yz = lambda z: -D / 2 - fy * (z - F) / W - 0.04
        lit = rng.random() < 0.65
        mb.quad([(x - 0.36, yz(z0), z0), (x + 0.36, yz(z0), z0), (x + 0.36, yz(z1), z1), (x - 0.36, yz(z1), z1)],
                M["window"] if lit else M["paint"], "#ffffff" if lit else "#1c1612")
        zm, ym = (z0 + z1) / 2, yz((z0 + z1) / 2) - 0.03
        for dx in (-0.42, 0.42):
            mb.box((x + dx, ym, zm), (0.08, 0.08, 1.2), wd, P["wood_d"])
        for dz in (z0 - 0.04, z1 + 0.04):
            mb.box((x, yz(dz) - 0.03, dz), (0.92, 0.08, 0.08), wd, P["wood_d"])
        for dx in (-0.66, 0.66):
            mb.box((x + dx, ym - 0.02, zm), (0.4, 0.04, 1.02), wd, "#7a3324")
    # serambi depan + tangga + atap gonjong kecil menghadap depan
    py = -D / 2 - 0.9
    mb.box((0, py, F - 0.12), (3.0, 1.9, 0.24), wd, P["wood_d"], bev=0.03)
    for sx in (-1.3, 1.3):
        mb.cyl((sx, py - 0.75, 0.0), 0.12, 0.11, F + W - 0.2, wd, P["wood_d"], seg=8, base=True)
    mb.box((0, py - 0.85, F + 0.35), (2.7, 0.08, 0.6), cv, "#ffffff", uv=(2.4, 2.4, 0, F + 0.05))
    for s in range(5):
        mb.box((0, py - 1.1 - s * 0.3, F - 0.35 - s * 0.34), (1.2, 0.32, 0.08), wd, P["wood_l"], bev=0.01)
    gonjong(mb, M, (0, py + 0.2), 4.8, 3.4, F + W - 0.3, 0.9, 2.7, rz=PI / 2, thick=0.35, nu=16, nv=6, col=roof_col)
    # atap utama
    if horns4:
        segs = [((-(L / 4 + 1.3), 0), L / 2 + 1.6), (((L / 4 + 1.3), 0), L / 2 + 1.6)]
        gonjong(mb, M, (0, 0), 6.0, D + 2.4, F + W - 0.15, 1.25, 1.55, thick=0.4, nu=10, nv=6, col=roof_col)
    else:
        segs = [((0, 0), L + 4.0)]
    gs = []
    for c, ls in segs:
        g = gonjong(mb, M, c, ls, D + 2.4, F + W - 0.15, 1.7, 4.3, thick=0.45, nu=26, nv=8, col=roof_col)
        gs.append((g, c))
    for sx in (-1, 1):
        g, c = gs[0] if (sx < 0 or len(gs) == 1) else gs[1]
        xe = sx * (L / 2 + fx)
        gable(mb, M, g, xe - c[0], F + W, D + 2 * fy, 0.0, c, uv=(W, W, 0, F))
    return proto(name, mb)


# ---------- lapak rumah makan: etalase piring bersusun, tenda, lentera ----------
def lapak(M, pos, rz):
    st, wd, me, pt = M["stone"], M["wood"], M["metal"], M["paint"]
    mb = MB()
    mb.box((0, 0, 0.15), (6.6, 4.8, 0.3), st, P["stone_l"], uv=2.0, bev=0.04)
    mb.box((0, 0.9, 1.7), (6.0, 2.2, 2.8), wd, P["wood"], uv=2.0, bev=0.03)
    mb.quad([(-1.0, -0.21, 0.3), (1.0, -0.21, 0.3), (1.0, -0.21, 2.4), (-1.0, -0.21, 2.4)], M["window"], "#ffffff")
    mb.box((0, -0.24, 2.75), (6.0, 0.06, 0.6), M["carving"], "#ffffff", uv=(2.2, 2.2, 0, 2.3))
    g = gonjong(mb, M, (0, 0.9), 8.8, 3.8, 3.1, 1.0, 2.5, thick=0.35, nu=20, nv=6, col=P["ijuk"])
    for s in (-3.05, 3.05):
        gable(mb, M, g, s, 3.1, 2.4, 0.0, (0, 0.9), uv=(2.2, 2.2, 0, 3.0))
    # tenda belang merah-krem + rumbai
    n = 10
    for k in range(n):
        x0, x1 = -3.2 + 6.4 * k / n, -3.2 + 6.4 * (k + 1) / n
        col = "#9e2a20" if k % 2 == 0 else "#e7d7b4"
        mb.quad([(x0, -2.35, 2.45), (x1, -2.35, 2.45), (x1, -0.2, 2.95), (x0, -0.2, 2.95)], M["fabric"], col, uv=1.0)
        xm = (x0 + x1) / 2
        mb.quad([(x0, -2.35, 2.45), (xm, -2.36, 2.2), (xm, -2.36, 2.2), (x1, -2.35, 2.45)][:3] + [(x1, -2.35, 2.45)], M["fabric"], col)
    for sx in (-3.1, 3.1):
        mb.cyl((sx, -2.3, 0.3), 0.07, 0.07, 2.2, wd, P["wood_d"], seg=8, base=True)
    # etalase kaca + piring bersusun (rendang, gulai, sambal, sayur, ayam)
    mb.box((0, -1.35, 0.75), (3.4, 0.95, 0.9), wd, P["wood_d"], uv=1.5, bev=0.03)
    mb.box((0, -1.35, 1.6), (3.4, 0.95, 0.8), M["glass"], "#ffffff")
    foods = ["#4a2a1a", "#d98a2b", "#b8321f", "#5f8a3a", "#c9904a", "#7a3a1c"]
    rnd = random.Random(2)
    for row, cnt in enumerate((6, 5, 4, 3)):
        for k in range(cnt):
            x = (k - (cnt - 1) / 2) * 0.46
            z = 1.24 + row * 0.15
            mb.cyl((x, -1.35, z), 0.2, 0.17, 0.03, pt, P["white"], seg=12, base=True)
            mb.sphere((x, -1.35, z + 0.045), 0.13, pt, rnd.choice(foods), seg=8, rings=4, scale=(1, 1, 0.45))
    # tungku + kuali gulai
    mb.box((2.35, -1.25, 0.75), (0.9, 0.9, 0.9), st, P["stone_d"], bev=0.04)
    mb.sphere((2.35, -1.25, 1.42), 0.42, me, P["black"], seg=16, rings=8, scale=(1, 1, 0.45))
    mb.cyl((2.35, -1.25, 1.36), 0.36, 0.36, 0.03, pt, "#d98a2b", seg=16, base=True)
    # lentera gantung + papan nama polos
    for x in (-2.0, 0.0, 2.0):
        mb.cyl((x, -2.2, 2.0), 0.015, 0.015, 0.35, me, P["black"], seg=4, base=True)
        mb.cyl((x, -2.2, 1.72), 0.16, 0.16, 0.3, M["lamp"], "#ffffff", seg=10, base=True)
        mb.cyl((x, -2.2, 2.02), 0.2, 0.03, 0.12, me, P["gold"], seg=10, base=True)
    mb.box((0, -0.3, 3.45), (2.6, 0.1, 0.7), wd, P["wood_l"], bev=0.02)
    mb.box((0, -0.36, 3.45), (2.75, 0.05, 0.85), me, P["gold"])
    # meja + bangku + tumpukan piring
    for sx in (-1.7, 1.7):
        mb.box((sx, -3.4, 0.74), (1.2, 0.75, 0.06), wd, P["wood_l"], bev=0.01)
        for lx in (-0.5, 0.5):
            for ly in (-0.3, 0.3):
                mb.box((sx + lx, -3.4 + ly, 0.37), (0.06, 0.06, 0.74), wd, P["wood_d"])
        for k in range(3):
            mb.cyl((sx - 0.2 + k * 0.2, -3.4, 0.77), 0.15, 0.13, 0.025, pt, P["white"], seg=10, base=True)
        for ly in (-0.75, 0.75):
            mb.cyl((sx, -3.4 + ly, 0.0), 0.18, 0.16, 0.45, wd, P["wood"], seg=10, base=True)
    o = mb.done("Env_Lapak")
    o.location, o.rotation_euler = pos, (0, 0, rz)
    return o


# ---------- props kecil (prototipe untuk instancing) ----------
def make_props(M):
    st, wd, me = M["stone"], M["wood"], M["metal"]
    pr = {}
    mb = MB()
    mb.box((0, 0, 0.2), (0.42, 0.42, 0.4), st, P["stone_d"], bev=0.04)
    mb.cyl((0, 0, 0.4), 0.09, 0.06, 3.7, me, P["black"], seg=10, base=True)
    mb.cyl((0, 0, 0.45), 0.14, 0.14, 0.12, me, P["gold"], seg=10, base=True)
    mb.cyl((0, 0, 2.2), 0.1, 0.1, 0.08, me, P["gold"], seg=10, base=True)
    top = 4.1
    mb.box((0, 0, top), (0.26, 0.26, 0.08), me, P["black"])
    mb.box((0, 0, top + 0.3), (0.26, 0.26, 0.46), M["lamp"], "#ffffff")
    for sx in (-0.15, 0.15):
        for sy in (-0.15, 0.15):
            mb.box((sx, sy, top + 0.3), (0.04, 0.04, 0.56), me, P["black"])
    mb.cyl((0, 0, top + 0.56), 0.33, 0.0, 0.36, me, P["black"], seg=4, base=True, rot=rotm(rz=PI / 4), sm=False)
    mb.cyl((0, 0, top + 0.9), 0.025, 0.0, 0.3, me, P["gold"], seg=6, base=True)
    pr["lamp"] = proto("Env_LampPost", mb)

    mb = MB()
    mb.cyl((0, 0, 0), 1.9, 1.9, 0.55, st, P["stone"], seg=24, base=True, uv=1.5)
    mb.cyl((0, 0, 0.55), 2.02, 2.02, 0.1, st, P["stone_l"], seg=24, base=True, uv=1.5)
    mb.cyl((0, 0, 0.6), 1.8, 1.8, 0.08, M["ground"], P["soil"], seg=24, base=True)
    pr["planter"] = proto("Env_Planter", mb)

    mb = MB()
    for k in range(3):
        mb.box((0, -0.12 + k * 0.13, 0.45), (1.8, 0.11, 0.05), wd, P["wood_l"], bev=0.01)
    for k in range(2):
        mb.box((0, 0.27, 0.62 + k * 0.17), (1.8, 0.05, 0.11), wd, P["wood_l"], bev=0.01)
    for sx in (-0.78, 0.78):
        mb.box((sx, 0.05, 0.22), (0.06, 0.5, 0.44), me, P["black"])
        mb.box((sx, 0.29, 0.6), (0.06, 0.05, 0.5), me, P["black"])
        mb.box((sx, 0.05, 0.62), (0.07, 0.48, 0.05), me, P["black"])
    pr["bench"] = proto("Env_Bench", mb)

    mb = MB()
    mb.cyl((0, 0, 0), 0.05, 0.04, 6.0, wd, "#b59a62", seg=6, base=True, colfn=None)
    mb.cyl((0, 0, 5.92), 0.03, 0.03, 0.7, wd, "#b59a62", seg=6, rot=align((1, 0, 0)))
    pr["pole"] = proto("Env_MarawaPole", mb)
    mb = MB()
    for s, col in enumerate(("#1b1a1c", "#a3241b", "#d9a92e")):
        def fn(i, j, s=s):
            t = j / 10
            x = 0.05 + (s + i) * 0.19
            return (x, 0.06 * math.sin(t * 5 + x * 3) * t, 5.9 - t * 3.2)
        mb.grid(fn, 1, 10, M["fabric"], col=col, uv=1.0)
    pr["cloth"] = proto("Foliage_Marawa", mb)

    mb = MB()
    for sx in (-0.85, 0.85):
        mb.box((sx, 0, 0.9), (0.1, 0.1, 1.8), wd, P["wood_d"])
    mb.box((0, 0, 1.35), (1.75, 0.07, 0.8), wd, P["wood_l"], uv=1.5, bev=0.01)
    mb.box((0, 0.01, 1.35), (1.9, 0.05, 0.95), M["carving"], "#ffffff", uv=(1.2, 1.2, 0, 0.9))
    gonjong(mb, M, (0, 0), 2.6, 0.7, 1.85, 0.25, 0.7, thick=0.12, nu=12, nv=4, fin_len=0.12)
    pr["sign"] = proto("Env_Sign", mb)

    mb = MB()
    mb.cyl((0, 0, 0), 0.26, 0.36, 0.55, st, "#a5552f", seg=12, base=True)
    mb.cyl((0, 0, 0.5), 0.33, 0.33, 0.05, M["ground"], P["soil"], seg=12, base=True)
    rng = random.Random(3)
    mb.ico((0, 0, 0.85), 0.42, M["leaf"], "#4f8a3c", sub=2, jitter=0.15, rng=rng, scale=(1, 1, 0.9))
    pr["pot"] = proto("Env_Pot", mb)
    return pr


# ---------- pohon ----------
def frond(mb, m, base, yaw, pitch, length, width, col, seg=9, droop=1.3, serr=True):
    up = Vector((0, 0, 1))
    dh = Vector((math.cos(yaw), math.sin(yaw), 0))
    side = Vector((-math.sin(yaw), math.cos(yaw), 0))
    p = Vector(base)
    S, Lf, Rf = [], [], []
    step = length / seg
    for k in range(seg + 1):
        t = k / seg
        w = width * math.sin(PI * min(1.0, t * 1.1 + 0.05)) ** 0.7
        if serr and k % 2:
            w *= 0.62
        S.append(p.copy())
        Lf.append(p + side * w - up * 0.3 * w)
        Rf.append(p - side * w - up * 0.3 * w)
        ang = pitch - droop * t ** 1.4
        p = p + (dh * math.cos(ang) + up * math.sin(ang)) * step
    V = lambda q: mb.bm.verts.new(q)
    sv, lv, rv = [V(q) for q in S], [V(q) for q in Lf], [V(q) for q in Rf]
    fs = []
    for k in range(seg):
        fs.append(mb.bm.faces.new((sv[k], sv[k + 1], lv[k + 1], lv[k])))
        fs.append(mb.bm.faces.new((rv[k], rv[k + 1], sv[k + 1], sv[k])))
    mb.fin(fs, m, col, 1.0, sm=True)


def make_trees(M):
    tr = {}
    # kelapa: batang melengkung bercincin + 10 pelepah + buah
    mb = MB()
    H = 8.6
    pts = [(0.9 * (k / 10) ** 2, 0, H * k / 10) for k in range(11)]
    mb.tube(pts, [0.24 - 0.09 * k / 10 for k in range(11)], M["wood"], seg=8,
            colfn=lambda j: "#7d6a52" if j % 2 else "#5e5040", caps=True)
    top = Vector(pts[-1])
    for k in range(4):
        a = k * PI / 2 + 0.4
        mb.sphere(top + Vector((0.22 * math.cos(a), 0.22 * math.sin(a), -0.3)), 0.17, M["paint"], "#5a6b2a", seg=8, rings=5)
    tr["palm_t"] = proto("Env_PalmTrunk", mb)
    mb = MB()
    rng = random.Random(6)
    for k in range(10):
        yaw = k * 2 * PI / 10 + rng.uniform(-0.15, 0.15)
        pitch = rng.uniform(0.35, 0.75) if k % 2 else rng.uniform(0.0, 0.3)
        frond(mb, M["leaf"], top + Vector((0, 0, 0.1)), yaw, pitch, rng.uniform(3.4, 4.3), 0.6,
              P["leaf"] if k % 3 else "#6f8a3a", seg=9, droop=1.5)
    tr["palm_l"] = proto("Foliage_Palm", mb)

    # pisang: batang semu + 7 daun lebar melengkung + 2 daun kering
    mb = MB()
    mb.tube([(0, 0, 0), (0.05, 0, 0.9), (0.08, 0, 1.8)], [0.14, 0.12, 0.09], M["wood"], seg=8, col="#6f7f45")
    tr["banana_t"] = proto("Env_BananaStem", mb)
    mb = MB()
    for k in range(7):
        yaw = k * 2 * PI / 7 + rng.uniform(-0.2, 0.2)
        frond(mb, M["leaf"], (0.08, 0, 1.75), yaw, rng.uniform(0.5, 1.0), rng.uniform(1.8, 2.3), 0.34,
              "#5f9a3a" if k % 2 else "#4f8a33", seg=7, droop=1.6, serr=False)
    for k in range(2):
        frond(mb, M["leaf"], (0.06, 0, 1.4), k * PI + 0.7, -0.6, 1.2, 0.22, "#8a7a42", seg=5, droop=0.6, serr=False)
    tr["banana_l"] = proto("Foliage_Banana", mb)

    # rumpun bambu: 13 batang beruas + semprotan daun di bagian atas
    mb, ml = MB(), MB()
    for k in range(13):
        a = rng.uniform(0, 2 * PI)
        r0 = rng.uniform(0.1, 0.7)
        lean = rng.uniform(0.06, 0.25)
        h = rng.uniform(6.0, 9.0)
        b = Vector((r0 * math.cos(a), r0 * math.sin(a), 0))
        d = Vector((math.cos(a) * lean, math.sin(a) * lean, 1))
        n = int(h / 0.7)
        pts = [b + d * (h * j / n) + Vector((math.cos(a), math.sin(a), 0)) * (0.6 * (j / n) ** 2) for j in range(n + 1)]
        mb.tube(pts, 0.055, M["wood"], seg=6, colfn=lambda j: "#7f8a3c" if j % 2 else "#6b7a34", caps=False)
        for j in range(n // 2, n + 1):
            if rng.random() < 0.6:
                c = pts[j]
                for q in range(4):
                    yaw = rng.uniform(0, 2 * PI)
                    frond(ml, M["leaf"], c, yaw, rng.uniform(-0.5, 0.2), rng.uniform(0.5, 0.8), 0.06,
                          "#5f8f3a" if q % 2 else "#6f9a40", seg=2, droop=0.4, serr=False)
    tr["bamboo_t"] = proto("Env_BambooCanes", mb)
    tr["bamboo_l"] = proto("Foliage_Bamboo", ml)

    mb = MB()
    for k, (x, y, s) in enumerate(((0, 0, 0.75), (0.55, 0.2, 0.55), (-0.45, 0.3, 0.5))):
        mb.ico((x, y, s * 0.7), s, M["leaf"], "#4f7d3a" if k % 2 else "#5d8c41", sub=2, jitter=0.18, rng=rng,
               scale=(1, 1, 0.8))
    tr["shrub"] = proto("Foliage_Shrub", mb)
    return tr


def tree(tr, kind, i, loc, rz=0.0, s=1.0):
    if kind == "shrub":
        place(tr["shrub"], f"Foliage_Shrub_{i:02d}", loc, rz, s)
        return
    place(tr[kind + "_t"], f"Env_{kind}T_{i:02d}", loc, rz, s)
    place(tr[kind + "_l"], f"Env_{kind}L_{i:02d}", loc, rz, s)


# ---------- kehidupan: burung + motor ----------
def bird(M, name, c, yaw, flap, rng):
    mb = MB()
    pt = M["paint"]
    mb.ico((0, 0, 0), 1.0, pt, "#2a2420", sub=1, scale=(0.3, 0.075, 0.075))
    mb.ico((0.27, 0, 0.03), 0.06, pt, "#2a2420", sub=1)
    for sy in (-1, 1):
        a, b = Vector((0.06, sy * 0.05, 0)), Vector((-0.1, sy * 0.05, 0))
        m1, m2 = Vector((0.02, sy * 0.42, flap * 0.16)), Vector((-0.14, sy * 0.4, flap * 0.14))
        t1, t2 = Vector((-0.06, sy * 0.8, flap * 0.06 - 0.03)), Vector((-0.2, sy * 0.72, flap * 0.05 - 0.03))
        for q in ([a, b, m2, m1], [m1, m2, t2, t1]):
            mb.quad(q if sy > 0 else q[::-1], pt, "#3a3028")
    mb.quad([(-0.25, -0.01, 0), (-0.25, 0.01, 0), (-0.42, 0.12, 0), (-0.42, -0.12, 0)], pt, "#3a3028")
    o = mb.done(name, c)
    o.rotation_euler = (0, rng.uniform(-0.08, 0.08), yaw)
    o.scale = (1.6, 1.6, 1.6)
    return o


def bike(M, name, pos, rz, body_col, shirt_col, helm_col):
    mb = MB()
    pt, me = M["paint"], M["metal"]
    for x in (-0.62, 0.62):
        mb.cyl((x, 0, 0.3), 0.3, 0.3, 0.09, pt, "#151515", seg=14, rot=align((0, 1, 0)))
        mb.cyl((x, 0, 0.3), 0.16, 0.16, 0.1, me, "#9aa0a8", seg=10, rot=align((0, 1, 0)))
    mb.box((0.05, 0, 0.58), (0.95, 0.24, 0.26), pt, body_col, bev=0.04)
    mb.box((0.42, 0, 0.78), (0.2, 0.26, 0.4), pt, body_col, bev=0.04)
    mb.bar((0.62, 0, 0.3), (0.5, 0, 0.98), 0.05, 0.05, me, "#9aa0a8")
    mb.bar((0.47, -0.3, 1.0), (0.47, 0.3, 1.0), 0.04, 0.04, me, "#202020", up=(0, 0, 1))
    mb.box((0.6, 0, 0.92), (0.06, 0.12, 0.08), M["lamp"], "#ffffff")
    mb.box((-0.18, 0, 0.8), (0.55, 0.25, 0.08), pt, "#1a1a1a", bev=0.03)
    mb.box((-0.6, 0, 0.72), (0.3, 0.3, 0.05), me, "#303030")
    mb.box((-0.08, 0, 1.2), (0.24, 0.34, 0.5), pt, shirt_col, rot=rotm(ry=0.35), bev=0.05)
    mb.sphere((0.06, 0, 1.58), 0.11, pt, "#a66f4b", seg=8, rings=6)
    mb.sphere((0.05, 0, 1.62), 0.145, pt, helm_col, seg=10, rings=6, scale=(1.1, 1, 0.95))
    for sy in (-1, 1):
        mb.bar((0.02, sy * 0.17, 1.38), (0.45, sy * 0.28, 1.0), 0.07, 0.07, pt, shirt_col)
        mb.bar((-0.12, sy * 0.13, 0.95), (0.25, sy * 0.19, 0.78), 0.11, 0.11, pt, "#2a3346")
        mb.bar((0.25, sy * 0.19, 0.78), (0.2, sy * 0.21, 0.35), 0.09, 0.09, pt, "#2a3346")
    o = mb.done(name, pos)
    o.rotation_euler = (0, 0, rz)
    return o


def build_life_and_props(M):
    tr = make_trees(M)
    pr = make_props(M)
    rng = random.Random(77)
    houses = []
    ra = rumah_gadang(M, "Env_RumahGadang_A", 13.0, 6.2, True, P["ijuk"], 1)
    rb = rumah_gadang(M, "Env_RumahGadang_B", 9.0, 5.4, False, P["zinc"], 2)
    for k, (th, r, pr_, L) in enumerate(((180, 58, ra, 13.0), (140, 55, ra, 13.0), (165, 80, ra, 13.0),
                                          (100, 46, rb, 9.0), (70, 50, rb, 9.0), (200, 54, rb, 9.0))):
        p = polar(th, r)
        rz = face_center(p)
        place(pr_, f"Env_House_{k:02d}", p, rz)
        houses.append((p, rz, L))
    # lapak di tepi plaza (depan-kanan), menghadap pusat
    lp = polar(45, 24.0)
    lapak(M, lp, face_center(lp))
    # lampu jalan: cincin dalam & luar, empty Env_Lamp_## di titik cahaya
    n = 0
    for th, r in [(15 + 30 * k, 24.4) for k in range(12) if k != 1] + [(30 * k, 33.4) for k in range(12)]:
        p = polar(th, r)
        n += 1
        place(pr["lamp"], f"Env_LampPost_{n:02d}", p, face_center(p))
        empty(f"Env_Lamp_{n:02d}", p + Vector((0, 0, 4.4)), 0.3)
    # bak tanaman + kelapa + perdu
    ti = 0
    for th in (70, -70, 115, -115):
        p = polar(th, 19.5)
        place(pr["planter"], f"Env_Planter_{ti:02d}", p, 0)
        tree(tr, "palm", ti, p + Vector((0, 0, 0.6)), rng.uniform(0, 6.28), 1.0)
        for q in range(3):
            a = q * 2.1 + 0.5
            tree(tr, "shrub", ti * 3 + q, p + Vector((1.15 * math.cos(a), 1.15 * math.sin(a), 0.6)), a, 0.6)
        ti += 1
    palms = [(40, -8), (38, 14), (30, 30), (12, 40), (-14, 39), (-36, 22), (-40, 4), (-48, -30), (-60, 40),
             (-75, -10), (-90, 30), (-52, 62), (26, -26), (58, 20), (62, -10), (52, 48), (-9, 74), (9, 71),
             (75, 30), (-25, 58)]
    for k, (x, y) in enumerate(palms):
        tree(tr, "palm", 10 + k, (x, y, 0), rng.uniform(0, 6.28), rng.uniform(0.85, 1.15))
    bi = 0
    for p, rz, L in houses:
        for sx in (-1, 1):
            q = p + rotm(rz) @ Vector((sx * (L / 2 + 2.6), -0.5, 0))
            tree(tr, "banana", bi, q, rng.uniform(0, 6.28), rng.uniform(0.9, 1.2))
            bi += 1
    for x, y in ((24, -31), (-44, -24), (-64, 22), (-86, -40)):
        tree(tr, "banana", bi, (x, y, 0), rng.uniform(0, 6.28), 1.0)
        bi += 1
    for k, (x, y) in enumerate(((-30, 52), (48, 32), (66, -4), (-50, 72), (30, 64), (-62, 12))):
        tree(tr, "bamboo", k, (x, y, 0), rng.uniform(0, 6.28), rng.uniform(0.9, 1.2))
    si = 20
    for p, rz, L in houses:
        for sx in (-0.3, 0.3):
            q = p + rotm(rz) @ Vector((sx * L, -L * 0.35 - 1.5, 0))
            tree(tr, "shrub", si, q, rng.uniform(0, 6.28), rng.uniform(0.7, 1.0))
            si += 1
    for k in range(14):
        th = rng.uniform(0, 360)
        if -40 < ((th + 180) % 360) - 180 < 40:
            continue
        tree(tr, "shrub", si, polar(th, rng.uniform(35.5, 38)), rng.uniform(0, 6.28), rng.uniform(0.6, 1.0))
        si += 1
    # bangku + pot di tepi plaza
    for k, th in enumerate((30, 90, 150, 210, 270, 330)):
        p = polar(th, 22.8)
        place(pr["bench"], f"Env_Bench_{k:02d}", p, face_center(p))
        for d in (-5, 5):
            q = polar(th + d, 22.9)
            place(pr["pot"], f"Env_Pot_{k * 2 + (d > 0):02d}", q, rng.uniform(0, 6.28))
    for k, (dx, dy) in enumerate(((-3.6, -2.0), (3.6, -2.0), (3.4, 2.2))):
        place(pr["pot"], f"Env_Pot_{20 + k:02d}", lp + rotm(face_center(lp)) @ Vector((dx, dy, 0)), 0.0)
    # bendera marawa (hitam-merah-kuning) + papan polos + pagar kayu depan
    flags = [polar(th, 33.6) for th in (35, 50, -35, -50)]
    flags += [lp + rotm(face_center(lp)) @ Vector((sx, -2.8, 0)) for sx in (-3.6, 3.6)]
    for k, p in enumerate(flags):
        rz = face_center(p) + PI / 2
        place(pr["pole"], f"Env_MarawaPole_{k:02d}", p, rz)
        place(pr["cloth"], f"Foliage_Marawa_{k:02d}", p, rz)
    for k, th in enumerate((12, -12)):
        p = polar(th, 35.6)
        place(pr["sign"], f"Env_Sign_{k:02d}", p, face_out(p))
    mb = MB()
    for a0, a1 in ((22, 68), (-68, -22)):
        n = int(abs(a1 - a0) * 34.6 * PI / 180 / 1.2)
        pts = [polar(a0 + (a1 - a0) * k / n, 34.8) for k in range(n + 1)]
        for p in pts:
            mb.box((p.x, p.y, 0.55), (0.12, 0.12, 1.1), M["wood"], P["wood_d"], rot=rotm(face_center(p)))
        for z in (0.45, 0.9):
            for a, b in zip(pts, pts[1:]):
                mb.bar((a.x, a.y, z), (b.x, b.y, z), 0.05, 0.1, M["wood"], P["wood"])
    mb.done("Env_Fence")
    # burung (8) + motor (2) untuk dianimasikan kode
    for k in range(8):
        c = (-22 + k * 2.6 + rng.uniform(-1, 1), 10 + rng.uniform(0, 10), 30 + rng.uniform(0, 5))
        bird(M, f"Life_Bird_{k + 1:02d}", c, rng.uniform(-0.3, 0.3), rng.uniform(-1, 1), rng)
    for name, th, r, cw, cols in (("Life_Bike_01", 62, 30.8, False, ("#b3261e", "#e0b040", "#f2f2f2")),
                                  ("Life_Bike_02", 215, 27.8, True, ("#2b5fa8", "#d8d2c4", "#c23b3b"))):
        p = polar(th, r)
        phi = math.atan2(p.y, p.x)
        t = Vector((-math.sin(phi), math.cos(phi), 0)) * (-1 if cw else 1)
        o = bike(M, name, (p.x, p.y, -0.12), math.atan2(t.y, t.x), *cols)
        o["path"], o["radius"], o["dir"] = "Path_Road", r, "cw" if cw else "ccw"
    e = empty("Path_Road", (0, 0, -0.12), 2.0)
    e["radius_inner"], e["radius_outer"], e["lane_ccw"], e["lane_cw"] = 26.3, 32.3, 30.8, 27.8
    e = empty("Path_Birds", (-10, 15, 33), 2.0)
    e["radius"] = 35.0
