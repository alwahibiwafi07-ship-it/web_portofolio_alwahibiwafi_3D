# bikin scene meja kerja programmer, lalu ekspor ke glb
# jalankan: D:\blender.exe -b --factory-startup --python scripts/blender/build_desk.py -- <file.glb> [preview.png]
# satuan meter, sumbu Z ke atas (pas ekspor otomatis jadi Y ke atas)
import bpy, bmesh, math, os, random, sys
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


# ---------- material ----------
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
    "chair": mat("ChairFabric", "#262a31", 0.9),
    "headset": mat("Headphones", "#1f2228", 0.45),
    "cushion": mat("HeadphoneCushion", "#3a3f48", 0.9),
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

# kursi, cukup kelihatan sebagian
chair = group("Chair")
crot = (0, 0, 0.5)
cx, cy = 0.62, -0.78
cyl("Chair_Base", 0.28, 0.28, 0.03, (cx, cy, 0.07), M["metal"], chair, seg=5, bv=0.005)
cyl("Chair_Post", 0.025, 0.025, 0.36, (cx, cy, 0.27), M["metal"], chair, seg=12)
box("Chair_Seat", (0.48, 0.46, 0.07), (cx, cy, 0.48), M["chair"], chair, rot=crot, bv=0.025, seg=3)
off = Matrix.Rotation(0.5, 3, "Z") @ Vector((0, -0.24, 0))
box("Chair_Back", (0.46, 0.06, 0.5), (cx + off.x, cy + off.y, 0.8), M["chair"], chair, rot=(-0.12, 0, 0.5), bv=0.025, seg=3)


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
hp = group("Headphones")
HC = Vector((0.62, 0.02, TOP))
for i, sx in enumerate((-1, 1)):
    p = HC + Vector((sx * 0.085, 0, 0))
    cyl(f"Headphones_Cup_{i + 1}", 0.042, 0.042, 0.028, p, M["headset"], hp, base_at_origin=True, bv=0.006)
    cyl(f"Headphones_Cushion_{i + 1}", 0.036, 0.036, 0.006, p + Vector((0, 0, 0.028)), M["cushion"], hp, seg=20)
band = [(HC.x - 0.085 * math.cos(a), HC.y + 0.085 * math.sin(a) + 0.02 * math.sin(a), TOP + 0.014) for a in [PI * i / 16 for i in range(17)]]
tube("Headphones_Band", band, 0.008, M["headset"], hp)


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
)
print("EKSPOR OK:", OUT)


# ---------- gambar pratinjau (opsional) ----------
if PREVIEW:
    cd = bpy.data.cameras.new("PreviewCam")
    cd.lens = 32
    co = bpy.data.objects.new("PreviewCam", cd)
    SCENE.collection.objects.link(co)
    hero, tgt = bpy.data.objects["Cam_Hero"], bpy.data.objects["Cam_Hero_Target"]
    co.location = hero.location
    co.rotation_mode = "QUATERNION"
    co.rotation_quaternion = look_quat(tgt.location - hero.location)
    SCENE.camera = co
    SCENE.render.engine = "BLENDER_WORKBENCH"
    SCENE.display.shading.light = "STUDIO"
    SCENE.display.shading.color_type = "MATERIAL"
    SCENE.display.shading.show_shadows = True
    SCENE.render.resolution_x, SCENE.render.resolution_y = 1280, 720
    SCENE.render.filepath = PREVIEW
    bpy.ops.render.render(write_still=True)
    print("PRATINJAU OK:", PREVIEW)
