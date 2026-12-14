# alat bantu bersama untuk dunia proyek (dipakai build_world_*.py)
# koordinat blender: x kanan, y ke belakang (depan menara = -y), z atas
import bpy, bmesh, math
import numpy as np
from mathutils import Vector, Matrix, Euler

PI = math.pi
SCENE = bpy.context.scene


def lin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def tint(c):
    return lin(c) if isinstance(c, str) else tuple(c[:3])


def link(o):
    SCENE.collection.objects.link(o)
    return o


def clear():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


def rotm(rz=0.0, rx=0.0, ry=0.0):
    return Euler((rx, ry, rz), "XYZ").to_matrix()


def align(d):
    # matriks yang memutar sumbu +z ke arah d
    return Vector(d).normalized().to_track_quat("Z", "Y").to_matrix()


def look_quat(d):
    return Vector(d).normalized().to_track_quat("-Z", "Y")


# ---------- material ----------
MATS, TEXM = {}, {}

def material(name, base="#ffffff", rough=0.7, metal=0.0, tex=None, vcol=True, emit=None, strength=1.0,
             alpha=None, two_side=False):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    sock = lambda socks, ident: next(s for s in socks if s.identifier == ident)
    b = nt.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*lin(base), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    src = None
    if tex:
        tx = nt.nodes.new("ShaderNodeTexImage")
        tx.image = tex[0]
        src = tx.outputs["Color"]
        TEXM[name] = tex[1]
    if vcol:
        vc = nt.nodes.new("ShaderNodeVertexColor")
        vc.layer_name = "Col"
        if src is None:
            src = vc.outputs["Color"]
        else:
            mx = nt.nodes.new("ShaderNodeMix")
            mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
            sock(mx.inputs, "Factor_Float").default_value = 1.0
            nt.links.new(src, sock(mx.inputs, "A_Color"))
            nt.links.new(vc.outputs["Color"], sock(mx.inputs, "B_Color"))
            src = sock(mx.outputs, "Result_Color")
    if src is not None:
        nt.links.new(src, b.inputs["Base Color"])
    if emit:
        b.inputs["Emission Color"].default_value = (*lin(emit), 1)
        b.inputs["Emission Strength"].default_value = strength
    if alpha is not None:
        b.inputs["Alpha"].default_value = alpha
        for k, v in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(m, k, v)
            except Exception:
                pass
    m.use_backface_culling = not two_side
    m.diffuse_color = (*lin(base), 1)
    MATS[name] = m
    return m


# ---------- pembangun mesh ----------
def _faces(verts):
    return list({f for v in verts for f in v.link_faces})


def _xf(verts, size=None, rot=None, loc=None):
    for v in verts:
        p = v.co.copy()
        if size is not None:
            p = Vector((p.x * size[0], p.y * size[1], p.z * size[2]))
        if rot is not None:
            p = rot @ p
        if loc is not None:
            p = p + Vector(loc)
        v.co = p


def ibeam_prof(h, w, tf=None, tw=None):
    tf, tw = tf or h * 0.13, tw or h * 0.09
    a, b = w / 2, h / 2
    return [(-a, -b), (a, -b), (a, -b + tf), (tw / 2, -b + tf), (tw / 2, b - tf), (a, b - tf), (a, b), (-a, b),
            (-a, b - tf), (-tw / 2, b - tf), (-tw / 2, -b + tf), (-a, -b + tf)]


def round_path(pts, rad=0.5, n=4):
    # sudut polyline dibulatkan (buat pipa)
    pts = [Vector(p) for p in pts]
    out = [pts[0]]
    for i in range(1, len(pts) - 1):
        a, b, c = pts[i - 1], pts[i], pts[i + 1]
        r = min(rad, (a - b).length / 2, (c - b).length / 2)
        p1, p2 = b + (a - b).normalized() * r, b + (c - b).normalized() * r
        for k in range(n + 1):
            t = k / n
            out.append(p1 * (1 - t) ** 2 + b * 2 * t * (1 - t) + p2 * t * t)
    out.append(pts[-1])
    return out


class MB:
    # satu objek mesh, boleh banyak material; warna vertex "Col" = tint (nanti x AO)
    def __init__(self, vcol=True):
        self.bm = bmesh.new()
        self.uv = self.bm.loops.layers.uv.new("UVMap")
        self.col = self.bm.loops.layers.float_color.new("Col") if vcol else None
        self.mats = []

    def mi(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def fin(self, faces, m, c="#ffffff", uv=1.0, sm=False):
        idx = self.mi(m)
        k = 1.0 / max(TEXM.get(m.name, 1.0), 0.05)
        col = (*(min(1.0, x * k) for x in tint(c)), 1.0)
        for f in faces:
            f.material_index, f.smooth = idx, sm
            if self.col is not None:
                for lp in f.loops:
                    lp[self.col] = col
            if uv == "keep":
                continue
            tu, tv, ou, ov = (uv, uv, 0, 0) if isinstance(uv, (int, float)) else uv
            f.normal_update()
            ax = max(range(3), key=lambda i: abs(f.normal[i]))
            a, b = ((1, 2), (0, 2), (0, 1))[ax]
            for lp in f.loops:
                lp[self.uv].uv = ((lp.vert.co[a] - ou) / tu, (lp.vert.co[b] - ov) / tv)
        return faces

    def _sides(self, fs, axis, sm):
        # sisi halus, tutup datar dengan tepi tajam
        for f in fs:
            f.normal_update()
            cap = abs(f.normal.dot(axis)) > 0.9
            f.smooth = sm and not cap
            if cap:
                for e in f.edges:
                    e.smooth = False

    def box(self, c, s, m, col="#ffffff", rot=None, uv=1.0, bev=0.0):
        g = bmesh.ops.create_cube(self.bm, size=1.0)
        _xf(g["verts"], s, rot, c)
        fs = _faces(g["verts"])
        if bev:
            # tepi dipotong miring (chamfer) khusus kotak ini
            es = list({e for f in fs for e in f.edges})
            r = bmesh.ops.bevel(self.bm, geom=es + list(g["verts"]), offset=min(bev, min(s) * 0.45), segments=1,
                                affect="EDGES", profile=0.5, clamp_overlap=True)
            fs = list({f for f in fs if f.is_valid} | set(r["faces"]))
        return self.fin(fs, m, col, uv)

    def cyl(self, c, r1, r2, h, m, col="#ffffff", seg=16, rot=None, caps=True, base=False, uv=1.0, sm=True):
        g = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
        if base:
            bmesh.ops.translate(self.bm, vec=(0, 0, h / 2), verts=g["verts"])
        _xf(g["verts"], None, rot, c)
        fs = self.fin(_faces(g["verts"]), m, col, uv)
        self._sides(fs, (rot or Matrix.Identity(3)) @ Vector((0, 0, 1)), sm)
        return fs

    def sphere(self, c, r, m, col="#ffffff", seg=12, rings=8, scale=(1, 1, 1), rot=None, sm=True, uv=1.0):
        g = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0)
        _xf(g["verts"], (r * scale[0], r * scale[1], r * scale[2]), rot, c)
        return self.fin(_faces(g["verts"]), m, col, uv, sm)

    def ico(self, c, r, m, col="#ffffff", sub=1, scale=(1, 1, 1), rot=None, sm=False, uv=1.0, jitter=0.0, rng=None):
        g = bmesh.ops.create_icosphere(self.bm, subdivisions=sub, radius=1.0)
        if jitter and rng:
            for v in g["verts"]:
                v.co *= 1 + rng.uniform(-jitter, jitter)
        _xf(g["verts"], (r * scale[0], r * scale[1], r * scale[2]), rot, c)
        return self.fin(_faces(g["verts"]), m, col, uv, sm)

    def torus(self, c, R, r, m, col="#ffffff", su=24, sv=8, rot=None, sm=True):
        rot = rot or Matrix.Identity(3)
        V = [[self.bm.verts.new(Vector(c) + rot @ Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
              for b in (2 * PI * j / sv for j in range(sv))] for a in (2 * PI * i / su for i in range(su))]
        fs = [self.bm.faces.new((V[i][j], V[(i + 1) % su][j], V[(i + 1) % su][(j + 1) % sv], V[i][(j + 1) % sv]))
              for i in range(su) for j in range(sv)]
        return self.fin(fs, m, col, 1.0, sm)

    def extrude(self, prof, p0, p1, m, col="#ffffff", up=(0, 0, 1), uv=1.0):
        p0, p1 = Vector(p0), Vector(p1)
        t = (p1 - p0).normalized()
        upv = Vector(up)
        if abs(upv.dot(t)) > 0.95:
            upv = Vector((0, 1, 0)) if abs(t.y) < 0.95 else Vector((1, 0, 0))
        v = (upv - t * upv.dot(t)).normalized()
        u = v.cross(t)
        n = len(prof)
        A = [self.bm.verts.new(p0 + u * x + v * y) for x, y in prof]
        B = [self.bm.verts.new(p1 + u * x + v * y) for x, y in prof]
        fs = [self.bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i])) for i in range(n)]
        fs += [self.bm.faces.new(list(reversed(A))), self.bm.faces.new(B)]
        bmesh.ops.recalc_face_normals(self.bm, faces=fs)
        return self.fin(fs, m, col, uv)

    def ibeam(self, p0, p1, h, w, m, col="#ffffff", up=(0, 0, 1)):
        return self.extrude(ibeam_prof(h, w), p0, p1, m, col, up)

    def bar(self, p0, p1, w, h, m, col="#ffffff", up=(0, 0, 1), uv=1.0):
        a, b = w / 2, h / 2
        return self.extrude([(-a, -b), (a, -b), (a, b), (-a, b)], p0, p1, m, col, up, uv)

    def tube(self, pts, r, m, col="#ffffff", seg=8, uvlen=10.0, caps=True, sm=True, colfn=None):
        # r boleh daftar (jari-jari per titik), colfn(j) = warna ruas ke-j
        pts = [Vector(p) for p in pts]
        n = len(pts)
        rr = list(r) if isinstance(r, (list, tuple)) else [r] * n
        tans = [(pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized() for i in range(n)]
        ref = Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0))
        u = (ref - tans[0] * ref.dot(tans[0])).normalized()
        rings, L = [], [0.0]
        for i, p in enumerate(pts):
            if i:
                u = tans[i - 1].rotation_difference(tans[i]) @ u
                u = (u - tans[i] * u.dot(tans[i])).normalized()
                L.append(L[-1] + (p - pts[i - 1]).length)
            w = tans[i].cross(u)
            rings.append([self.bm.verts.new(p + (u * math.cos(2 * PI * k / seg) + w * math.sin(2 * PI * k / seg)) * rr[i])
                          for k in range(seg)])
        fs, groups = [], {}
        for j in range(n - 1):
            r0, r1 = rings[j], rings[j + 1]
            for k in range(seg):
                k1 = (k + 1) % seg
                f = self.bm.faces.new((r0[k], r0[k1], r1[k1], r1[k]))
                for lp, (a, b) in zip(f.loops, ((k / seg, L[j]), ((k + 1) / seg, L[j]), ((k + 1) / seg, L[j + 1]), (k / seg, L[j + 1]))):
                    lp[self.uv].uv = (a, b / uvlen)
                fs.append(f)
                groups.setdefault(colfn(j) if colfn else col, []).append(f)
        for c, g in groups.items():
            self.fin(g, m, c, "keep", sm)
        if caps:
            cs = [self.bm.faces.new(list(reversed(rings[0]))), self.bm.faces.new(rings[-1])]
            self.fin(cs, m, col, 1.0, False)
            for f in cs:
                for e in f.edges:
                    e.smooth = False
        return fs

    def quad(self, pts, m, col="#ffffff", uvs=None, uv=1.0):
        f = self.bm.faces.new([self.bm.verts.new(Vector(p)) for p in pts])
        if uvs:
            for lp, t in zip(f.loops, uvs):
                lp[self.uv].uv = t
            return self.fin([f], m, col, "keep")
        return self.fin([f], m, col, uv)

    def grid(self, fn, nu, nv, m, col="#ffffff", uvfn=None, colfn=None, sm=False, uv=1.0):
        # permukaan parametrik fn(i, j) -> titik, i 0..nu, j 0..nv
        V = [[self.bm.verts.new(Vector(fn(i, j))) for j in range(nv + 1)] for i in range(nu + 1)]
        groups = {}
        for i in range(nu):
            for j in range(nv):
                f = self.bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
                if uvfn:
                    for lp, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                        lp[self.uv].uv = uvfn(a, b)
                groups.setdefault(colfn(i, j) if colfn else col, []).append(f)
        out = []
        for c, fs in groups.items():
            out += self.fin(fs, m, c, "keep" if uvfn else uv, sm)
        return out, V

    def done(self, name, pivot=(0, 0, 0), parent=None, bevel=0.0, seg=1):
        pv = Vector(pivot)
        for v in self.bm.verts:
            v.co -= pv
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        o = link(bpy.data.objects.new(name, me))
        if parent:
            o.parent = parent
            o.location = pv - parent.location
        else:
            o.location = pv
        if bevel:
            md = o.modifiers.new("Bevel", "BEVEL")
            md.width, md.segments, md.limit_method = bevel, seg, "ANGLE"
            md.angle_limit = math.radians(35)
            md.harden_normals = True
        if "Col" in me.color_attributes:
            try:
                me.color_attributes.active_color = me.color_attributes["Col"]
                me.color_attributes.render_color_index = me.color_attributes.active_color_index
            except Exception:
                pass
        return o


# ---------- potongan menara (efek pembangunan) ----------
LAYERS = [("ui", "L1_UI"), ("database", "L2_DB"), ("backend", "L3_API"), ("frontend", "L4_FE"), ("deploy", "L5_LIVE")]
PIECES, _NUM = [], {}

def empty(name, loc, size=0.5, parent=None):
    e = link(bpy.data.objects.new(name, None))
    e.empty_display_size = size
    e.location = Vector(loc) - (parent.location if parent else Vector())
    if parent:
        e.parent = parent
    return e

def piece(layer, mb, pivot, bevel=0.0, seg=1, children=()):
    # empty bernama Lx_TAG_## (extras layer + build_order) > anak mesh Lx_TAG_##_Mesh
    tag = dict(LAYERS)[layer]
    _NUM[layer] = _NUM.get(layer, 0) + 1
    name = f"{tag}_{_NUM[layer]:02d}"
    e = empty(name, pivot)
    e["layer"] = layer
    PIECES.append(e)
    mb.done(name + "_Mesh", pivot, e, bevel, seg)
    for ch in children:
        ch.location = ch.location - e.location
        ch.parent = e
    return e

def number_pieces():
    k = 1
    for layer, _ in LAYERS:
        for e in PIECES:
            if e["layer"] == layer:
                e["build_order"] = k
                k += 1
    return k - 1


# ---------- prototipe untuk instancing (data mesh dipakai bersama) ----------
PROTOS, INST = [], []

def proto(name, mb, bevel=0.0):
    o = mb.done(name, (0, 0, 0), None, bevel)
    o.location = (9000 + len(PROTOS) * 90, 0, -4000)  # jauh, supaya AO-nya sendiri
    PROTOS.append(o)
    return o

def place(pr, name, loc, rz=0.0, s=1.0):
    INST.append((pr, name, Vector(loc), rz, s))

def realize_instances():
    for pr, name, loc, rz, s in INST:
        o = link(bpy.data.objects.new(name, pr.data))
        o.location, o.rotation_euler = loc, (0, 0, rz)
        o.scale = (s, s, s) if isinstance(s, (int, float)) else s
    for pr in PROTOS:
        bpy.data.objects.remove(pr, do_unlink=True)


# ---------- modifier, AO, ekspor ----------
def apply_mods():
    objs = [o for o in SCENE.objects if o.type == "MESH" and o.modifiers]
    if not objs:
        return
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target="MESH")

def bake_ao(samples=20, dist=1.6, floor=0.36):
    objs = [o for o in SCENE.objects if o.type == "MESH" and "Col" in o.data.color_attributes]
    sc = SCENE
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.device = "CPU"
    if sc.world is None:
        sc.world = bpy.data.worlds.new("World")
    sc.world.light_settings.distance = dist
    for o in objs:
        a = o.data.color_attributes.new("AO", "FLOAT_COLOR", "CORNER")
        o.data.color_attributes.active_color = a
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    sc.render.bake.target = "VERTEX_COLORS"
    ok = True
    try:
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    except Exception as ex:
        ok = False
        print("BAKE AO GAGAL, lanjut tanpa AO:", ex)
    for o in objs:
        me = o.data
        n = len(me.loops)
        ca = me.color_attributes
        if ok and n:
            ao = np.empty(n * 4, np.float32)
            ca["AO"].data.foreach_get("color", ao)
            col = np.empty(n * 4, np.float32)
            ca["Col"].data.foreach_get("color", col)
            ao, col = ao.reshape(-1, 4)[:, 0], col.reshape(-1, 4)
            col[:, :3] *= (floor + (1 - floor) * np.clip(ao, 0, 1))[:, None]
            ca["Col"].data.foreach_set("color", col.ravel())
        ca.remove(ca["AO"])
        ca.active_color = ca["Col"]
    print("AO:", len(objs), "objek", "OK" if ok else "LEWAT")

def export(path):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=False, export_apply=False, export_yup=True,
        export_cameras=False, export_lights=False, export_extras=True,
        export_image_format="WEBP", export_image_quality=78,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True, export_attributes=False)
    print("EKSPOR OK:", path)

def stats():
    # segitiga tersimpan (data unik) vs digambar (dengan instance) + perkiraan draw call
    seen, stored, drawn, calls, inst_calls = set(), 0, 0, 0, 0
    users = {}
    for o in SCENE.objects:
        if o.type == "MESH":
            users.setdefault(o.data.name, []).append(o)
    for nm, objs in users.items():
        me = objs[0].data
        t = sum(len(p.vertices) - 2 for p in me.polygons)
        stored += t
        drawn += t * len(objs)
        k = len({p.material_index for p in me.polygons})
        calls += k if len(objs) == 1 else 0
        inst_calls += k if len(objs) > 1 else 0
    print(f"STAT segitiga tersimpan {stored}, digambar {drawn}, draw call ~{calls + inst_calls} ({inst_calls} instanced)")


# ---------- pratinjau eevee ----------
def sky_world(zenith, mid, horizon, ground, sun_dir, glow, strength=1.0):
    w = bpy.data.worlds.new("Sky")
    SCENE.world = w
    try:
        w.use_nodes = True
    except Exception:
        pass
    nt = w.node_tree
    N = nt.nodes
    tc = N.new("ShaderNodeTexCoord")
    sep = N.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sep.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = -0.08, 0.7
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
    ramp = N.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (*lin(ground), 1)
    els[1].position, els[1].color = 1.0, (*lin(zenith), 1)
    for pos, c in ((0.1, horizon), (0.24, mid)):
        e = els.new(pos)
        e.color = (*lin(c), 1)
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
    dot = N.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    nt.links.new(tc.outputs["Generated"], dot.inputs[0])
    dot.inputs[1].default_value = Vector(sun_dir).normalized()
    pw = N.new("ShaderNodeMath")
    pw.operation, pw.use_clamp = "POWER", True
    mx0 = N.new("ShaderNodeMath")
    mx0.operation = "MAXIMUM"
    nt.links.new(dot.outputs["Value"], mx0.inputs[0])
    mx0.inputs[1].default_value = 0.0
    nt.links.new(mx0.outputs[0], pw.inputs[0])
    pw.inputs[1].default_value = 6.0
    add = N.new("ShaderNodeMix")
    add.data_type, add.blend_type = "RGBA", "ADD"
    sock = lambda socks, ident: next(s for s in socks if s.identifier == ident)
    nt.links.new(pw.outputs[0], sock(add.inputs, "Factor_Float"))
    nt.links.new(ramp.outputs["Color"], sock(add.inputs, "A_Color"))
    sock(add.inputs, "B_Color").default_value = (*lin(glow), 1)
    bg = N.get("Background") or N.new("ShaderNodeBackground")
    nt.links.new(sock(add.outputs, "Result_Color"), bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    out = N.get("World Output") or N.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs[0], out.inputs["Surface"])

def sun(name, direction, color, energy, angle=2.0):
    ld = bpy.data.lights.new(name, "SUN")
    ld.color, ld.energy, ld.angle = lin(color), energy, math.radians(angle)
    o = link(bpy.data.objects.new(name, ld))
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = look_quat(direction)
    return o

def render_views(views, base, res=(1280, 720), samples=24):
    sc = SCENE
    sc.render.engine = "BLENDER_EEVEE"
    sc.eevee.taa_render_samples = samples
    sc.eevee.use_shadows = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.image_settings.file_format = "PNG"
    cd = bpy.data.cameras.new("PreviewCam")
    cd.sensor_fit = "VERTICAL"
    cd.clip_end = 3000
    co = link(bpy.data.objects.new("PreviewCam", cd))
    co.rotation_mode = "QUATERNION"
    sc.camera = co
    for suf, pos, look, fov in views:
        cd.lens = cd.sensor_height / 2 / math.tan(math.radians(fov) / 2)
        co.location = Vector(pos)
        co.rotation_quaternion = look_quat(Vector(look) - Vector(pos))
        sc.render.filepath = base + suf + ".png"
        bpy.ops.render.render(write_still=True)
        print("PRATINJAU OK:", sc.render.filepath)
