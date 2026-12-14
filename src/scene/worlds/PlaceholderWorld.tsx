import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
    AdditiveBlending,
    BoxGeometry,
    CanvasTexture,
    CircleGeometry,
    ConeGeometry,
    CylinderGeometry,
    DoubleSide,
    Group,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    OctahedronGeometry,
    Quaternion,
    SphereGeometry,
    SRGBColorSpace,
    Vector3,
    type BufferGeometry,
} from 'three'
import { journey, layerRange, LAYERS, localProgress, type LayerId, type WorldId } from '../journey'
import { WORLD_LAYOUT, worldLayout } from '../../camera/inside'
import { markMounted, rig } from '../../camera/rig'
import { THEMES } from '../themes'
import { disposeTree, distToPath, groundMaterial, rng, seedOf } from './shared'

export type Terrain = 'hills' | 'city' | 'meadow'

//warna tiap lapisan menara stack (sama di semua dunia)
const LAYER_COLOR: Record<LayerId, string> = {
    ui: '#3b82f6',
    database: '#10b981',
    backend: '#f59e0b',
    frontend: '#a855f7',
    deploy: '#facc15',
}

const mat = (color: string, glow = 0.35) => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.55, metalness: 0.15 })

//pelat blueprint: grid + garis tepi + sketsa layar
function blueprintTexture() {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')!
    g.fillStyle = '#123a8a'
    g.fillRect(0, 0, 512, 512)
    g.strokeStyle = 'rgba(190,220,255,0.35)'
    g.lineWidth = 1
    for (let i = 0; i <= 512; i += 32) {
        g.beginPath()
        g.moveTo(i, 0)
        g.lineTo(i, 512)
        g.moveTo(0, i)
        g.lineTo(512, i)
        g.stroke()
    }
    g.strokeStyle = 'rgba(220,240,255,0.9)'
    g.lineWidth = 6
    g.strokeRect(12, 12, 488, 488)
    g.lineWidth = 4
    g.strokeRect(70, 90, 170, 300)
    g.strokeRect(280, 90, 170, 130)
    g.strokeRect(280, 260, 170, 130)
    g.beginPath()
    g.moveTo(240, 240)
    g.lineTo(280, 155)
    g.moveTo(240, 240)
    g.lineTo(280, 325)
    g.stroke()
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
}

//kotak satuan yang diregangkan per instance
function boxes(list: { p: Vector3; s: Vector3; r?: Quaternion }[], material: MeshStandardMaterial) {
    const geo = new BoxGeometry(1, 1, 1)
    const im = new InstancedMesh(geo, material, list.length)
    const m = new Matrix4()
    const q = new Quaternion()
    list.forEach((b, i) => im.setMatrixAt(i, m.compose(b.p, b.r ?? q, b.s)))
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
    return im
}

function buildTower() {
    const root = new Group()
    const layers: Group[] = LAYERS.map(() => new Group())
    layers.forEach((g) => root.add(g))
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

    //1 ui: pelat blueprint di tanah
    const bp = blueprintTexture()
    const plate = new Mesh(new BoxGeometry(26, 0.3, 26), new MeshStandardMaterial({ color: '#ffffff', map: bp, emissive: '#ffffff', emissiveMap: bp, emissiveIntensity: 0.55, roughness: 0.7 }))
    plate.position.y = 0.15
    layers[0].add(plate)

    //2 database: blok rak server + garis lampu
    layers[1].position.y = 0.3
    const racks: { p: Vector3; s: Vector3 }[] = []
    const leds: { p: Vector3; s: Vector3 }[] = []
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const cx = sx * 2.85
            const cz = sz * 2.85
            racks.push({ p: v(cx, 4, cz), s: v(5, 8, 5) })
            for (let k = 0; k < 6; k++) {
                const y = 1 + k * 1.2
                leds.push({ p: v(cx, y, cz + sz * 2.53), s: v(4.2, 0.16, 0.08) })
                leds.push({ p: v(cx + sx * 2.53, y, cz), s: v(0.08, 0.16, 4.2) })
            }
        }
    }
    layers[1].add(boxes(racks, mat('#0f7a5a', 0.2)))
    layers[1].add(boxes(leds, mat(LAYER_COLOR.database, 1.6)))

    //3 backend: rangka baja
    layers[2].position.y = 8.3
    const beams: { p: Vector3; s: Vector3; r?: Quaternion }[] = []
    const H = 9
    const W = 6
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beams.push({ p: v(sx * W, H / 2, sz * W), s: v(0.55, H, 0.55) })
    for (const y of [0.2, H / 2, H - 0.2]) {
        for (const s of [-1, 1]) {
            beams.push({ p: v(0, y, s * W), s: v(2 * W, 0.4, 0.4) })
            beams.push({ p: v(s * W, y, 0), s: v(0.4, 0.4, 2 * W) })
        }
    }
    const diag = Math.hypot(2 * W, H)
    const ang = Math.atan2(H, 2 * W)
    for (const s of [-1, 1]) {
        for (const d of [-1, 1]) {
            beams.push({ p: v(0, H / 2, s * W), s: v(diag, 0.3, 0.3), r: new Quaternion().setFromAxisAngle(v(0, 0, 1), d * ang) })
            beams.push({ p: v(s * W, H / 2, 0), s: v(0.3, 0.3, diag), r: new Quaternion().setFromAxisAngle(v(1, 0, 0), d * ang) })
        }
    }
    layers[2].add(boxes(beams, mat(LAYER_COLOR.backend, 0.45)))

    //4 frontend: panel layar di empat sisi
    const panels: Mesh[] = []
    const panelGeo = new BoxGeometry(10, 5.5, 0.35)
    const panelMat = mat(LAYER_COLOR.frontend, 0.9)
    for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2
        const pivot = new Group()
        pivot.rotation.y = a
        const p = new Mesh(panelGeo, panelMat)
        p.position.set(0, 12.8, 6.6)
        pivot.add(p)
        layers[3].add(pivot)
        panels.push(p)
    }

    //5 deploy: suar di puncak + sorot cahaya
    layers[4].position.y = 17.3
    const base = new Mesh(new CylinderGeometry(2, 2.4, 1, 8), mat('#6b5a1a', 0.3))
    base.position.y = 0.5
    const beacon = new Mesh(new OctahedronGeometry(1.7, 0), mat(LAYER_COLOR.deploy, 2.2))
    beacon.position.y = 2.6
    const beamMat = new MeshBasicMaterial({ color: LAYER_COLOR.deploy, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })
    const beam = new Mesh(new CylinderGeometry(0.8, 1.6, 60, 16, 1, true), beamMat)
    beam.position.y = 33
    layers[4].add(base, beacon, beam)

    return { root, layers, panels, beamMat, beacon }
}

//siluet jauh (bukit / blok kota), dijauhkan dari jalur kamera
export function buildSilhouettes(id: WorldId, center: Vector3, terrain: Terrain, color: string) {
    const r = rng(seedOf(id))
    const geo: BufferGeometry = terrain === 'city' ? new BoxGeometry(1, 1, 1).translate(0, 0.5, 0) : terrain === 'hills' ? new ConeGeometry(1, 1, 6).translate(0, 0.5, 0) : new SphereGeometry(1, 12, 8)
    const list: Matrix4[] = []
    const m = new Matrix4()
    const q = new Quaternion()
    let tries = 0
    while (list.length < 46 && tries < 600) {
        tries++
        const th = r() * Math.PI * 2
        const rad = 140 + r() * 150
        const x = center.x + Math.sin(th) * rad
        const z = center.z + Math.cos(th) * rad
        if (distToPath(x, z) < 75) continue
        //jangan berdiri di area dunia lain (jarak antar pusat dunia hanya ±240 m)
        if (WORLD_LAYOUT.some((w) => w.id !== id && Math.hypot(x - w.center.x, z - w.center.z) < 150)) continue
        const w = terrain === 'city' ? 10 + r() * 14 : terrain === 'hills' ? 30 + r() * 35 : 25 + r() * 30
        const h = terrain === 'city' ? 20 + r() * 55 : terrain === 'hills' ? 18 + r() * 26 : 9 + r() * 14
        q.setFromAxisAngle(new Vector3(0, 1, 0), r() * Math.PI)
        list.push(m.clone().compose(new Vector3(x - center.x, terrain === 'meadow' ? -2 : 0, z - center.z), q, new Vector3(w, h, w * (0.7 + r() * 0.6))))
    }
    const im = new InstancedMesh(geo, new MeshStandardMaterial({ color, roughness: 1, flatShading: true }), list.length)
    list.forEach((mm, i) => im.setMatrixAt(i, mm))
    im.instanceMatrix.needsUpdate = true
    im.computeBoundingSphere()
    return im
}

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))

//dunia placeholder: tanah grid, menara stack 5 lapisan yang tumbuh sesuai progres, siluet jauh
export default function PlaceholderWorld({ id, terrain }: { id: WorldId; terrain: Terrain }) {
    const layout = worldLayout(id)
    const theme = THEMES[id]

    const w = useMemo(() => {
        const group = new Group()
        group.position.copy(layout.center)
        const ground = new Mesh(new CircleGeometry(100, 72), groundMaterial(theme.ground, theme.grid, 100))
        ground.rotation.x = -Math.PI / 2
        ground.renderOrder = -1
        group.add(ground)
        const tower = buildTower()
        group.add(tower.root)
        group.add(buildSilhouettes(id, layout.center, terrain, theme.silhouette))
        return { group, ...tower }
    }, [id, terrain, layout, theme])

    useLayoutEffect(() => {
        markMounted(id, true)
        return () => markMounted(id, false)
    }, [id])

    useEffect(() => () => disposeTree(w.group), [w])

    useFrame(() => {
        //dunia yang jauh disembunyikan supaya grid tetangga tidak bocor di horizon
        w.group.visible = rig.pose.pos.distanceTo(layout.center) < 200
        if (!w.group.visible) return
        const local = localProgress(id, journey.get().progress)
        for (let i = 0; i < LAYERS.length; i++) {
            const { start, end } = layerRange(i)
            const f = smooth((local - start) / (end - start))
            const g = w.layers[i]
            g.visible = f > 0.001
            if (!g.visible) continue
            const s = Math.max(f, 0.001)
            if (i === 0) g.scale.set(s, 1, s)
            else if (i === 1 || i === 2) g.scale.set(1, s, 1)
            else if (i === 3) {
                //panel muncul bergiliran
                for (let k = 0; k < w.panels.length; k++) {
                    const e = Math.max(smooth((f - k * 0.15) / 0.55), 0.001)
                    w.panels[k].scale.set(e, e, 1)
                }
            } else {
                g.scale.setScalar(s)
                w.beamMat.opacity = 0.22 * f
            }
        }
    })

    return <primitive object={w.group} />
}
