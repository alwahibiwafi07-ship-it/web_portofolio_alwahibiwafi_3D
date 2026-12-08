import {
    AdditiveBlending,
    BoxGeometry,
    CanvasTexture,
    ConeGeometry,
    CylinderGeometry,
    DoubleSide,
    Group,
    InstancedMesh,
    Matrix4,
    Mesh,
    MeshStandardMaterial,
    OctahedronGeometry,
    PlaneGeometry,
    Quaternion,
    SRGBColorSpace,
    Vector3,
} from 'three'

//dunia uji sintetis: penamaan & userData sama dengan spesifikasi glb dunia, dipakai selama model asli belum ada
//bingkai: (0,0,0) = pusat dasar menara, +y atas, sisi depan +z. menara +-27 m
const LAYER_IDS = ['ui', 'database', 'backend', 'frontend', 'deploy'] as const

function mat(name: string, color: string, glow = 0, extra: Partial<MeshStandardMaterial> = {}) {
    const m = new MeshStandardMaterial({ color, emissive: glow ? color : '#000000', emissiveIntensity: glow, roughness: 0.55, metalness: 0.2, ...extra })
    m.name = name
    return m
}

function blueprintTexture() {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')!
    g.fillStyle = '#123a8a'
    g.fillRect(0, 0, 512, 512)
    g.strokeStyle = 'rgba(190,220,255,0.35)'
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
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    return t
}

type Cols = { ui: string; db: string; api: string; fe: string; live: string }
const DEFAULT: Cols = { ui: '#3b82f6', db: '#10b981', api: '#f59e0b', fe: '#a855f7', live: '#facc15' }

function tag(o: Group | Mesh, name: string, layer: number, order: number) {
    o.name = name
    o.userData = { build_order: order, layer: LAYER_IDS[layer] }
    return o
}

function instanced(name: string, geo: BoxGeometry, material: MeshStandardMaterial, list: { p: Vector3; s: Vector3; r?: Quaternion }[], layer: number, order: number) {
    const im = new InstancedMesh(geo, material, list.length)
    const m = new Matrix4()
    const q = new Quaternion()
    list.forEach((b, i) => im.setMatrixAt(i, m.compose(b.p, b.r ?? q, b.s)))
    im.instanceMatrix.needsUpdate = true
    tag(im as unknown as Mesh, name, layer, order)
    return im
}

export function createSyntheticWorld(cols: Cols = DEFAULT): Group {
    const root = new Group()
    root.name = 'SyntheticWorld'
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
    const unit = new BoxGeometry(1, 1, 1)
    let order = 0

    //L1 ui: pelat blueprint + empat pad sudut
    const bp = blueprintTexture()
    const plate = tag(new Mesh(new BoxGeometry(28, 0.3, 28), mat('Blueprint_Plate', '#ffffff', 0.55, { map: bp, emissiveMap: bp })), 'L1_UI_01', 0, order++)
    plate.position.y = 0.15
    root.add(plate)
    for (let k = 0; k < 4; k++) {
        const pad = tag(new Mesh(new BoxGeometry(5, 0.5, 5), mat('Blueprint_Pad', cols.ui, 0.5)), `L1_UI_0${k + 2}`, 0, order++)
        pad.position.set(k % 2 ? 9.5 : -9.5, 0.55, k < 2 ? 9.5 : -9.5)
        root.add(pad)
    }

    //L2 database: rak server + garis led
    const racks: { p: Vector3; s: Vector3 }[] = []
    const leds: { p: Vector3; s: Vector3 }[] = []
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const cx = sx * 2.85
            const cz = sz * 2.85
            const rack = tag(new Mesh(unit, mat('DB_Rack', '#0f7a5a', 0.15)), `L2_DB_0${racks.length + 1}`, 1, order++)
            rack.position.set(cx, 4.3, cz)
            rack.scale.set(5, 8, 5)
            root.add(rack)
            racks.push({ p: rack.position, s: rack.scale })
            for (let k = 0; k < 6; k++) {
                const y = 1.3 + k * 1.2
                leds.push({ p: v(cx, y, cz + sz * 2.53), s: v(4.2, 0.16, 0.08) })
                leds.push({ p: v(cx + sx * 2.53, y, cz), s: v(0.08, 0.16, 4.2) })
            }
        }
    }
    root.add(instanced('L2_DB_LED', unit, mat('Emit_LED', cols.db, 1.8), leds, 1, order++))

    //L3 backend: rangka baja (instanced)
    const beams: { p: Vector3; s: Vector3; r?: Quaternion }[] = []
    const H = 9
    const W = 6
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) beams.push({ p: v(sx * W, 8.6 + H / 2, sz * W), s: v(0.55, H, 0.55) })
    for (const y of [0.2, H / 2, H - 0.2]) {
        for (const s of [-1, 1]) {
            beams.push({ p: v(0, 8.6 + y, s * W), s: v(2 * W, 0.4, 0.4) })
            beams.push({ p: v(s * W, 8.6 + y, 0), s: v(0.4, 0.4, 2 * W) })
        }
    }
    const diag = Math.hypot(2 * W, H)
    const ang = Math.atan2(H, 2 * W)
    for (const s of [-1, 1]) {
        for (const d of [-1, 1]) {
            beams.push({ p: v(0, 8.6 + H / 2, s * W), s: v(diag, 0.3, 0.3), r: new Quaternion().setFromAxisAngle(v(0, 0, 1), d * ang) })
            beams.push({ p: v(s * W, 8.6 + H / 2, 0), s: v(0.3, 0.3, diag), r: new Quaternion().setFromAxisAngle(v(1, 0, 0), d * ang) })
        }
    }
    root.add(instanced('L3_API_BEAMS', unit, mat('API_Steel', cols.api, 0.4), beams, 2, order++))
    const dataBand = tag(new Mesh(unit, mat('Emit_Data', cols.api, 1.4)), 'L3_API_DATA', 2, order++)
    dataBand.position.set(0, 13, 0)
    dataBand.scale.set(4, 0.25, 4)
    root.add(dataBand)

    //L4 frontend: empat panel layar, dua di antaranya membawa Screen_FE
    for (let k = 0; k < 4; k++) {
        const pivot = tag(new Group(), `L4_FE_0${k + 1}`, 3, order++)
        pivot.rotation.y = (k * Math.PI) / 2
        const panel = new Mesh(new BoxGeometry(10, 5.5, 0.35), mat('FE_Panel', '#2a1d4a', 0.1))
        panel.position.set(0, 20, 6.6)
        pivot.add(panel)
        if (k < 2) {
            const sc = new Mesh(new PlaneGeometry(9.2, 4.7), mat('FE_Screen', '#6d3fb0', 0.9, { side: 0 }))
            sc.name = `Screen_FE_0${k + 1}`
            sc.position.set(0, 20, 6.8)
            pivot.add(sc)
        }
        root.add(pivot)
    }

    //L5 deploy: dasar, suar, sorot cahaya
    const base = tag(new Mesh(new CylinderGeometry(2, 2.4, 1, 8), mat('Live_Base', '#6b5a1a', 0.2)), 'L5_LIVE_01', 4, order++)
    base.position.y = 24.1
    const beacon = tag(new Mesh(new OctahedronGeometry(1.7, 0), mat('Emit_Beacon', cols.live, 2.4)), 'L5_LIVE_02', 4, order++)
    beacon.position.y = 26.3
    const beam = tag(new Mesh(new CylinderGeometry(0.8, 1.6, 60, 16, 1, true), mat('Live_Beam', cols.live, 0, { transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })), 'L5_LIVE_03', 4, order++)
    beam.position.y = 55
    root.add(base, beacon, beam)

    //anchor label
    const anchors: [string, number][] = [
        ['ui', 1],
        ['database', 4.5],
        ['backend', 13],
        ['frontend', 20.5],
        ['deploy', 26.5],
    ]
    for (const [id, y] of anchors) {
        const a = new Group()
        a.name = `Anchor_${id}`
        a.position.set(0, y, 0)
        root.add(a)
    }

    //lingkungan statis: tiang lampu, pohon
    for (let k = 0; k < 4; k++) {
        const lamp = new Group()
        lamp.name = `Env_Lamp_0${k + 1}`
        const pole = new Mesh(new CylinderGeometry(0.12, 0.15, 5, 6), mat('Env_Pole', '#2b2f3a'))
        pole.position.y = 2.5
        const bulb = new Mesh(new OctahedronGeometry(0.45, 0), mat('Emit_Lamp', '#ffd89a', 2.4))
        bulb.position.y = 5.2
        lamp.add(pole, bulb)
        lamp.position.set(k % 2 ? 21 : -21, 0, k < 2 ? 21 : -21)
        root.add(lamp)
    }
    for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + 0.4
        const tree = new Group()
        tree.name = `Foliage_Tree_0${k + 1}`
        const trunk = new Mesh(new CylinderGeometry(0.3, 0.4, 3, 6), mat('Env_Trunk', '#4a3426'))
        trunk.position.y = 1.5
        const crown = new Mesh(new ConeGeometry(2.2, 6, 7), mat('Env_Crown', '#2f6b3a'))
        crown.position.y = 6
        tree.add(trunk, crown)
        tree.position.set(Math.sin(a) * 33, 0, Math.cos(a) * 33)
        root.add(tree)
    }

    //kehidupan
    for (let k = 0; k < 3; k++) {
        const bird = new Mesh(new OctahedronGeometry(0.5, 0), mat('Life_Bird_Mat', '#f3e9d2', 0.2))
        bird.name = `Life_Bird_0${k + 1}`
        bird.scale.set(1.8, 0.35, 0.9)
        bird.position.set(0, 38 + k * 5, 42 + k * 9)
        root.add(bird)
    }
    const bike = new Mesh(new BoxGeometry(0.6, 1, 1.8), mat('Life_Bike_Mat', '#e04f3a', 0.3))
    bike.name = 'Life_Bike_01'
    bike.position.set(0, 0.6, 26)
    root.add(bike)

    root.traverse((o) => {
        if (o instanceof Mesh) {
            o.castShadow = true
            o.receiveShadow = true
        }
    })
    return root
}

