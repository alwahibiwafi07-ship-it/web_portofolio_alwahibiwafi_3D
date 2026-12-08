# bikin scene meja kerja programmer, lalu ekspor ke glb
# jalankan: D:\blender.exe -b --factory-startup --python scripts/blender/build_desk.py -- <file.glb> [preview.png]
# satuan meter, sumbu Z ke atas (pas ekspor otomatis jadi Y ke atas)
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "scripts/.out/desk-raw.glb")
PREVIEW = os.path.abspath(argv[1]) if len(argv) > 1 else None

random.seed(7)
PI = math.pi
WALL_Y = 0.55      # muka depan dinding belakang
TOP = 0.75         # tinggi permukaan meja

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
SCENE = bpy.context.scene


# ---------- alat bantu ----------

def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

MATS = {}
def mat(name, hex_, rough=0.6, metal=0.0, emit=None, strength=1.0, two_side=False):
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*lin(hex_), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = (*lin(emit), 1)
        b.inputs["Emission Strength"].default_value = strength
    m.use_backface_culling = not two_side
    m.diffuse_color = (*lin(hex_), 1)  # warna buat preview workbench
    MATS[name] = m
    return m

def group(name, parent=None):
    e = bpy.data.objects.new(name, None)
    SCENE.collection.objects.link(e)
    e.empty_display_size = 0.05
    if parent:
        e.parent = parent
    return e

def empty(name, loc, parent=None):
    e = group(name, parent)
    e.location = loc
    e.empty_display_size = 0.02
    return e

def obj_from_bm(name, bm, m, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(o)
    if m:
        me.materials.append(m)
    o.location = loc
    if len(rot) == 4:
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = rot
    else:
        o.rotation_euler = rot
    if parent:
        o.parent = parent
    return o

def bevel(o, w, seg=2):
    md = o.modifiers.new("Bevel", "BEVEL")
    md.width = w
    md.segments = seg
    md.limit_method = "ANGLE"
    md.angle_limit = math.radians(35)
    md.harden_normals = True
    return o

def box(name, size, loc, m, parent=None, rot=(0, 0, 0), bv=0.004, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    o = obj_from_bm(name, bm, m, parent, loc, rot)
    if bv:
        bevel(o, bv, seg)
    return o

def cyl(name, r1, r2, h, loc, m, parent=None, rot=(0, 0, 0), seg=24, bv=0.0, caps=True, base_at_origin=False):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    if base_at_origin:
        bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    o = obj_from_bm(name, bm, m, parent, loc, rot)
    if bv:
        bevel(o, bv, 2)
    return o

def ico(name, r, loc, m, parent=None, scale=(1, 1, 1), sub=2, rot=(0, 0, 0), smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return obj_from_bm(name, bm, m, parent, loc, rot, smooth)

def plane(name, w, h, loc, m, parent=None, rot=(0, 0, 0)):
    # bidang dengan UV 0..1, menghadap +Z lokal
    bm = bmesh.new()
    vs = [bm.verts.new((x * w / 2, y * h / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new("UVMap")
    for lp, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        lp[uv].uv = c
    return obj_from_bm(name, bm, m, parent, loc, rot, smooth=False)

FACE_FRONT = (PI / 2, 0, 0)  # bidang tegak menghadap -Y (ke arah penonton)

def tube(name, pts, r, m, parent=None):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 2
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, c in zip(sp.points, pts):
        p.co = (*c, 1)
    tmp = bpy.data.objects.new(name + "_tmp", cu)
    SCENE.collection.objects.link(tmp)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp, do_unlink=True)
    me.name = name
    me.materials.clear()
    me.materials.append(m)
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    SCENE.collection.objects.link(o)
    if parent:
        o.parent = parent
    return o

def sag(a, b, n=14, drop=0.02, fwd=0.0):
    # garis melengkung ke bawah, buat benang
    a, b = Vector(a), Vector(b)
    pts = []
    for i in range(n + 1):
        t = i / n
        p = a.lerp(b, t)
        p.z -= drop * math.sin(PI * t)
        p.y -= fwd * math.sin(PI * t)
        pts.append(tuple(p))
    return pts

def look_quat(direction):
    # putar sumbu -Z lokal supaya menghadap ke arah tertentu
    return Vector(direction).normalized().to_track_quat("-Z", "Y")


# ---------- alat bantu sosok: loft, ik, tekstur kain ----------
UP, SIDE = Vector((0, 0, 1)), Vector((1, 0, 0))

def frame(t, ref):
    # sumbu penampang (u, v) yang tegak lurus arah t
    t = t.normalized()
    u = (ref - t * ref.dot(t)).normalized()
    return u, t.cross(u)

def sq(c, e):
    # superelips: e=2 elips, makin besar makin kotak
    return math.copysign(abs(c) ** (2.0 / e), c)

def ik(a, c, l1, l2, pole):
    # titik tekuk (siku, lutut, ruas jari) dari dua ruas a -> b -> c
    d = c - a
    dist = min(d.length, l1 + l2 - 1e-4)
    t = d.normalized()
    x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    n = (pole - t * pole.dot(t)).normalized()
    return a + t * x + n * math.sqrt(max(l1 * l1 - x * x, 0.0))

class MB:
    # beberapa bagian digabung jadi satu objek (boleh beda material)
    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []

    def mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def loft(self, cs, rs, m, ref, seg=12, pw=2.0, caps=(True, True), mods=None, closed=False):
        # cincin penampang disambung jadi tabung; cs = pusat, rs = (rx, ry)
        bm, idx, n = self.bm, self.mi(m), len(cs)
        rings = []
        for j in range(n):
            if closed:
                t = cs[(j + 1) % n] - cs[j - 1]
            else:
                t = cs[min(j + 1, n - 1)] - cs[max(j - 1, 0)]
            u, v = frame(t, ref[j] if isinstance(ref, list) else ref)
            rx, ry = rs[j]
            ring = []
            for i in range(seg):
                a = 2 * PI * i / seg
                k = mods[j](a) if mods and mods[j] else 1.0
                ring.append(bm.verts.new(cs[j] + u * (rx * k * sq(math.cos(a), pw)) + v * (ry * k * sq(math.sin(a), pw))))
            rings.append(ring)
        for j in range(n if closed else n - 1):
            r0, r1 = rings[j], rings[(j + 1) % n]
            for i in range(seg):
                f = bm.faces.new((r0[i], r0[(i + 1) % seg], r1[(i + 1) % seg], r1[i]))
                f.material_index, f.smooth = idx, True
        if not closed:
            ends = ([list(reversed(rings[0]))] if caps[0] else []) + ([rings[-1]] if caps[1] else [])
            for e in ends:
                bm.faces.new(e).material_index = idx
        return rings

    def blob(self, c, fn, m, seg=12, rings=8):
        # bola uv yang bentuknya diubah fn(titik bola satuan)
        geo = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0)
        idx = self.mi(m)
        for v in geo["verts"]:
            v.co = Vector(c) + fn(v.co.copy())
        for f in {f for v in geo["verts"] for f in v.link_faces}:
            f.material_index, f.smooth = idx, True

    def box(self, size, c, m, rot=None):
        geo = bmesh.ops.create_cube(self.bm, size=1.0)
        idx = self.mi(m)
        for v in geo["verts"]:
            p = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
            v.co = Vector(c) + (rot @ p if rot else p)
        for f in {f for v in geo["verts"] for f in v.link_faces}:
            f.material_index = idx

    def poly(self, pts, faces, m):
        # bagian bebas (mis. hidung); normal dibalik kalau menghadap ke dalam
        vs = [self.bm.verts.new(p) for p in pts]
        idx = self.mi(m)
        c = sum((Vector(p) for p in pts), Vector()) / len(pts)
        for fi in faces:
            f = self.bm.faces.new([vs[i] for i in fi])
            f.normal_update()
            if f.normal.dot(f.calc_center_median() - c) < 0:
                f.normal_flip()
            f.material_index = idx

    def done(self, name, parent=None, pivot=(0, 0, 0), ppivot=(0, 0, 0), tile=None):
        # origin objek = pivot (titik putar), posisi relatif ke pivot induk
        bm, org = self.bm, Vector(pivot)
        if tile:
            # uv proyeksi kotak pakai koordinat dunia, supaya tekstur antar objek nyambung
            bm.normal_update()
            uv = bm.loops.layers.uv.verify()
            for f in bm.faces:
                ax = max(range(3), key=lambda i: abs(f.normal[i]))
                a, b = ((1, 2), (0, 2), (0, 1))[ax]
                for lp in f.loops:
                    lp[uv].uv = (lp.vert.co[a] / tile, lp.vert.co[b] / tile)
        for v in bm.verts:
            v.co -= org
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = bpy.data.objects.new(name, me)
        SCENE.collection.objects.link(o)
        o.location = org - Vector(ppivot)
        if parent:
            o.parent = parent
        return o

def fabric_image(name, n=256, seed=5):
    # tekstur kain heather yang bisa diulang (abu terang); warnanya dari faktor material
    rng = np.random.default_rng(seed)

    def vnoise(cells):
        g = rng.random((cells, cells))
        c = np.arange(n) * cells / n
        i0 = np.floor(c).astype(int)
        t = c - i0
        t = t * t * (3 - 2 * t)
        i0 %= cells
        i1 = (i0 + 1) % cells
        a = g[:, i0] * (1 - t) + g[:, i1] * t
        return a[i0, :] * (1 - t)[:, None] + a[i1, :] * t[:, None]

    blot = 0.5 * vnoise(4) + 0.3 * vnoise(10) + 0.2 * vnoise(26)
    fib = rng.random((n, n))
    fib = (fib + np.roll(fib, 1, 0) + np.roll(fib, 2, 0) + np.roll(fib, -1, 0)) / 4  # serat memanjang
    fine = rng.random((n, n))
    v = 0.82 + 0.2 * (blot - 0.5) + 0.36 * (fib - 0.5) + 0.08 * (fine - 0.5)
    v = np.clip(v, 0.0, 1.0).astype(np.float32)
    img = bpy.data.images.new(name, n, n, alpha=False)
    px = np.empty((n, n, 4), dtype=np.float32)
    px[..., 0] = px[..., 1] = px[..., 2] = v
    px[..., 3] = 1.0
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img, float(np.mean(((v + 0.055) / 1.055) ** 2.4))

def mat_tex(name, tex, hex_, rough=0.9):
    # material kain: tekstur x warna (di glTF jadi baseColorTexture x baseColorFactor)
    img, mean = tex
    m = mat(name, hex_, rough)
    nt = m.node_tree
    sock = lambda socks, ident: next(s for s in socks if s.identifier == ident)
    tx = nt.nodes.new("ShaderNodeTexImage")
    tx.image = img
    mx = nt.nodes.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    mx.blend_type = "MULTIPLY"
    sock(mx.inputs, "Factor_Float").default_value = 1.0
    sock(mx.inputs, "B_Color").default_value = (*(min(1.0, x / mean) for x in lin(hex_)), 1)
    nt.links.new(tx.outputs["Color"], sock(mx.inputs, "A_Color"))
    nt.links.new(sock(mx.outputs, "Result_Color"), nt.nodes.get("Principled BSDF").inputs["Base Color"])
    return m


# ---------- material ----------
FAB = fabric_image("FabricHeather")  # satu tekstur kain dipakai hoodie, celana, kursi
M = {
    "wall": mat("Wall", "#26324b", 0.9),
    "floor": mat("Floor", "#2a201b", 0.8),
    "wood": mat("DeskWood", "#6e4b33", 0.55),
    "metal": mat("DarkMetal", "#24272d", 0.4, 0.6),
    "bezel": mat("MonitorBezel", "#14161b", 0.4),
    "screen": mat("Screen", "#0d1424", 0.95, emit="#1b2a4a", strength=0.8),
    "case": mat("KeyboardCase", "#2b2f37", 0.45, 0.3),
    "cap": mat("KeyCap", "#e7e2d6", 0.5),
    "capdark": mat("KeyCapDark", "#3a404b", 0.5),
    "capskill": mat("KeyCapSkill", "#262b33", 0.45),
    "pad": mat("MousePad", "#1b1e25", 0.95),
    "mouse": mat("Mouse", "#2b2f37", 0.4),
    "mug": mat("Mug", "#d8d2c4", 0.35),
    "coffee": mat("Coffee", "#3a2416", 0.2),
    "lamp": mat("LampMetal", "#2e333b", 0.35, 0.7),
    "shade": mat("LampShade", "#2e333b", 0.4, 0.6, two_side=True),
    "bulb": mat("LampBulb", "#fff1d0", 0.2, emit="#ffd08a", strength=8.0),
    "pot": mat("PlantPot", "#b5653f", 0.7),
    "soil": mat("Soil", "#2b1d14", 1.0),
    "leaf": mat("Leaf", "#3f7d4a", 0.6),
    "book1": mat("BookRed", "#7a2e2e", 0.7),
    "book2": mat("BookBlue", "#2e4a7a", 0.7),
    "book3": mat("BookGold", "#b8923f", 0.7),
    "paper": mat("Paper", "#efe9dc", 0.9),
    "phone": mat("PhoneBody", "#111318", 0.3, 0.4),
    "phonescreen": mat("PhoneScreen", "#0a0f1a", 0.9, emit="#132038", strength=0.6),
    "cork": mat("Cork", "#b48a5a", 0.95),
    "frame": mat("FrameWood", "#4f3726", 0.6),
    "note1": mat("NoteYellow", "#f2d77a", 0.9),
    "note2": mat("NoteGreen", "#a5dbb2", 0.9),
    "note3": mat("NotePink", "#f0b0bf", 0.9),
    "note4": mat("NoteBlue", "#a7cbe9", 0.9),
    "pin": mat("PinRed", "#d64545", 0.3),
    "string": mat("StringRed", "#c23b3b", 0.6),
    "polaroid": mat("Polaroid", "#f3f0e9", 0.8),
    "photo": mat("PhotoPlaceholder", "#4a5160", 0.8),
    "sea": mat("MapSea", "#2d5874", 0.85),
    "land": mat("MapLand", "#6f9a5c", 0.8),
    "cert": mat("CertificatePaper", "#f5f1e6", 0.85),
    "gold": mat("FrameGold", "#a8874f", 0.35, 0.7),
    "winframe": mat("WindowFrame", "#2a2e36", 0.5),
    "sky": mat("NightSky", "#13244a", 1.0, emit="#13244a", strength=1.0),
    "building": mat("CityBuilding", "#0c1222", 0.9, emit="#0a1020", strength=1.0),
    "winwarm": mat("CityWindowWarm", "#ffcf85", 0.5, emit="#ffcf85", strength=2.0),
    "wincool": mat("CityWindowCool", "#a8c8ff", 0.5, emit="#a8c8ff", strength=1.5),
    "moon": mat("Moon", "#f1ead2", 0.5, emit="#f1ead2", strength=2.5),
    "chair": mat_tex("ChairFabric", FAB, "#2b2f37", 0.9),
    "headset": mat("Headphones", "#363a42", 0.4, 0.15),
    "cushion": mat("HeadphoneCushion", "#26292f", 0.85),
    "accent": mat("HeadphoneAccent", "#4ade80", 0.35, emit="#4ade80", strength=2.0),
    "hoodie": mat_tex("Hoodie", FAB, "#5d636e", 0.92),
    "pants": mat_tex("Pants", FAB, "#2a3346", 0.85),
    "skin": mat("Skin", "#a66f4b", 0.55),
    "hair": mat("Hair", "#221a14", 0.75),
    "shoe": mat("ShoeUpper", "#3a3e46", 0.7),
    "sole": mat("ShoeSole", "#d9d5cb", 0.8),
}


# ---------- ruangan ----------
room = group("Room")
RW = 3.4  # setengah lebar ruangan
box("Floor", (RW * 2, 4.4, 0.02), (0, WALL_Y - 2.2, -0.01), M["floor"], room, bv=0)
WIN_X0, WIN_X1, WIN_Z0, WIN_Z1 = 0.45, 1.45, 1.15, 2.0
WT = 0.08  # tebal dinding
wy = WALL_Y + WT / 2
box("Wall_Left", (RW + WIN_X0, WT, 2.8), ((-RW + WIN_X0) / 2, wy, 1.4), M["wall"], room, bv=0)
box("Wall_Right", (RW - WIN_X1, WT, 2.8), ((RW + WIN_X1) / 2, wy, 1.4), M["wall"], room, bv=0)
box("Wall_SideL", (WT, 4.4, 2.8), (-RW, WALL_Y - 2.2, 1.4), M["wall"], room, bv=0)
box("Wall_SideR", (WT, 4.4, 2.8), (RW, WALL_Y - 2.2, 1.4), M["wall"], room, bv=0)
box("Wall_Bottom", (WIN_X1 - WIN_X0, WT, WIN_Z0), ((WIN_X0 + WIN_X1) / 2, wy, WIN_Z0 / 2), M["wall"], room, bv=0)
box("Wall_Top", (WIN_X1 - WIN_X0, WT, 2.8 - WIN_Z1), ((WIN_X0 + WIN_X1) / 2, wy, (2.8 + WIN_Z1) / 2), M["wall"], room, bv=0)

# jendela + pemandangan kota malam
win = group("Window")
wcx, wcz = (WIN_X0 + WIN_X1) / 2, (WIN_Z0 + WIN_Z1) / 2
ww, wh, fb = WIN_X1 - WIN_X0, WIN_Z1 - WIN_Z0, 0.035
box("Window_Frame_L", (fb, WT + 0.01, wh), (WIN_X0 + fb / 2, wy, wcz), M["winframe"], win, bv=0.003)
box("Window_Frame_R", (fb, WT + 0.01, wh), (WIN_X1 - fb / 2, wy, wcz), M["winframe"], win, bv=0.003)
box("Window_Frame_T", (ww, WT + 0.01, fb), (wcx, wy, WIN_Z1 - fb / 2), M["winframe"], win, bv=0.003)
box("Window_Frame_B", (ww, WT + 0.01, fb), (wcx, wy, WIN_Z0 + fb / 2), M["winframe"], win, bv=0.003)
box("Window_Mullion_V", (0.02, 0.03, wh), (wcx, wy, wcz), M["winframe"], win, bv=0.002)
box("Window_Mullion_H", (ww, 0.03, 0.02), (wcx, wy, wcz + 0.08), M["winframe"], win, bv=0.002)
box("Window_Sill", (ww + 0.12, 0.12, 0.03), (wcx, WALL_Y - 0.03, WIN_Z0 - 0.01), M["winframe"], win, bv=0.004)

city = group("City")
plane("Sky", 80, 30, (2, 24, 3), M["sky"], city, rot=FACE_FRONT)
MOON = (3.9, 12, 2.15)
ico("Moon", 0.22, MOON, M["moon"], city, sub=2)

def win_quad(bm, x, y, z, w, h):
    # satu jendela = satu kotak tipis menghadap -Y
    vs = [bm.verts.new(p) for p in ((x - w / 2, y, z - h / 2), (x + w / 2, y, z - h / 2), (x + w / 2, y, z + h / 2), (x - w / 2, y, z + h / 2))]
    bm.faces.new(vs)

bm_b, bm_w, bm_c = bmesh.new(), bmesh.new(), bmesh.new()
for i in range(34):
    bw, bd = random.uniform(1.0, 2.4), random.uniform(1.0, 2.0)
    bx, by = random.uniform(-3.0, 9.0), random.uniform(6.0, 16.0)
    top = random.uniform(-1.5, 1.8)
    if 2.8 < bx < 5.2:
        top = min(top, 0.6)  # jangan sampai menutupi bulan
    bot = -8.0
    geo = bmesh.ops.create_cube(bm_b, size=1.0)
    bmesh.ops.scale(bm_b, vec=(bw, bd, top - bot), verts=geo["verts"])
    bmesh.ops.translate(bm_b, vec=(bx, by, (top + bot) / 2), verts=geo["verts"])
    # jendela-jendela kecil di muka depan gedung
    fy = by - bd / 2 - 0.01
    cols = max(3, int(bw / 0.16))
    for c in range(cols):
        for r in range(int((top - bot) / 0.2)):
            z = top - 0.15 - r * 0.2
            if z < -3.0 or random.random() > 0.3:
                continue
            x = bx - bw / 2 + (c + 0.5) * bw / cols
            win_quad(bm_w if random.random() < 0.8 else bm_c, x, fy, z, 0.07, 0.09)
obj_from_bm("City_Buildings", bm_b, M["building"], city, smooth=False)
obj_from_bm("City_WindowsWarm", bm_w, M["winwarm"], city, smooth=False)
obj_from_bm("City_WindowsCool", bm_c, M["wincool"], city, smooth=False)


# ---------- meja ----------
DESK_CY = 0.1
desk = group("Desk")
box("Desk_Top", (1.6, 0.75, 0.04), (0, DESK_CY, TOP - 0.02), M["wood"], desk, bv=0.008, seg=3)
for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
    box(f"Desk_Leg_{i + 1}", (0.05, 0.05, TOP - 0.04), (sx * 0.74, DESK_CY + sy * 0.32, (TOP - 0.04) / 2), M["metal"], desk, bv=0.004)
box("Desk_Rail", (1.45, 0.03, 0.06), (0, DESK_CY + 0.32, TOP - 0.08), M["metal"], desk, bv=0.003)

# ---------- kursi (di bawah programmer, menghadap meja) ----------
BX = -0.02     # pusat badan & kursi di sumbu x
CH_Y = -0.65   # pusat kursi (three z = 0.65)
SEAT = 0.445   # tinggi atas dudukan
crot = 0.0     # dulu 0.5 rad (kursi miring di pinggir), sekarang lurus ke meja
chair = group("Chair")
chair.location = (BX, CH_Y, 0)
chair.rotation_euler = (0, 0, crot)

# kaki bintang 5 + roda
mb = MB()
SPOKES = [PI / 2 + k * 2 * PI / 5 for k in range(5)]
for a in SPOKES:
    d = Vector((math.cos(a), math.sin(a), 0))
    cs = [d * r + UP * z for r, z in ((0.03, 0.094), (0.16, 0.088), (0.282, 0.077), (0.296, 0.075))]
    mb.loft(cs, [(0.02, 0.024), (0.017, 0.02), (0.013, 0.016), (0.008, 0.011)], M["metal"], UP, seg=8, pw=3)
mb.loft([UP * z for z in (0.068, 0.075, 0.112, 0.118)], [(0.04, 0.04), (0.046, 0.046), (0.046, 0.046), (0.038, 0.038)], M["metal"], SIDE, seg=16)
mb.done("Chair_Base", chair)

mb = MB()
for a in SPOKES:
    d = Vector((math.cos(a), math.sin(a), 0))
    s = Vector((-d.y, d.x, 0))  # arah poros roda
    p = d * 0.288
    mb.box((0.03, 0.026, 0.034), p + UP * 0.058, M["bezel"], Matrix.Rotation(a, 3, "Z"))
    c = p + d * 0.014 + UP * 0.029
    mb.loft([c - s * 0.017, c - s * 0.013, c + s * 0.013, c + s * 0.017], [(0.021, 0.021), (0.029, 0.029), (0.029, 0.029), (0.021, 0.021)], M["bezel"], d, seg=12)
mb.done("Chair_Casters", chair)

# dudukan empuk, ujung depan sedikit turun
mb = MB()
st = [(-0.232, 0.205, 0.016, 0.0), (-0.224, 0.226, 0.028, 0.0), (-0.2, 0.238, 0.035, 0.0), (0.15, 0.24, 0.036, 0.0),
      (0.2, 0.236, 0.034, -0.004), (0.224, 0.222, 0.026, -0.009), (0.232, 0.2, 0.014, -0.012)]
mb.loft([Vector((0, y, SEAT - 0.036 + dz)) for y, w, h, dz in st], [(w, h) for y, w, h, dz in st], M["chair"], SIDE, seg=16, pw=5)
mb.done("Chair_Seat", chair, tile=0.16)

# sandaran melengkung ke depan di sisi, agak rebah ke belakang
mb = MB()
BK = Vector((0, -0.245, 0.755))
xs = (-0.228, -0.222, -0.2, -0.12, 0.0, 0.12, 0.2, 0.222, 0.228)
cs = [BK + Vector((x, 0.3 * x * x, 0)) for x in xs]
rs = [(0.152, 0.012) if abs(x) > 0.225 else (0.172, 0.022) if abs(x) > 0.21 else (0.19 - 0.4 * x * x, 0.028) for x in xs]
rings = mb.loft(cs, rs, M["chair"], UP, seg=16, pw=5)
bk_piv, bk_rot = BK - Vector((0, 0, 0.19)), Matrix.Rotation(0.14, 3, "X")
for ring in rings:
    for v in ring:
        v.co = bk_piv + bk_rot @ (v.co - bk_piv)
mb.done("Chair_Back", chair, tile=0.16)

# tiang gas, mekanisme, besi sandaran
mb = MB()
mb.loft([UP * z for z in (0.112, 0.27, 0.274, 0.372)], [(0.03, 0.03), (0.025, 0.025), (0.017, 0.017), (0.017, 0.017)], M["metal"], SIDE, seg=14)
mb.box((0.2, 0.22, 0.026), (0, -0.01, 0.36), M["metal"])
top = bk_piv + bk_rot @ Vector((0, -0.04, 0.12))
bar = [Vector((0, -0.09, 0.36)), Vector((0, -0.2, 0.358)), Vector((0, -0.258, 0.4)), Vector((0, -0.275, 0.5)), top - UP * 0.06, top]
mb.loft(bar, [(0.026, 0.007)] * len(bar), M["metal"], SIDE, seg=8, pw=3)
mb.done("Chair_Post", chair)


# ---------- monitor ----------
mon = group("Monitor")
SCR_W, SCR_H = 0.60, 0.34
MON_Y, MON_Z = 0.30, 1.11
box("Monitor_Bezel", (SCR_W + 0.024, 0.025, SCR_H + 0.03), (0, MON_Y, MON_Z), M["bezel"], mon, bv=0.006, seg=3)
plane("Monitor_Screen", SCR_W, SCR_H, (0, MON_Y - 0.0131, MON_Z + 0.004), M["screen"], mon, rot=FACE_FRONT)
box("Monitor_Neck", (0.05, 0.03, 0.2), (0, MON_Y + 0.03, TOP + 0.11), M["metal"], mon, bv=0.006)
box("Monitor_Base", (0.24, 0.16, 0.012), (0, MON_Y + 0.02, TOP + 0.006), M["metal"], mon, bv=0.005, seg=3)


# ---------- keyboard mekanik ----------
kb = group("Keyboard")
U = 0.019
KB_X, KB_Y = -0.05, -0.08
box("Keyboard_Case", (15 * U + 0.02, 5 * U + 0.02, 0.022), (KB_X, KB_Y, TOP + 0.011), M["case"], kb, bv=0.004, seg=3)
SKILLS_R1 = ["TypeScript", "JavaScript", "React", "NextJS", "Tailwind", "NodeJS"]
SKILLS_R2 = ["Express", "Prisma", "PostgreSQL", "Docker", "Git", "AI"]
rows = [
    [(1, None)] * 15,
    [(1.5, None)] + [(1.5, s) for s in SKILLS_R1] + [(1, None)] * 3 + [(1.5, None)],
    [(1.75, None)] + [(1.5, s) for s in SKILLS_R2] + [(1, None), (1, None), (2.25, None)],
    [(2.25, None)] + [(1, None)] * 10 + [(2.75, None)],
    [(1.25, None)] * 3 + [(6.25, None)] + [(1.25, None)] * 4,
]
cap_z = TOP + 0.022 + 0.0045
for r, row in enumerate(rows):
    x = KB_X - 7.5 * U
    y = KB_Y + 2 * U - r * U
    for i, (w, skill) in enumerate(row):
        cxk = x + w * U / 2
        if skill:
            name, m = f"Key_{skill}", M["capskill"]
        else:
            dark = r == 4 or i == 0 or i == len(row) - 1
            name, m = f"Cap_{r}_{i}", M["capdark"] if dark else M["cap"]
        box(name, (w * U - 0.0025, U - 0.0025, 0.009), (cxk, y, cap_z), m, kb, bv=0.0018, seg=2)
        x += w * U


# ---------- mouse ----------
mouse = group("Mouse")
box("MousePad", (0.26, 0.21, 0.003), (0.34, -0.07, TOP + 0.0015), M["pad"], mouse, bv=0.0015)
ico("Mouse_Body", 1.0, (0.36, -0.07, TOP + 0.011), M["mouse"], mouse, scale=(0.031, 0.055, 0.017), sub=2)


# ---------- mug kopi ----------
mug = group("Mug")
MUG = Vector((-0.56, -0.1, TOP))
cyl("Mug_Body", 0.042, 0.042, 0.095, MUG, M["mug"], mug, base_at_origin=True, bv=0.004)
cyl("Mug_Coffee", 0.036, 0.036, 0.002, MUG + Vector((0, 0, 0.0955)), M["coffee"], mug, seg=24)
hc = MUG + Vector((-0.042, 0, 0.05))
handle = [(hc.x - 0.024 * math.sin(a), hc.y, hc.z + 0.024 * math.cos(a)) for a in [PI * i / 10 for i in range(11)]]
tube("Mug_Handle", handle, 0.0065, M["mug"], mug)
empty("Mug_SteamPos", tuple(MUG + Vector((0, 0, 0.11))), mug)


# ---------- lampu meja ----------
lamp = group("Lamp")
LB = Vector((0.62, 0.33, TOP))
cyl("Lamp_Base", 0.065, 0.06, 0.022, LB, M["lamp"], lamp, base_at_origin=True, bv=0.004)
elbow = LB + Vector((-0.02, -0.03, 0.36))
joint = Vector((0.47, 0.12, 1.17))
tube("Lamp_Arm", [tuple(LB + Vector((0, 0, 0.02))), tuple(elbow), tuple(joint)], 0.008, M["lamp"], lamp)
ico("Lamp_Elbow", 0.014, tuple(elbow), M["lamp"], lamp, sub=1)
aim = Vector((0.3, -0.04, TOP))
d = (aim - joint).normalized()
cyl("Lamp_Head", 0.025, 0.07, 0.11, tuple(joint + d * 0.045), M["shade"], lamp,
    rot=Vector(d).to_track_quat("Z", "Y"), caps=False, seg=24)
ico("Lamp_Bulb", 0.024, tuple(joint + d * 0.07), M["bulb"], lamp, sub=2)
empty("Lamp_LightPos", tuple(joint + d * 0.09), lamp)
empty("Lamp_LightTarget", tuple(aim), lamp)


# ---------- tanaman ----------
plant = group("Plant")
PL = Vector((-0.68, 0.33, TOP))
cyl("Plant_Pot", 0.045, 0.06, 0.11, PL, M["pot"], plant, base_at_origin=True, bv=0.004)
cyl("Plant_Soil", 0.055, 0.055, 0.006, PL + Vector((0, 0, 0.104)), M["soil"], plant)
for i in range(8):
    a = i / 8 * 2 * PI + random.uniform(-0.2, 0.2)
    h = random.uniform(0.2, 0.32)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=4, radius1=0.02, radius2=0.002, depth=h)
    bmesh.ops.scale(bm, vec=(0.35, 1, 1), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0, h / 2), verts=bm.verts)
    base = PL + Vector((math.cos(a) * 0.02, math.sin(a) * 0.02, 0.105))
    tilt = random.uniform(0.08, 0.3)
    rot = (math.sin(a) * -tilt, math.cos(a) * tilt, a)
    obj_from_bm(f"Plant_Leaf_{i + 1}", bm, M["leaf"], plant, tuple(base), rot, smooth=False)


# ---------- buku ----------
books = group("Books")
stack = [((0.22, 0.16, 0.035), M["book1"], 0.08), ((0.20, 0.15, 0.03), M["book2"], -0.05), ((0.21, 0.155, 0.04), M["book3"], 0.12)]
z = TOP
for i, (s, m, rz) in enumerate(stack):
    box(f"Book_{i + 1}", s, (-0.44, 0.31, z + s[2] / 2), m, books, rot=(0, 0, rz), bv=0.003)
    box(f"Book_{i + 1}_Pages", (s[0] - 0.012, s[1] + 0.002, s[2] - 0.008), (-0.44 + 0.004, 0.31, z + s[2] / 2), M["paper"], books, rot=(0, 0, rz), bv=0)
    z += s[2]


# ---------- headphone ----------
# sekarang dipakai programmer (lihat bagian programmer), nama objeknya tetap sama


# ---------- HP ----------
phone = group("Phone")
PH = Vector((-0.37, -0.15, TOP + 0.004))
PH_ROT = (0, 0, 0.25)
box("Phone_Body", (0.075, 0.155, 0.008), tuple(PH), M["phone"], phone, rot=PH_ROT, bv=0.0035, seg=3)
plane("Phone_Screen", 0.067, 0.146, tuple(PH + Vector((0, 0, 0.0042))), M["phonescreen"], phone, rot=PH_ROT)


# ---------- papan gabus (TENTANG SAYA) ----------
cork = group("CorkBoard")
CB = Vector((-0.2, 0, 1.65))
CB_W, CB_H = 0.80, 0.54
box("CorkBoard_Frame", (CB_W, 0.03, CB_H), (CB.x, WALL_Y - 0.015, CB.z), M["frame"], cork, bv=0.005)
CORK_FRONT = WALL_Y - 0.034
box("CorkBoard_Cork", (CB_W - 0.05, 0.008, CB_H - 0.05), (CB.x, CORK_FRONT + 0.004, CB.z), M["cork"], cork, bv=0.002)
notes = [M["note1"], M["note2"], M["note3"], M["note4"], M["note1"], M["note2"]]
for i in range(6):
    col, row = i % 3, i // 3
    nx = CB.x - 0.27 + col * 0.14
    nz = CB.z + 0.08 - row * 0.165
    tilt = random.uniform(-0.07, 0.07)
    box(f"StickyNote_{i + 1}", (0.12, 0.003, 0.12), (nx, CORK_FRONT - 0.0015, nz), notes[i], cork, rot=(0, tilt, 0), bv=0.0008)
    ico(f"StickyNote_{i + 1}_Pin", 0.006, (nx, CORK_FRONT - 0.006, nz + 0.05), M["pin"], cork, sub=1)

def polaroid(name, x, z, parent, front_y, w=0.085, h=0.1, photo_h=None, tilt=0.0):
    photo_h = photo_h or (w - 0.012)
    box(name, (w, 0.002, h), (x, front_y - 0.001, z), M["polaroid"], parent, rot=(0, tilt, 0), bv=0.0006)
    # foto ditaruh di bagian atas bingkai, sisa bawah buat tulisan
    py = front_y - 0.0022
    off = Matrix.Rotation(tilt, 3, "Y") @ Vector((0, 0, h / 2 - 0.006 - photo_h / 2))
    plane(name + "_Photo", w - 0.012, photo_h, (x + off.x, py, z + off.z), M["photo"], parent,
          rot=(PI / 2, tilt, 0))
    ico(name + "_Pin", 0.005, (x, front_y - 0.005, z + h / 2 - 0.004), M["pin"], parent, sub=1)

polaroid("Polaroid_Profile", CB.x + 0.255, CB.z + 0.0, cork, CORK_FRONT, w=0.12, h=0.165, photo_h=0.13, tilt=0.04)


# ---------- peta Sumatera + sekolah (ASAL SAYA) ----------
smap = group("SumatraMap")
MC = Vector((-1.6, 0, 1.5))
MAP_W, MAP_H = 0.84, 0.60
box("SumatraMap_Frame", (MAP_W, 0.035, MAP_H), (MC.x, WALL_Y - 0.0175, MC.z), M["frame"], smap, bv=0.005)
SEA_FRONT = WALL_Y - 0.0395
box("SumatraMap_Sea", (MAP_W - 0.06, 0.004, MAP_H - 0.06), (MC.x, SEA_FRONT + 0.002, MC.z), M["sea"], smap, bv=0.001)

# garis pantai Sumatera (bujur, lintang), cukup kasar
SUMATRA = [
    (95.3, 5.6), (95.2, 5.3), (95.5, 4.8), (96.0, 4.3), (96.5, 3.7), (97.2, 3.2), (97.6, 2.6), (98.3, 2.0),
    (98.8, 1.6), (99.2, 1.0), (99.6, 0.4), (100.0, -0.2), (100.35, -0.9), (100.6, -1.4), (101.0, -2.0),
    (101.5, -2.7), (102.2, -3.6), (103.0, -4.4), (103.7, -5.0), (104.3, -5.6), (104.7, -5.9), (105.3, -5.8),
    (105.8, -5.8), (105.9, -5.3), (105.8, -4.6), (105.9, -3.9), (105.7, -3.1), (105.0, -2.4), (104.5, -1.9),
    (103.9, -1.1), (103.4, -0.8), (103.0, -0.3), (102.6, 0.3), (102.0, 1.0), (101.4, 1.7), (100.9, 2.1),
    (100.4, 2.6), (99.9, 3.1), (99.3, 3.6), (98.7, 3.8), (98.2, 4.2), (97.6, 4.9), (97.1, 5.2), (96.4, 5.3),
    (95.8, 5.6),
]
S = 0.04  # meter per derajat
LON0, LAT0 = 100.55, -0.15
def geo(lon, lat):
    return (MC.x + (lon - LON0) * S, MC.z + (lat - LAT0) * S)

bm = bmesh.new()
vs = [bm.verts.new((gx - MC.x, 0, gz - MC.z)) for gx, gz in (geo(*p) for p in SUMATRA)]
bm.faces.new(vs)
island = obj_from_bm("SumatraMap_Island", bm, M["land"], smap, (MC.x, SEA_FRONT - 0.0005, MC.z), smooth=False)
sol = island.modifiers.new("Solidify", "SOLIDIFY")
sol.thickness = 0.006
sol.offset = 1.0  # tebal ke arah penonton

solok = geo(100.65, -0.80)
PIN_FRONT = SEA_FRONT - 0.012
cyl("SumatraMap_PinSolok_Needle", 0.0012, 0.0012, 0.012, (solok[0], SEA_FRONT - 0.006, solok[1]), M["metal"], smap, rot=FACE_FRONT, seg=8)
ico("SumatraMap_PinSolok", 0.008, (solok[0], PIN_FRONT, solok[1]), M["pin"], smap, sub=2)
empty("SumatraMap_SolokPos", (solok[0], PIN_FRONT, solok[1]), smap)

ICONIC = [
    ("JamGadang", 0.32, 0.17), ("NgaraiSianok", 0.32, 0.04), ("IstanaPagaruyung", 0.32, -0.09),
    ("DanauSingkarak", -0.30, -0.12), ("MasjidAgungSolok", -0.18, -0.19),
]
for name, ox, oz in ICONIC:
    px, pz = MC.x + ox, MC.z + oz
    tilt = random.uniform(-0.08, 0.08)
    polaroid(f"Polaroid_{name}", px, pz, smap, SEA_FRONT - 0.001, tilt=tilt)
    tube(f"String_{name}", sag((solok[0], PIN_FRONT, solok[1]), (px, SEA_FRONT - 0.006, pz + 0.046), drop=0.015, fwd=0.004), 0.0011, M["string"], smap)

SCHOOLS = ["SD", "MTs", "SMA", "Dumbways"]
row_z = 1.08
xs = [MC.x - 0.33 + i * 0.22 for i in range(len(SCHOOLS))]
for name, x in zip(SCHOOLS, xs):
    polaroid(f"Polaroid_School_{name}", x, row_z, smap, WALL_Y, tilt=random.uniform(-0.05, 0.05))
for i, (a, b) in enumerate(zip(xs, xs[1:])):
    tube(f"String_Timeline_{i + 1}", sag((a, WALL_Y - 0.006, row_z + 0.046), (b, WALL_Y - 0.006, row_z + 0.046), drop=0.012), 0.0011, M["string"], smap)


# ---------- bingkai sertifikat ----------
cert = group("Certificate")
CE = Vector((-0.895, 0, 1.62))
box("Certificate_Frame", (0.36, 0.02, 0.26), (CE.x, WALL_Y - 0.01, CE.z), M["gold"], cert, bv=0.004)
box("Certificate_Mat", (0.33, 0.004, 0.23), (CE.x, WALL_Y - 0.022, CE.z), M["cert"], cert, bv=0)
plane("Certificate_Surface", 0.30, 0.20, (CE.x, WALL_Y - 0.0245, CE.z), M["cert"], cert, rot=FACE_FRONT)


# ---------- programmer (dilihat dari belakang: hoodie + headphone) ----------
# hierarki: Programmer (pinggul) > Programmer_Torso (punggung bawah) > Programmer_Head (leher)
#           lengan: _Upper (bahu) > _Lower (siku) > Hand (pergelangan); kaki: Programmer_Legs
# rotasi semua objek nol, pose sudah di vertex; origin objek = titik putarnya
prng = random.Random(11)  # acak sendiri supaya benda lain tidak ikut berubah
HIP = Vector((BX, -0.715, 0.53))
TORSO_PIV = Vector((BX, -0.785, 0.6))
HEAD_C = Vector((BX, -0.55, 1.145))   # tengah kepala = Programmer_HeadTarget
HEAD_PIV = Vector((BX, -0.6, 1.04))   # pangkal leher
RH = Matrix.Rotation(-0.12, 3, "X")   # kepala sedikit menunduk ke layar
HS = (0.078, 0.097, 0.113)            # setengah lebar, panjang, tinggi kepala

TORSO = [  # tinggi z, y pusat, setengah lebar, setengah tebal (hoodie)
    (0.54, -0.712, 0.172, 0.128),
    (0.64, -0.698, 0.170, 0.127),
    (0.76, -0.675, 0.180, 0.130),
    (0.87, -0.650, 0.190, 0.127),
    (0.95, -0.630, 0.193, 0.117),
    (1.005, -0.612, 0.18, 0.102),
    (1.042, -0.600, 0.142, 0.085),
    (1.063, -0.593, 0.078, 0.068),
]

def torso_at(z):
    # penampang badan di tinggi z: (y pusat, setengah lebar, setengah tebal)
    if z <= TORSO[0][0]:
        return TORSO[0][1:]
    for a, b in zip(TORSO, TORSO[1:]):
        if z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0])
            return tuple(a[i] + (b[i] - a[i]) * t for i in (1, 2, 3))
    return TORSO[-1][1:]

def head_pt(p):
    # bola satuan -> bentuk kepala (lokal, belum miring)
    x, y, z = p
    if z < -0.25:
        t = (-z - 0.25) / 0.75
        x *= 1 - 0.3 * t
        y *= (1 - 0.42 * t) if y < 0 else (1 - 0.08 * t)
    if y > 0.55:
        y = 0.55 + (y - 0.55) * 0.7
    return Vector((x * HS[0], y * HS[1], z * HS[2]))

def hw(p):
    # titik lokal kepala -> dunia
    return HEAD_C + RH @ Vector(p)

def limb(mb, a, b, st, m, seg=12, ell=0.92, mods=None):
    # tabung anggota badan dari a ke b; st = [(posisi 0..1, jari-jari)]
    d = b - a
    mb.loft([a + d * t for t, r in st], [(r, r * ell) for t, r in st], m, SIDE, seg=seg, mods=mods)

prog = group("Programmer")
prog.location = HIP
HD, SK, HR = M["hoodie"], M["skin"], M["hair"]

# badan hoodie + karet bawah berusuk
mb = MB()
mb.loft([Vector((BX, y, z)) for z, y, rx, ry in TORSO], [(rx, ry) for z, y, rx, ry in TORSO], HD, SIDE, seg=16, pw=2.4)
rib = lambda a: 1 + 0.02 * math.cos(12 * a)
hem = [(0.452, -0.727, 0.168, 0.124), (0.462, -0.726, 0.177, 0.133), (0.53, -0.716, 0.181, 0.136), (0.552, -0.711, 0.176, 0.131)]
mb.loft([Vector((BX, y, z)) for z, y, rx, ry in hem], [(rx, ry) for z, y, rx, ry in hem], HD, SIDE, seg=24, pw=2.4, mods=[None, rib, rib, None])

# kerah tudung melingkar di leher (tebal di belakang, tipis di depan)
cn = Vector((BX, -0.595, 1.066))
path, rads, refs = [], [], []
for i in range(20):
    ph = 2 * PI * i / 20  # 0 = kanan, pi/2 = depan
    s = math.sin(ph)
    p = cn + Vector((0.088 * math.cos(ph), 0.078 * s, -0.024 * max(0.0, s) ** 1.5 - 0.008 * max(0.0, -s)))
    r = 0.017 + 0.013 * max(0.0, -s)
    path.append(p)
    rads.append((r * 1.15, r))
    refs.append((p - cn).normalized())
mb.loft(path, rads, HD, refs, seg=8, closed=True)

# tudung terlipat di punggung, ada lipatan jahitan di tengah
pouch = [(1.07, 0.1, 0.038), (1.045, 0.125, 0.045), (1.0, 0.138, 0.047), (0.95, 0.134, 0.044), (0.9, 0.114, 0.038), (0.862, 0.075, 0.028), (0.838, 0.03, 0.014)]
cs = []
for z, rx, ry in pouch:
    y, _, d = torso_at(min(z, 1.063))
    cs.append(Vector((BX, y - d + 0.012, z)))
seam = lambda a: 1 - 0.04 * math.exp(-((a - PI / 2) / 0.22) ** 2)
mb.loft(cs, [(rx, ry) for z, rx, ry in pouch], HD, SIDE, seg=12, pw=2.2, mods=[seam] * len(pouch))

# kantong depan (kanguru), mengikuti lengkung perut
pz = 0.655
y0, rx0, ry0 = torso_at(pz)
ya, _, rya = torso_at(pz + 0.06)
yb, _, ryb = torso_at(pz - 0.06)
lean = math.atan2((ya + rya) - (yb + ryb), 0.12)
cs, rs = [], []
for x in (-0.122, -0.118, -0.1, -0.05, 0.0, 0.05, 0.1, 0.118, 0.122):
    q = min(abs(x) / rx0, 0.999)
    cs.append(Vector((BX + x, y0 + ry0 * (1 - q ** 2.4) ** (1 / 2.4) - 0.002, pz)))
    rs.append((0.05 if abs(x) > 0.115 else 0.062, 0.004 if abs(x) > 0.12 else 0.007))
mb.loft(cs, rs, HD, Vector((0, math.sin(lean), math.cos(lean))), seg=8, pw=4)

# tali hoodie keluar dari kerah depan
for s in (-1, 1):
    a, b = Vector((BX + s * 0.03, -0.503, 1.04)), Vector((BX + s * 0.036, -0.508, 0.86))
    mb.loft([a.lerp(b, t) + Vector((0, 0.005 * math.sin(PI * t), 0)) for t in (0.0, 0.25, 0.5, 0.75, 1.0)], [(0.0028, 0.0028)] * 5, M["sole"], SIDE, seg=5)
    mb.loft([b - UP * 0.002, b - UP * 0.022], [(0.0036, 0.0036)] * 2, M["sole"], SIDE, seg=6)
torso = mb.done("Programmer_Torso", prog, TORSO_PIV, HIP, tile=0.16)

# kepala, leher, hidung (kulit sawo matang)
mb = MB()
mb.blob((0, 0, 0), lambda p: hw(head_pt(p)), SK, seg=16, rings=10)
nk = [Vector((BX, -0.603, 0.99)), Vector((BX, -0.598, 1.03)), Vector((BX, -0.59, 1.07)), Vector((BX, -0.58, 1.11))]
mb.loft(nk, [(0.051, 0.056), (0.05, 0.055), (0.049, 0.054), (0.047, 0.05)], SK, SIDE, seg=12)
nose = [hw(p) for p in ((0, 0.08, 0.014), (-0.011, 0.082, -0.03), (0.011, 0.082, -0.03), (0, 0.103, -0.025), (0, 0.087, -0.036))]
mb.poly(nose, [(0, 3, 2), (0, 1, 3), (1, 4, 3), (4, 2, 3)], SK)
head = mb.done("Programmer_Head", torso, HEAD_PIV, TORSO_PIV)
empty("Programmer_HeadTarget", tuple(HEAD_C - HEAD_PIV), head)

# rambut pendek gelap (garis rambut: dahi tinggi, tengkuk rendah) + alis + mata
mb = MB()
rows = []
for k in range(-1, 6):
    row = []
    for i in range(20):
        ph = 2 * PI * i / 20  # 0 = depan
        e0 = math.asin(0.045 + 0.395 * math.cos(ph))
        e = e0 + (PI / 2 - e0) * max(k, 0) / 6
        p = Vector((math.sin(ph) * math.cos(e), math.cos(ph) * math.cos(e), math.sin(e)))
        g = 0.995 if k < 0 else 1.06 + 0.025 * k / 6 + (prng.uniform(-0.009, 0.009) if k > 0 else 0.0)
        row.append(mb.bm.verts.new(hw(head_pt(p) * g)))
    rows.append(row)
crown = mb.bm.verts.new(hw(head_pt(Vector((0, 0, 1))) * 1.085))
hi = mb.mi(HR)
for a, b in zip(rows, rows[1:]):
    for i in range(20):
        f = mb.bm.faces.new((a[i], b[i], b[(i + 1) % 20], a[(i + 1) % 20]))
        f.material_index = hi  # rata (flat) supaya terlihat seperti potongan rambut, bukan helm
for i in range(20):
    mb.bm.faces.new((rows[-1][i], crown, rows[-1][(i + 1) % 20])).material_index = hi
for s in (-1, 1):
    mb.blob(hw((s * 0.03, 0.0752, 0.0)), lambda p: RH @ Vector((p.x * 0.0095, p.y * 0.004, p.z * 0.0058)), HR, seg=8, rings=5)
    mb.box((0.026, 0.006, 0.0055), hw((s * 0.031, 0.079, 0.022)), HR, RH @ Matrix.Rotation(s * 0.12, 3, "Y"))
mb.done("Programmer_Hair", head, HEAD_C, HEAD_PIV)

# headphone di kepala (nama lama dipertahankan) + cincin aksen hijau
hp = group("Headphones", head)
hp.location = HEAD_C - HEAD_PIV
HX, HY, HZ = RH @ SIDE, RH @ Vector((0, 1, 0)), RH @ UP
EAR = Vector((0, -0.008, -0.012))  # pusat telinga (lokal kepala)
for k, s in enumerate((-1, 1)):
    mb = MB()
    mb.loft([hw(EAR + Vector((s * x, 0, 0))) for x in (0.071, 0.077, 0.086, 0.091)],
            [(0.036, 0.03), (0.043, 0.036), (0.044, 0.037), (0.039, 0.032)], M["cushion"], HZ, seg=14, pw=2.2)
    mb.done(f"Headphones_Cushion_{k + 1}", hp, hw(EAR + Vector((s * 0.08, 0, 0))), HEAD_C)
    mb = MB()
    mb.loft([hw(EAR + Vector((s * x, 0, 0))) for x in (0.089, 0.093, 0.11, 0.1165, 0.1185)],
            [(0.042, 0.035), (0.0475, 0.0395), (0.0465, 0.0385), (0.042, 0.034), (0.034, 0.027)], M["headset"], HZ, seg=16, pw=2.3)
    mb.done(f"Headphones_Cup_{k + 1}", hp, hw(EAR + Vector((s * 0.104, 0, 0))), HEAD_C)
    mb = MB()
    cc = EAR + Vector((s * 0.1188, 0, 0))
    ring = [cc + Vector((0, 0.029 * math.sin(2 * PI * i / 16), 0.036 * math.cos(2 * PI * i / 16))) for i in range(16)]
    mb.loft([hw(p) for p in ring], [(0.0028, 0.0028)] * 16, M["accent"], [RH @ (p - cc).normalized() for p in ring], seg=4, closed=True)
    mb.done(f"Headphones_Accent_{k + 1}", hp, hw(cc), HEAD_C)
mb = MB()
BT = math.radians(76)
band = [Vector((math.sin(t) * 0.0905 + math.sin(t) ** 5 * 0.017, -0.008, math.cos(t) * 0.13)) for t in (BT * (i / 6 - 1) for i in range(13))]
mb.loft([hw(p) for p in band], [(0.0135, 0.0045)] * len(band), M["headset"], HY, seg=8, pw=4)
for s in (-1, 1):
    yk = [EAR + Vector((s * 0.1035, 0.047 * math.sin(th), 0.052 * math.cos(th))) for th in (math.radians(-95 + 23.75 * i) for i in range(9))]
    mb.loft([hw(p) for p in yk], [(0.0042, 0.0042)] * 9, M["headset"], HX, seg=6)
    for e in (-1, 1):
        pa = EAR + Vector((s * 0.1035, e * 0.0468, -0.0045))
        mb.loft([hw(pa), hw(pa + Vector((0, -e * 0.011, 0.0045)))], [(0.0035, 0.0035)] * 2, M["headset"], HX, seg=6)
mb.done("Headphones_Band", hp, HEAD_C, HEAD_C)

# lengan: bahu -> siku (ik) -> pergelangan di depan keyboard
SL, SR = Vector((BX - 0.168, -0.62, 0.965)), Vector((BX + 0.168, -0.62, 0.965))
WL, WR = Vector((-0.145, -0.233, 0.8)), Vector((0.0, -0.238, 0.8))
KL, KR = Vector((-0.118, -0.14, 0.818)), Vector((-0.012, -0.14, 0.818))  # tengah buku jari
EL = ik(SL, WL, 0.282, 0.255, Vector((-1, -0.3, -1)))
ER = ik(SR, WR, 0.282, 0.255, Vector((1, -0.3, -1)))
KEY_TOP = cap_z + 0.0045
row_x = lambda col: KB_X - 7.5 * U + col * U  # x tengah tombol di kolom tertentu
UPPER = [(-0.16, 0.022), (-0.1, 0.038), (0.0, 0.049), (0.12, 0.053), (0.45, 0.054), (0.8, 0.051), (1.0, 0.049), (1.08, 0.043), (1.13, 0.026)]
LOWER = [(-0.12, 0.034), (-0.04, 0.046), (0.05, 0.05), (0.3, 0.05), (0.62, 0.046), (0.76, 0.044), (0.84, 0.036)]
CUFF = [(0.835, 0.0365), (0.855, 0.039), (0.99, 0.038), (1.015, 0.031)]
rib2 = lambda a: 1 + 0.04 * math.cos(8 * a)

def hand(mb, side, W, Kc):
    # telapak, 4 jari menekuk ke baris home (kiri ASDF, kanan JKL;), ibu jari di spasi
    f = (Kc - W).normalized()
    r = f.cross(UP).normalized()
    n = r.cross(f)
    inner = r * -side  # arah ibu jari
    L = (Kc - W).length
    st = [(-0.026, 0.021, 0.015), (0.0, 0.025, 0.016), (0.33 * L, 0.035, 0.0165), (0.8 * L, 0.04, 0.0145), (L, 0.039, 0.0125), (L + 0.007, 0.033, 0.0085)]
    mb.loft([W + f * d - n * 0.002 for d, w, h in st], [(w, h) for d, w, h in st], SK, r, seg=10, pw=2.6)
    cols = (5.25, 4.25, 3.25, 2.25) if side < 0 else (8.25, 9.25, 10.25, 11.25)
    fingers = zip((0.026, 0.009, -0.009, -0.025), ((0.042, 0.035), (0.046, 0.037), (0.043, 0.034), (0.035, 0.029)), (0.0078, 0.008, 0.0075, 0.0065), cols)
    for o, (lp, ld), rr, col in fingers:
        kn = Kc + inner * o + n * 0.002 - f * (0.006 if o < -0.02 else 0.0)
        tip = Vector((row_x(col), KB_Y, KEY_TOP + rr * 0.85))
        mid = ik(kn, tip, lp, ld, n + f * 0.6)
        dd = (tip - mid).normalized()
        mb.loft([kn - (mid - kn).normalized() * 0.008, kn, mid, tip, tip + dd * 0.0055],
                [(rr, rr), (rr, rr), (rr * 0.95, rr * 0.95), (rr * 0.86, rr * 0.86), (rr * 0.45, rr * 0.45)], SK, r, seg=6)
    th = Vector((-0.09 if side < 0 else -0.046, KB_Y - 2 * U - 0.008, KEY_TOP + 0.008))
    b = W + f * 0.04 + inner * 0.02 - n * 0.006
    mid = ik(b, th, 0.045, 0.038, inner + n * 0.8)
    dd = (th - mid).normalized()
    mb.loft([b - (mid - b).normalized() * 0.01, b, mid, th, th + dd * 0.006],
            [(0.0105, 0.0095), (0.0098, 0.009), (0.0088, 0.0082), (0.0078, 0.0074), (0.004, 0.004)], SK, n, seg=6)

for side, S_, E_, W_, K_ in ((-1, SL, EL, WL, KL), (1, SR, ER, WR, KR)):
    tag = "L" if side < 0 else "R"
    mb = MB()
    limb(mb, S_, E_, UPPER, HD)
    up_o = mb.done(f"Programmer_Arm{tag}_Upper", torso, S_, TORSO_PIV, tile=0.16)
    mb = MB()
    limb(mb, E_, W_, LOWER, HD)
    limb(mb, E_, W_, CUFF, HD, seg=16, ell=0.95, mods=[None, rib2, rib2, None])
    lo_o = mb.done(f"Programmer_Arm{tag}_Lower", up_o, E_, S_, tile=0.16)
    mb = MB()
    hand(mb, side, W_, K_)
    mb.done(f"Programmer_Hand{tag}", lo_o, W_, E_)

# kaki: panggul di dudukan, paha ke depan, betis turun ke lantai, sepatu kets
def shoe(mb, A, s):
    fw = Vector((s * 0.08, 1, 0)).normalized()
    base = Vector((A.x, A.y, 0))
    st = [(-0.07, 0.03, 0.032, 0.05), (-0.058, 0.04, 0.045, 0.055), (0.0, 0.045, 0.05, 0.058), (0.08, 0.048, 0.036, 0.045),
          (0.155, 0.045, 0.028, 0.037), (0.19, 0.036, 0.021, 0.031), (0.203, 0.02, 0.012, 0.027)]
    mb.loft([base + fw * d + UP * zc for d, w, h, zc in st], [(h, w) for d, w, h, zc in st], M["shoe"], UP, seg=8, pw=2.5)
    st = [(-0.074, 0.03), (-0.066, 0.042), (0.0, 0.05), (0.08, 0.053), (0.16, 0.05), (0.198, 0.038), (0.21, 0.022)]
    mb.loft([base + fw * d + UP * 0.011 for d, w in st], [(0.011, w) for d, w in st], M["sole"], UP, seg=8, pw=4)

mb = MB()
PT = M["pants"]
mb.blob((BX, -0.727, 0.505), lambda p: Vector((p.x * 0.17, p.y * 0.13, p.z * 0.06)), PT, seg=10, rings=6)
for s in (-1, 1):
    h = Vector((BX + s * 0.09, -0.72, 0.53))
    kn = Vector((BX + s * 0.115, -0.29, 0.52))
    an = Vector((BX + s * 0.13, -0.225, 0.095))
    limb(mb, h, kn, [(-0.02, 0.07), (0.1, 0.078), (0.4, 0.07), (0.75, 0.062), (1.0, 0.058), (1.07, 0.052), (1.12, 0.03)], PT, seg=8, ell=0.88)
    limb(mb, kn, an, [(-0.06, 0.05), (0.0, 0.056), (0.25, 0.054), (0.6, 0.047), (0.9, 0.044), (1.0, 0.045), (1.02, 0.04)], PT, seg=8, ell=1.0)
    shoe(mb, an, s)
mb.done("Programmer_Legs", prog, HIP, HIP, tile=0.16)

# catatan di log build: jumlah segitiga + posisi penting (koordinat three.js)
def three(v):
    return f"({v.x:.3f}, {v.z:.3f}, {-v.y:.3f})"
ntri = lambda objs: sum(len(p.vertices) - 2 for o in objs for p in o.data.polygons)
fig = [o for o in SCENE.objects if o.type == "MESH" and o.name.startswith(("Programmer", "Headphones"))]
print("SOSOK:", len(fig), "objek,", ntri(fig), "segitiga | KURSI:", ntri([o for o in SCENE.objects if o.type == "MESH" and o.name.startswith("Chair")]), "segitiga")
print("THREE HeadTarget", three(HEAD_C), "| akar", three(HIP), "| dudukan", three(Vector((BX, CH_Y, SEAT))),
      "| pergelangan L", three(WL), "R", three(WR), "| buku jari L", three(KL), "R", three(KR), "| siku L", three(EL), "R", three(ER))
for E_, W_ in ((EL, WL), (ER, WR)):
    t = (-0.275 - E_.y) / (W_.y - E_.y)  # lengan bawah melewati tepi meja
    print("celah lengan bawah di atas tepi meja (m):", round(E_.z + (W_.z - E_.z) * t - 0.042 - TOP, 4))

# meshopt memindah titik putar node mesh daun ke tengah mesh, jadi pivot tangan & kaki dibuat empty
for nm in ("Programmer_HandL", "Programmer_HandR", "Programmer_Legs"):
    ob = bpy.data.objects[nm]
    ob.name = nm + "_Mesh"
    em = bpy.data.objects.new(nm, None)
    em.empty_display_size = 0.04
    ob.users_collection[0].objects.link(em)
    em.parent, em.location = ob.parent, ob.location.copy()
    ob.parent, ob.location = em, (0.0, 0.0, 0.0)


# ---------- posisi kamera tiap bagian ----------
cams = group("Cameras")
def cam(name, pos, target):
    empty(f"Cam_{name}", pos, cams)
    empty(f"Cam_{name}_Target", target, cams)

kb_c = (KB_X, KB_Y, TOP + 0.03)
scr_c = (0, MON_Y - 0.0131, MON_Z + 0.004)
cam("Hero", (-0.3, -3.1, 1.8), (-0.3, 0.3, 1.2))
cam("About", (CB.x, -0.42, 1.6), (CB.x, WALL_Y, CB.z))
cam("Origin", (-1.38, -0.75, 1.42), (-1.38, WALL_Y, 1.42))
cam("Skills", (kb_c[0], kb_c[1] - 0.4, kb_c[2] + 0.3), kb_c)
cam("Projects", (scr_c[0], scr_c[1] - 0.6, scr_c[2]), scr_c)
cam("Contact", (PH.x, PH.y - 0.2, PH.z + 0.26), (PH.x, PH.y + 0.01, PH.z))


# ---------- ekspor ----------
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=False,
    export_apply=True,
    export_yup=True,
    export_cameras=False,
    export_lights=False,
    export_image_format="WEBP",
    export_image_quality=80,
)
print("EKSPOR OK:", OUT)


# ---------- gambar pratinjau (opsional) ----------
if PREVIEW:
    # file utama = Cam_Hero; tambahan _bahu (di atas bahu kanan, ke layar & keyboard)
    base, ext = os.path.splitext(PREVIEW)
    cd = bpy.data.cameras.new("PreviewCam")
    cd.sensor_fit = "VERTICAL"
    co = bpy.data.objects.new("PreviewCam", cd)
    SCENE.collection.objects.link(co)
    co.rotation_mode = "QUATERNION"
    SCENE.camera = co
    SCENE.render.engine = "BLENDER_WORKBENCH"
    SCENE.display.shading.light = "STUDIO"
    SCENE.display.shading.color_type = "MATERIAL"
    SCENE.display.shading.show_shadows = True
    SCENE.render.resolution_x, SCENE.render.resolution_y = 1280, 720
    hero, tgt = bpy.data.objects["Cam_Hero"], bpy.data.objects["Cam_Hero_Target"]
    views = [
        ("", hero.location.copy(), tgt.location.copy(), 40),               # fov sama dengan kamera web
        ("_bahu", SR + Vector((0.16, -0.36, 0.36)), Vector((-0.02, 0.08, 1.0)), 40),
    ]
    for suf, pos, look, fov in views:
        cd.lens = cd.sensor_height / 2 / math.tan(math.radians(fov) / 2)
        co.location = pos
        co.rotation_quaternion = look_quat(look - pos)
        SCENE.render.filepath = base + suf + ext
        bpy.ops.render.render(write_still=True)
        print("PRATINJAU OK:", SCENE.render.filepath)
