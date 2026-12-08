import gsap from 'gsap'
import { AdditiveBlending, Box3, InstancedMesh, Material, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type LineSegments } from 'three'
import { applyBuildReveal, applyRevealShadow, createBlueprintLines, createReveal, disposeBlueprintLines, type RevealHandle } from '../shaders/buildReveal'
import { layerRange, LAYERS } from '../scene/journey'
import { rng, seedOf } from '../scene/worlds/shared'
import { layerIndexOfNode, type ParsedWorld, type Piece } from './parseWorld'

//efek pembangunan satu dunia: satu timeline GSAP (paused) yang digerakkan progres lokal dunia lewat update(local)
//fly   = potongan terbang dari posisi berserakan ke posisi akhir (wire -> padat)
//sweep = potongan diam di tempat, bidang potong naik dari bawah (HP / reduced motion)

export type BuildMode = 'fly' | 'sweep'

type Flat = { piece: Piece; basePos: Vector3; baseQuat: Quaternion; baseScale: Vector3; offPos: Vector3; offQuat: Quaternion }
type Inst = {
    piece: Piece
    mesh: InstancedMesh
    n: number
    pos: Float32Array
    quat: Float32Array
    scl: Float32Array
    offPos: Float32Array
    offQuat: Float32Array
}
type Emit = { mat: MeshStandardMaterial; base: number; layer: number }
type Fade = { mat: Material & { opacity: number }; base: number; layer: number }

export type WorldBuild = {
    update(local: number): void
    //0..1 per lapisan (terakhir dihitung)
    readonly built: number[]
    //0..1 lampu deploy menyala (untuk lampu titik suar)
    readonly deployLit: number
    dispose(): void
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (v: number) => {
    const x = clamp01(v)
    return x * x * (3 - 2 * x)
}
const backOut = gsap.parseEase('back.out(1.4)') as (t: number) => number

const STAGGER = 0.55 //bagian awal progres lapisan untuk jeda antar potongan

export function createWorldBuild(world: ParsedWorld, mode: BuildMode): WorldBuild {
    world.root.updateWorldMatrix(true, true)
    const handles: RevealHandle[] = []
    const flats: Flat[][] = LAYERS.map(() => [])
    const insts: Inst[][] = LAYERS.map(() => [])
    const emits: Emit[] = []
    const fades: Fade[] = []
    const lines: LineSegments[] = []
    const clones: Material[] = []
    const matCache = new Map<string, Material>()
    const built = LAYERS.map(() => 0)
    const last = LAYERS.map(() => -1)
    let deployLit = 0

    //satu handle reveal per lapisan, rentang y dari kotak pembatas potongan lapisan itu
    const box = new Box3()
    LAYERS.forEach((_, li) => {
        box.makeEmpty()
        for (const p of world.layers[li]) box.expandByObject(p.node, true)
        const h = createReveal({ yMin: box.isEmpty() ? 0 : box.min.y, yMax: box.isEmpty() ? 30 : box.max.y, grid: 1, gridWidth: 1.4, edgeWidth: 0.9 })
        handles.push(h)
    })

    const prepMesh = (mesh: Mesh, li: number, inLayer: boolean) => {
        const h = handles[li < 0 ? 0 : li]
        const src = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        let revealed = false
        const next = src.map((m) => {
            const isEmit = m.name.startsWith('Emit_')
            const lampLike = m.name === 'Emit_Lamp' || m.name === 'Emit_Beacon'
            //benda lingkungan: hanya lampu yang ikut menyala, sisanya biarkan
            if (!inLayer && !(isEmit && lampLike)) return m
            const key = `${li}|${m.uuid}`
            let c = matCache.get(key)
            if (!c) {
                c = m.clone()
                clones.push(c)
                matCache.set(key, c)
                const std = c as MeshStandardMaterial
                if (inLayer && std.isMeshStandardMaterial) applyBuildReveal(std, h)
                if (isEmit && std.isMeshStandardMaterial) emits.push({ mat: std, base: std.emissiveIntensity, layer: lampLike ? 4 : li })
                const t = c as Material & { opacity: number }
                if (c.transparent && c.blending === AdditiveBlending) fades.push({ mat: t, base: t.opacity, layer: li < 0 ? 4 : li })
            }
            if (inLayer && (c as MeshStandardMaterial).isMeshStandardMaterial) revealed = true
            return c
        })
        mesh.material = Array.isArray(mesh.material) ? next : next[0]
        if (inLayer && revealed) {
            mesh.castShadow = true
            mesh.receiveShadow = true
            applyRevealShadow(mesh, h)
            if (!(mesh instanceof InstancedMesh) && mesh.geometry.attributes.position.count < 20000) {
                const l = createBlueprintLines(mesh.geometry, h, { keep: 0 })
                mesh.add(l)
                lines.push(l)
            }
        }
    }

    //potongan: rekam pose akhir & acak berserakan dari seed nama
    const v = new Vector3()
    const q = new Quaternion()
    const s = new Vector3()
    const mtx = new Matrix4()
    world.layers.forEach((list, li) => {
        for (const piece of list) {
            piece.node.traverse((o) => {
                if (o instanceof Mesh) prepMesh(o, li, true)
            })
            const r = rng(seedOf(piece.name))
            const scatter = (rr: () => number, outP: Vector3, outQ: Quaternion) => {
                const a = rr() * Math.PI * 2
                const rad = li === 0 ? 12 + rr() * 14 : 6 + rr() * 14
                const hgt = li === 0 ? 2 + rr() * 5 : 10 + rr() * 20
                outP.set(Math.cos(a) * rad, hgt, Math.sin(a) * rad)
                const axis = new Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize()
                outQ.setFromAxisAngle(axis, (rr() - 0.5) * 4)
            }
            if (piece.instanced) {
                const mesh = piece.instanced
                const n = mesh.count
                const d: Inst = { piece, mesh, n, pos: new Float32Array(n * 3), quat: new Float32Array(n * 4), scl: new Float32Array(n * 3), offPos: new Float32Array(n * 3), offQuat: new Float32Array(n * 4) }
                const op = new Vector3()
                const oq = new Quaternion()
                for (let i = 0; i < n; i++) {
                    mesh.getMatrixAt(i, mtx)
                    mtx.decompose(v, q, s)
                    v.toArray(d.pos, i * 3)
                    q.toArray(d.quat, i * 4)
                    s.toArray(d.scl, i * 3)
                    scatter(rng(seedOf(piece.name) + i * 7919), op, oq)
                    op.toArray(d.offPos, i * 3)
                    oq.toArray(d.offQuat, i * 4)
                }
                mesh.frustumCulled = false
                insts[li].push(d)
            } else {
                const f: Flat = { piece, basePos: piece.node.position.clone(), baseQuat: piece.node.quaternion.clone(), baseScale: piece.node.scale.clone(), offPos: new Vector3(), offQuat: new Quaternion() }
                scatter(r, f.offPos, f.offQuat)
                flats[li].push(f)
            }
        }
    })
    //mesh bermaterial Emit_* di luar menara (lampu jalan, dll)
    for (const m of world.emitMeshes) if (layerIndexOfNode(m) < 0) prepMesh(m, -1, false)

    const tmpQ = new Quaternion()
    const idQ = new Quaternion()
    const tmpS = new Vector3()
    const tmpP = new Vector3()
    const tmpO = new Quaternion()
    const baseQ = new Quaternion()

    function apply(li: number, f: number) {
        if (f === last[li]) return
        last[li] = f
        built[li] = f
        const h = handles[li]
        const visible = f > 0.0005
        const list = world.layers[li]
        const fly = mode === 'fly'

        if (fly) {
            const wire = f < 0.6 ? 1 : 1 - smooth((f - 0.6) / 0.4)
            h.set({ reveal: 1, dissolve: 0, wire: f >= 1 ? 0 : wire })
            const nFlat = flats[li].length
            for (let k = 0; k < nFlat; k++) {
                const fl = flats[li][k]
                const node = fl.piece.node
                const d = nFlat > 1 ? (k / (nFlat - 1)) * STAGGER : 0
                const pf = clamp01((f - d) / (1 - STAGGER))
                node.visible = pf > 0
                if (pf <= 0) continue
                const e = pf >= 1 ? 1 : backOut(pf)
                node.position.copy(fl.basePos).addScaledVector(fl.offPos, 1 - e)
                tmpQ.copy(idQ).slerp(fl.offQuat, 1 - e)
                node.quaternion.copy(tmpQ).multiply(fl.baseQuat)
                node.scale.copy(fl.baseScale).multiplyScalar(0.5 + 0.5 * Math.min(1, e))
            }
            for (const d of insts[li]) {
                const idx = Math.max(0, list.indexOf(d.piece))
                const dd = list.length > 1 ? (idx / (list.length - 1)) * STAGGER : 0
                d.mesh.visible = f > dd
                for (let i = 0; i < d.n; i++) {
                    const pf = clamp01((f - dd - (i / d.n) * 0.4 * (1 - STAGGER)) / (0.6 * (1 - STAGGER)))
                    if (pf <= 0) {
                        mtx.makeScale(0, 0, 0)
                    } else {
                        const e = pf >= 1 ? 1 : backOut(pf)
                        tmpP.fromArray(d.pos, i * 3).addScaledVector(v.fromArray(d.offPos, i * 3), 1 - e)
                        tmpO.fromArray(d.offQuat, i * 4)
                        tmpQ.copy(idQ).slerp(tmpO, 1 - e)
                        baseQ.fromArray(d.quat, i * 4)
                        tmpQ.multiply(baseQ)
                        tmpS.fromArray(d.scl, i * 3).multiplyScalar(0.5 + 0.5 * Math.min(1, e))
                        mtx.compose(tmpP, tmpQ, tmpS)
                    }
                    d.mesh.setMatrixAt(i, mtx)
                }
                d.mesh.instanceMatrix.needsUpdate = true
            }
            for (const p of list) if (!p.instanced && f >= 1) p.node.visible = true
        } else {
            const e = smooth(f)
            if (li === 0) h.set({ reveal: 1, dissolve: 1 - e, wire: 0 })
            else h.set({ reveal: e, dissolve: 0, wire: 0 })
        }
        //lapisan tak terlihat sebelum mulai dibangun
        if (!fly || !visible) for (const p of list) p.node.visible = fly ? false : visible

        for (const em of emits) {
            if (em.layer !== li) continue
            const lit = smooth((f - 0.45) / 0.55)
            em.mat.emissiveIntensity = em.base * (0.08 + 0.92 * lit)
        }
        for (const fd of fades) if (fd.layer === li) fd.mat.opacity = fd.base * smooth(f)
        if (li === 4) deployLit = smooth((f - 0.45) / 0.55)
    }

    //satu timeline paused berdurasi 1 (= progres lokal dunia), 5 tween berurutan
    const proxies = LAYERS.map(() => ({ v: 0 }))
    const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
    LAYERS.forEach((_, i) => {
        const { start, end } = layerRange(i)
        tl.to(proxies[i], { v: 1, duration: end - start, onUpdate: () => apply(i, proxies[i].v) }, start)
    })
    tl.set({}, {}, 1)
    LAYERS.forEach((_, i) => apply(i, 0))

    let lastLocal = -1
    return {
        update(local) {
            if (local === lastLocal) return
            lastLocal = local
            tl.progress(clamp01(local))
        },
        built,
        get deployLit() {
            return deployLit
        },
        dispose() {
            tl.kill()
            for (const l of lines) disposeBlueprintLines(l)
            for (const c of clones) c.dispose()
            for (const h of handles) h.dispose()
        },
    }
}

