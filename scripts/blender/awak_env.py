# lingkungan awak punyo bagian 1: tanah, plaza, jalan, sawah, gunung, kota jauh, awan
import math, random
from mathutils import Vector
from worldlib import MB, proto, place, empty, rotm, PI, lin
from awak_parts import P, gonjong

RNG = random.Random(33)


def smooth(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def terrain_h(x, y):
    r = math.hypot(x, y)
    a = math.atan2(y, x)
    back = min(1.0, max(0.0, 0.3 + 0.7 * y / max(r, 1.0)))
    h = (6 + 34 * back) * smooth(55, 170, r) * (0.65 + 0.35 * math.sin(a * 3 + 1.1) * math.cos(a * 5 - 0.4))
    h += 26 * smooth(230, 410, r) + 1.2 * math.sin(x * 0.05) * math.cos(y * 0.06) * smooth(40, 80, r)
    m1 = smooth(-26, -40, x) * (1 - smooth(60, 75, abs(y))) * (1 - smooth(115, 135, r))
    m2 = 1 - smooth(70, 95, math.hypot(x + 95, y - 120))
    m = max(m1, m2)
    return h * (1 - m) - 0.4 * m1


def ring_grid(mb, m, radii, z_fn, col_fn, seg=72, tile=4.0, a0=0.0, a1=2 * PI):
    # cincin polar: i = jari-jari (ke luar), j = sudut; normal ke atas
    def fn(i, j):
        a = a0 + (a1 - a0) * j / seg
        r = radii[i]
        x, y = r * math.cos(a), r * math.sin(a)
        return (x, y, z_fn(x, y, r))

    def uvf(i, j):
        p = fn(i, j)
        return (p[0] / tile, p[1] / tile)
    return mb.grid(fn, len(radii) - 1, seg, m, uvfn=uvf, colfn=col_fn)


def skirt(mb, m, r, z0, z1, col, seg=72, out=True):
    for j in range(seg):
        a, b = 2 * PI * j / seg, 2 * PI * (j + 1) / seg
        p = [(r * math.cos(a), r * math.sin(a)), (r * math.cos(b), r * math.sin(b))]
        q = [(p[0][0], p[0][1], z0), (p[1][0], p[1][1], z0), (p[1][0], p[1][1], z1), (p[0][0], p[0][1], z1)]
        mb.quad(q if out else q[::-1], m, col, uv=1.0)


def build_ground(M):
    st, gr = M["stone"], M["ground"]
    # plaza batu: pita sisipan gelap + tepi terang (cincin terpisah = batas warna tegas)
    mb = MB()
    bands = [(5.9, 12.0, P["stone"]), (12.0, 13.0, "#6d6358"), (13.0, 21.5, "#a2978a"), (21.5, 22.5, "#6d6358"),
             (22.5, 25.0, P["stone"]), (25.0, 26.0, P["stone_l"])]
    for r0, r1, col in bands:
        n = max(1, int((r1 - r0) / 1.6))
        radii = [r0 + (r1 - r0) * k / n for k in range(n + 1)]
        ring_grid(mb, st, radii, lambda x, y, r: 0.0, lambda i, j, c=col: c, 72, 4.0)
    # pinggir jalan + jalan batu lingkar + trotoar luar
    ring_grid(mb, st, [26.0, 26.3], lambda x, y, r: 0.03, lambda i, j: P["stone_l"], 72, 1.0)
    skirt(mb, st, 26.3, -0.12, 0.03, P["stone_d"])
    ring_grid(mb, st, [26.3, 28.3, 30.3, 32.3], lambda x, y, r: -0.12, lambda i, j: "#5b554f", 96, 2.2)
    skirt(mb, st, 32.3, -0.12, 0.03, P["stone_d"], out=False)
    ring_grid(mb, st, [32.3, 33.3, 34.3], lambda x, y, r: 0.03, lambda i, j: "#8f8475", 96, 3.0)
    for k in range(40):
        a = 2 * PI * k / 40
        t = Vector((-math.sin(a), math.cos(a), 0))
        c = Vector((29.3 * math.cos(a), 29.3 * math.sin(a), -0.11))
        n = Vector((math.cos(a), math.sin(a), 0)) * 0.08
        mb.quad([c - t - n, c + t - n, c + t + n, c - t + n], M["paint"], "#e8e2d0")
    mb.done("Env_Plaza")

    # tanah luas + bukit (sawah kiri & bukit terasering diratakan)
    mb = MB()
    radii = [34.2, 36, 39, 43, 48, 54, 61, 69, 78, 88, 100, 114, 130, 150, 172, 198, 228, 262, 300, 345, 395, 440]
    tints = ["#5d7d3a", "#557437", "#647f3f", "#4f6b3c", "#6a7a40"]

    def gcol(i, j):
        r = radii[i]
        if r > 200:
            return "#4a6340" if (i + j) % 3 else "#52694a"
        return tints[(i * 7 + j * 3 + (j // 5)) % len(tints)]
    ring_grid(mb, gr, radii, lambda x, y, r: terrain_h(x, y), gcol, 80, 8.0)
    mb.done("Env_Ground")


def build_sawah(M):
    gr, wa = M["ground"], M["water"]
    mb = MB()
    rng = random.Random(4)
    # petak sawah datar di kiri: air (memantul) atau padi muda/menguning, dipisah pematang
    for i in range(7):
        for j in range(11):
            x0, y0 = -112 + i * 11.0, -64 + j * 11.6
            x1, y1 = x0 + 11.0, y0 + 11.6
            cs = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
            rs = [math.hypot(*c) for c in cs]
            if min(rs) < 38 or max(rs) > 124:
                continue
            k = rng.random()
            if k < 0.42:
                mb.quad([(x0, y0, -0.22), (x1, y0, -0.22), (x1, y1, -0.22), (x0, y1, -0.22)], wa, "#ffffff")
            else:
                col = "#79a43f" if k < 0.8 else "#b5a64a"
                mb.quad([(x0, y0, -0.12), (x1, y0, -0.12), (x1, y1, -0.12), (x0, y1, -0.12)], gr, col, uv=3.0)
            mb.box(((x0 + x1) / 2, y0, -0.05), (11.0, 0.45, 0.3), gr, "#6b5e3a", uv=3.0)
            mb.box((x0, (y0 + y1) / 2, -0.05), (0.45, 11.6, 0.3), gr, "#6b5e3a", uv=3.0)
    mb.done("Env_Sawah")

    # bukit sawah berundak di belakang-kiri
    mb = MB()
    C = Vector((-95, 120, 0))
    face = math.atan2(-C.y, -C.x)
    a0, a1, seg = face - 1.45, face + 1.45, 44
    for k in range(13):
        r_out = lambda a, k=k: 72 - 5.3 * k + 1.6 * math.sin(a * 3 + k)
        r_in = lambda a, k=k: 72 - 5.3 * (k + 1) + 1.6 * math.sin(a * 3 + k + 1)
        h, h0 = 2.3 * (k + 1), 2.3 * k
        wet = (k % 3 == 1)
        for j in range(seg):
            aa, bb = a0 + (a1 - a0) * j / seg, a0 + (a1 - a0) * (j + 1) / seg
            pa = lambda a, r, z: (C.x + r * math.cos(a), C.y + r * math.sin(a), z)
            top = [pa(aa, r_out(aa), h), pa(aa, r_in(aa), h), pa(bb, r_in(bb), h), pa(bb, r_out(bb), h)]
            if wet:
                mb.quad(top[::-1], wa, "#ffffff")
            else:
                mb.quad(top[::-1], gr, "#6f9a3c" if (j + k) % 4 else "#86a447", uv=4.0)
            ris = [pa(aa, r_out(aa), h0 - 0.4), pa(bb, r_out(bb), h0 - 0.4), pa(bb, r_out(bb), h + 0.15), pa(aa, r_out(aa), h + 0.15)]
            mb.quad(ris, gr, "#5c5a34", uv=3.0)
    mb.sphere(C + Vector((0, 0, 29.9)), 9.5, gr, "#4f7536", seg=20, rings=8, scale=(1, 1, 0.45), sm=True, uv=4.0)
    mb.done("Env_Terraces")


def volcano(mb, M, cx, cy, bz, H, Rb, Rc, seed):
    rng = random.Random(seed)
    ph = [rng.uniform(0, 6.28) for _ in range(3)]
    nr, na = 14, 64

    def fn(i, j):
        t, a = i / nr, 2 * PI * j / na
        r = (Rc + (Rb - Rc) * t) * (1 + 0.05 * math.sin(a * 3 + ph[2]))
        g = 1 + 0.08 * math.sin(a * 19 + ph[0]) * t + 0.04 * math.sin(a * 7 + ph[1])
        return (cx + r * math.cos(a), cy + r * math.sin(a), bz + H * (1 - t) ** 1.55 * g)

    def col(i, j):
        t = i / nr
        return "#7c716a" if t < 0.3 else ("#5f5a4d" if t < 0.55 else ("#46603f" if (i + j) % 2 else "#3f5a3a"))
    mb.grid(fn, nr, na, M["ground"], colfn=col, uv=24.0)
    # kawah
    top = bz + H

    def fn2(i, j):
        a = 2 * PI * j / na
        r = Rc * (1 - 0.45 * i / 2)
        return (cx + r * math.cos(a), cy + r * math.sin(a), top - 9 * i / 2)
    faces, _ = mb.grid(fn2, 2, na, M["ground"], col="#3a3330", uv=24.0)
    for f in faces:
        f.normal_flip()


def build_far(M):
    # dua gunung berapi generik di belakang
    mb = MB()
    volcano(mb, M, -170, 330, 6, 150, 190, 16, 1)
    volcano(mb, M, 215, 395, 6, 122, 170, 13, 2)
    mb.done("Env_Volcanoes")

    # siluet kota jauh (kanan-belakang): blok, atap gonjong, menara pemancar, jendela menyala
    mb = MB()
    rng = random.Random(8)
    for k in range(26):
        th = math.radians(rng.uniform(118, 168))
        r = rng.uniform(225, 275)
        x, y = r * math.sin(th), -r * math.cos(th)
        w, d, h = rng.uniform(8, 18), rng.uniform(8, 14), rng.uniform(7, 30)
        base = terrain_h(x, y) - 1
        rz = math.atan2(-x, y)
        R3 = rotm(rz)
        mb.box((x, y, base + h / 2), (w, d, h), M["paint"], "#3a3f4b", rot=R3)
        if k % 4 == 0:
            gonjong(mb, M, (x, y), w + 5, d + 2, base + h, 2.0, 4.5, rz=rz, thick=0.6, nu=12, nv=4, fin_len=1.5)
        for q in range(rng.randint(2, 5)):
            u, v = rng.uniform(-w / 2 + 1, w / 2 - 1), rng.uniform(base + 2, base + h - 1.5)
            c = Vector((x, y, v)) + R3 @ Vector((u, -d / 2 - 0.05, 0))
            ex, ez = R3 @ Vector((0.6, 0, 0)), Vector((0, 0, 0.9))
            mb.quad([c - ex, c + ex, c + ex + ez, c - ex + ez], M["window"], "#ffffff")
    tx, ty = 250 * math.sin(math.radians(150)), -250 * math.cos(math.radians(150))
    tb = terrain_h(tx, ty)
    mb.cyl((tx, ty, tb), 2.2, 0.25, 62, M["metal"], "#40444c", seg=4, base=True, sm=False)
    mb.sphere((tx, ty, tb + 62.5), 0.9, M["lamp"], "#ffffff", seg=8, rings=5)
    mb.done("Env_City")

    # awan low-poly (atas terang kena senja, bawah keunguan)
    rng = random.Random(12)
    spots = [(-120, 210, 95, 60), (40, 260, 120, 70), (190, 170, 85, 50), (-230, 90, 110, 55),
             (110, 330, 150, 80), (-60, 360, 140, 75), (260, 40, 100, 45)]
    for n, (x, y, z, s) in enumerate(spots, 1):
        mb = MB()
        c = Vector((x, y, z))
        for k in range(rng.randint(5, 7)):
            off = Vector((rng.uniform(-0.5, 0.5) * s, rng.uniform(-0.22, 0.22) * s, rng.uniform(0, 0.14) * s))
            mb.ico(c + off, s * rng.uniform(0.17, 0.3), M["cloud"], "#ffffff", sub=2, scale=(1.25, 1.0, 0.6),
                   jitter=0.1, rng=rng, sm=True)
        top, bot = lin("#ffe0c8"), lin("#8f7a9c")
        for f in mb.bm.faces:
            t = min(1.0, max(0.0, (f.calc_center_median().z - (z - 0.12 * s)) / (0.3 * s)))
            cc = (*(bot[i] + (top[i] - bot[i]) * t for i in range(3)), 1.0)
            for lp in f.loops:
                lp[mb.col] = cc
        mb.done(f"Env_Cloud_{n:02d}", c)
    # asap tipis dari kawah gunung kiri
    mb = MB()
    c = Vector((-165, 330, 175))
    for k in range(5):
        mb.ico(c + Vector((k * 7.0, k * 2.0, k * 6.5)), 9 + k * 2.5, M["cloud"], "#b9aab0", sub=2,
               scale=(1.3, 1.0, 0.8), jitter=0.12, rng=rng, sm=True)
    mb.done("Env_Cloud_08", c)

    # pohon jauh di bukit (instanced)
    mb = MB()
    mb.cyl((0, 0, 0), 0.25, 0.2, 1.6, M["wood"], P["wood_d"], seg=5, base=True, sm=False)
    mb.cyl((0, 0, 1.2), 1.7, 0.0, 4.2, M["leaf"], "#3f5f35", seg=6, base=True, sm=False)
    mb.cyl((0, 0, 3.0), 1.2, 0.0, 3.0, M["leaf"], "#4a6c3a", seg=6, base=True, sm=False)
    ft = proto("Env_FarTree", mb)
    rng = random.Random(21)
    n = 0
    while n < 70:
        th = rng.uniform(70, 290)
        r = rng.uniform(115, 290)
        x, y = r * math.sin(math.radians(th)), -r * math.cos(math.radians(th))
        if math.hypot(x + 95, y - 120) < 80 or (x < -28 and abs(y) < 70 and r < 130):
            continue
        place(ft, f"Env_FarTree_{n:02d}", (x, y, terrain_h(x, y) - 0.3), rng.uniform(0, 6.28), rng.uniform(1.6, 3.2))
        n += 1
