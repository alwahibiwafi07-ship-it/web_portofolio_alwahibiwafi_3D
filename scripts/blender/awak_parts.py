# bagian khas dunia awak punyo: palet, atap gonjong, garis blueprint
import math
import bmesh
from mathutils import Vector
from worldlib import rotm, PI

# palet tint (hex srgb), dikali tekstur + AO
P = dict(stone="#9b9081", stone_d="#5e564d", stone_l="#bcae9a", red="#8e2b20", steel="#3a4049",
         black="#1c1d21", gold="#d0a043", rack="#22262d", unit="#3d444f", wood="#7b5134", wood_d="#4a2e1e",
         wood_l="#a57c55", ijuk="#2b2522", zinc="#7a5643", cream="#e8dcc2", white="#ece8de", teal="#2c6158",
         blue="#2d5f8a", leaf="#4f7d3a", leaf_d="#3a5f2c", trunk="#6e5a44", grass="#5f7f3c", soil="#6b5238")


def gonjong(mb, M, c, L, D, z0, rise, tip, rz=0.0, thick=0.45, nu=30, nv=8, col=P["ijuk"], finial=P["gold"],
            eave_up=0.5, fin_len=None, tile=2.5):
    # atap gonjong: bubungan melengkung, kedua ujung naik jadi tanduk runcing
    # L panjang total (ujung ke ujung tanduk), D lebar atap, z0 tinggi cucuran tengah
    # rise = bubungan tengah di atas z0, tip = ujung tanduk di atas z0
    S = L / 2
    rot = rotm(rz)
    C = Vector((c[0], c[1], 0))
    ridge = lambda s: z0 + rise + (tip - rise) * abs(s / S) ** 2.6
    eave = lambda s: z0 + eave_up * abs(s / S) ** 2.2 + (tip - rise) * 0.5 * abs(s / S) ** 5
    half = lambda s: max(0.03, D / 2 * (1 - abs(s / S) ** 5) ** 0.7)
    thk = lambda s: thick * (0.25 + 0.75 * (1 - abs(s / S) ** 4))

    def pt(s, v, under=False):
        w, zr, ze = half(s), ridge(s), eave(s)
        z = zr - (zr - ze) * abs(v) ** 0.8 - (thk(s) if under else 0.0)
        return C + rot @ Vector((s, v * w, z))

    bm = mb.bm
    T, B, UV = [], [], {}
    for i in range(nu + 1):
        s = -S + 2 * S * i / nu
        rt, rb = [], []
        for j in range(nv + 1):
            v = -1 + 2 * j / nv
            a, b = bm.verts.new(pt(s, v)), bm.verts.new(pt(s, v, True))
            UV[a] = UV[b] = (s / tile, v * half(s) / tile)
            rt.append(a)
            rb.append(b)
        T.append(rt)
        B.append(rb)
    top, rest = [], []
    for i in range(nu):
        for j in range(nv):
            top.append(bm.faces.new((T[i][j], T[i + 1][j], T[i + 1][j + 1], T[i][j + 1])))
            top.append(bm.faces.new((B[i][j + 1], B[i + 1][j + 1], B[i + 1][j], B[i][j])))
        rest.append(bm.faces.new((B[i][0], B[i + 1][0], T[i + 1][0], T[i][0])))
        rest.append(bm.faces.new((T[i][nv], T[i + 1][nv], B[i + 1][nv], B[i][nv])))
    for j in range(nv):
        rest.append(bm.faces.new((T[0][j + 1], T[0][j], B[0][j], B[0][j + 1])))
        rest.append(bm.faces.new((T[nu][j], T[nu][j + 1], B[nu][j + 1], B[nu][j])))
    bmesh.ops.recalc_face_normals(bm, faces=top + rest)
    for f in top + rest:
        for lp in f.loops:
            lp[mb.uv].uv = UV[lp.vert]
    mb.fin(top, M["roof"], col, "keep", sm=True)
    mb.fin(rest, M["roof"], col, "keep", sm=False)
    # hiasan logam di ujung tanduk
    fl = fin_len or D * 0.09
    for sg in (-1, 1):
        p = pt(sg * S, 0)
        d = (p - pt(sg * S * 0.95, 0)).normalized()
        from worldlib import align
        mb.cyl(p + d * fl * 0.45, fl * 0.07, 0.0, fl, M["metal"], finial, seg=8, rot=align(d))
        mb.sphere(p, fl * 0.1, M["metal"], finial, seg=8, rings=5)
    return dict(ridge=ridge, eave=eave, half=half, thk=thk, pt=pt, S=S)


def gable(mb, M, g, s, z_base, w_base, rot_rz=0.0, c=(0, 0), col="#ffffff", uv=(3.0, 3.0, 0, 0)):
    # dinding segitiga berukir di bawah ujung atap (posisi s di sepanjang bubungan)
    rot = rotm(rot_rz)
    C = Vector((c[0], c[1], 0))
    pts = []
    n = 10
    for k in range(n + 1):
        v = -1 + 2 * k / n
        p = g["pt"](s, v, True)
        loc = rot.inverted() @ (p - C)
        y = max(-w_base / 2, min(w_base / 2, loc.y))
        z = max(z_base, loc.z - 0.06)
        pts.append(C + rot @ Vector((s, y, z)))
    pts = [C + rot @ Vector((s, w_base / 2, z_base))] + pts[::-1] + [C + rot @ Vector((s, -w_base / 2, z_base))]
    f = mb.bm.faces.new([mb.bm.verts.new(p) for p in pts])
    mb.fin([f], M["carving"], col, uv)
    f2 = mb.bm.faces.new([mb.bm.verts.new(p) for p in reversed(pts)])
    mb.fin([f2], M["carving"], col, uv)


# ---------- garis blueprint (quad datar menghadap atas) ----------
def seg(mb, m, p0, p1, z, lw=0.05):
    p0, p1 = Vector((p0[0], p0[1], z)), Vector((p1[0], p1[1], z))
    d = p1 - p0
    if d.length < 1e-6:
        return
    n = Vector((-d.y, d.x, 0)).normalized() * lw / 2
    mb.quad([p0 - n, p1 - n, p1 + n, p0 + n], m)


def rect(mb, m, x0, y0, x1, y1, z, lw=0.05):
    h = lw / 2
    seg(mb, m, (x0 - h, y0), (x1 + h, y0), z, lw)
    seg(mb, m, (x0 - h, y1), (x1 + h, y1), z, lw)
    seg(mb, m, (x0, y0 + h), (x0, y1 - h), z, lw)
    seg(mb, m, (x1, y0 + h), (x1, y1 - h), z, lw)


def fill(mb, m, x0, y0, x1, y1, z):
    mb.quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], m)


def polyline(mb, m, pts, z, lw=0.05):
    for a, b in zip(pts, pts[1:]):
        seg(mb, m, a, b, z, lw)


def circle(mb, m, cx, cy, r, z, lw=0.05, n=24):
    pts = [(cx + r * math.cos(2 * PI * k / n), cy + r * math.sin(2 * PI * k / n)) for k in range(n + 1)]
    polyline(mb, m, pts, z, lw)


def dot(mb, m, cx, cy, r, z, n=10):
    f = mb.bm.faces.new([mb.bm.verts.new((cx + r * math.cos(2 * PI * k / n), cy + r * math.sin(2 * PI * k / n), z))
                         for k in range(n)])
    mb.fin([f], m, "#ffffff", 1.0)
