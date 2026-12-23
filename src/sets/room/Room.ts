import {
    AdditiveBlending,
    Color,
    DirectionalLight,
    DoubleSide,
    FrontSide,
    HalfFloatType,
    LinearFilter,
    LinearMipmapLinearFilter,
    Matrix4,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NormalBlending,
    PMREMGenerator,
    PlaneGeometry,
    ShaderMaterial,
    Vector3,
    WebGLRenderTarget,
    type BufferGeometry,
    type Object3D,
    type Texture,
    type WebGLCubeRenderTarget,
    type WebGLRenderer,
} from 'three'
import type { Loader } from '../../engine/assets'
import { toFloat } from '../../engine/geom'
import { lens } from '../../engine/lens'
import { quality } from '../../engine/quality'
import { StageSet, type Frame, type Look } from '../../engine/StageSet'
import { susun } from '../../engine/susun'
import { Track } from '../../engine/Track'
import { EnvMix } from '../../fx/EnvMix'
import { GLSL_COMMON, shared, U } from '../../fx/uniforms'
import { createBeam, createDust, createSteam } from './air'
import data from './data.json'
import { L, roomMaterial, type RoomMat } from './light'
import { createOutside } from './outside'
import { createPhotos, mapPhotos } from './photos'
import { createMonitor, createPhone } from './screens'

const smooth = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const arah = (az: number, el: number, o = new Vector3()) => {
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180
    return o.set(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a))
}

const [SX, SY, SZ, SW, SH] = data.letak.layar
export const MONITOR = { x: SX, y: SY, z: SZ, w: SW, h: SH }

//bahan: tekstur (lihat scripts/dunia/tekstur.mjs), kekasaran, logam, warna
type Bahan = { tex?: string; r: number; m?: number; warna?: string; n?: number; dua?: boolean; nyala?: string; kuat?: number }
const BAHAN: Record<string, Bahan> = {
    dinding: { tex: 'plester', r: 0.92, n: 0.7 },
    parket: { tex: 'parket', r: 0.8, n: 0.8 },
    walnut: { tex: 'walnut', r: 0.82, n: 0.7 },
    oak: { tex: 'oak', r: 0.95, n: 0.8 },
    kulit: { tex: 'kulit', r: 0.95, n: 0.8 },
    karpet: { tex: 'karpet', r: 1, n: 1 },
    linen: { tex: 'linen', r: 1, n: 0.5, dua: true },
    cat: { r: 0.62 },
    logam: { r: 0.48 },
    plastik: { r: 0.42 },
    tuts: { r: 0.55 },
    keramik: { r: 0.16 },
    kopi: { r: 0.05 },
    kuningan: { r: 0.28, m: 1, warna: '#c79a52' },
    'kayu-hp': { r: 0.6 },
    kertas: { r: 0.75 },
    tanah: { r: 1 },
    benang: { r: 0.8 },
    rute: { r: 0.35, m: 0.6, warna: '#f0b45a', nyala: '#ff9d3c', kuat: 0.5 },
    mini: { r: 0.7 },
}

const WAKTU = { malam: 2 + 21 / 60, pagi: 5 + 52 / 60 } //jam weker di meja
//letak jam weker, sama dengan scripts/dunia/kamar-benda.mjs
const WEKER = { p: new Vector3(0.14, 0.75, 0.2), putar: (24 * Math.PI) / 180, s: 0.86 }
const HADAP = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), WEKER.putar)
const KANAN = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), WEKER.putar)
const POROS = new Vector3(0, 0.063, 0.024).multiplyScalar(WEKER.s).applyAxisAngle(new Vector3(0, 1, 0), WEKER.putar).add(WEKER.p)
const putar = new Matrix4(), geser = new Matrix4()

//arah jarum di berkas aslinya: ujung terjauh dari poros, dihitung searah jarum jam dari angka 12
function arahJarum(m: Mesh) {
    const a = m.geometry.getAttribute('position'), v = new Vector3()
    let jauh = 0, sudut = 0
    for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(m.matrix).sub(POROS)
        if (v.lengthSq() > jauh) {
            jauh = v.lengthSq()
            sudut = Math.atan2(v.dot(KANAN), v.y)
        }
    }
    return sudut
}

export class Room extends StageSet {
    override near = 0.02
    override far = 1200
    override parallax = 0.05
    override handheld = 1.2

    //malam: kamera masuk dari sudut kamar lalu menembus layar monitor
    track!: Track
    //fajar: mundur dari monitor, lalu dinding tentang, peta asal, dan meja di dekat jendela
    private day!: Track
    private dayTegak!: Track
    //dunia di balik layar monitor (Awak Punyo), dipasang dari luar
    world: StageSet | null = null
    private rt: WebGLRenderTarget | null = null
    private segar = false

    private sun = new DirectionalLight('#ffa35c', 0)
    private out = createOutside()
    private beam = createBeam()
    private lampu = new Vector3(...data.letak.bohlam)
    private dust = createDust(this.lampu)
    private steam = createSteam(new Vector3(0.6, 0.83, 0.36))
    private env!: EnvMix
    private nyala: { m: MeshBasicMaterial; lapis: number; warna: Color; kuat: number }[] = []
    private jarum: { o: Object3D; asal: Matrix4; sudut: number; putaran: number }[] = [] //putaran = berapa kali berputar per jam
    private pukul = -1
    private linen!: MeshStandardMaterial
    private kelas = new Color()
    readonly layar: Record<string, { value: unknown }> = {
        ...shared(),
        tKode: { value: null },
        uKursor: { value: null },
        uKedip: { value: 1 },
        tDunia: { value: null },
        uDunia: { value: 0 }, //0 = kode, 1 = dunia di dalam layar
        uTerang: { value: 1 },
        uPutih: { value: 0 },
    }

    constructor() {
        super()
        this.jalur(16 / 9)
    }

    //titik akhir malam = layar monitor pas memenuhi layar pengunjung, jadi dihitung dari bentuk layarnya
    private jalur(aspect: number) {
        const fov = 32 //sama dengan lensa awal dunia Awak Punyo
        const k = Math.tan((lens(fov, aspect) * Math.PI) / 360)
        const d = Math.min(SH / 2 / k, SW / 2 / (k * aspect)) * 0.98
        const dekat = { p: [SX, SY, SZ + d], l: [SX, SY, SZ], fov, f: d, b: 0 } as const
        this.jarak = d
        this.track = new Track([
            { t: 0, p: [-1.42, 1.5, 3.62], l: [0.5, 1.12, 0.4], fov: 37, f: 3.8, b: 1.2 },
            { t: 0.55, p: [-0.98, 1.41, 2.95], l: [0.6, 1.13, 0.35], fov: 36, f: 3, b: 1.4 },
            { t: 0.8, p: [0.12, 1.3, 2.0], l: [0.82, 1.17, 0.3], fov: 34, f: 1.9, b: 1.4 },
            { t: 1, ...dekat, p: [...dekat.p], l: [...dekat.l] },
        ])
        this.day = new Track([
            { t: 1, ...dekat, p: [...dekat.p], l: [...dekat.l] },
            { t: 1.1, p: [0.36, 1.3, 2.05], l: [0.62, 1.15, 0.25], fov: 38, f: 1.9, b: 1 },
            { t: 1.2, p: [-0.5, 1.5, 3.85], l: [-0.5, 1.24, 0.2], fov: 43, f: 3.8, b: 0.6 },
            { t: 1.3, p: [-1.46, 1.46, 2.75], l: [-1.3, 1.33, 0], fov: 38, f: 2.75, b: 0.8 },
            { t: 1.44, p: [-1.6, 1.45, 2.62], l: [-1.36, 1.33, 0], fov: 38, f: 2.62, b: 0.8 },
            { t: 1.57, p: [-3.12, 1.5, 3.5], l: [-4.54, 1.43, 0], fov: 38, f: 3.6, b: 0.8 },
            { t: 1.735, p: [-3.24, 1.5, 3.36], l: [-4.6, 1.43, 0], fov: 38, f: 3.5, b: 0.8 },
            { t: 1.88, p: [-0.75, 1.2, 1.5], l: [0.42, 0.92, 0.45], fov: 36, f: 1.45, b: 1.2 },
            { t: 2, p: [-0.68, 1.17, 1.44], l: [0.44, 0.92, 0.46], fov: 36, f: 1.38, b: 1.2 },
        ])
        //layar tegak (HP): bingkai foto, peta, dan meja tepat di tengah
        this.dayTegak = new Track([
            { t: 1, ...dekat, p: [...dekat.p], l: [...dekat.l] },
            { t: 1.1, p: [0.5, 1.3, 2.05], l: [0.74, 1.12, 0.25], fov: 38, f: 1.9, b: 1 },
            { t: 1.2, p: [-0.4, 1.5, 3.7], l: [0.1, 1.24, 0.2], fov: 42, f: 3.7, b: 0.6 },
            { t: 1.3, p: [-1.84, 1.5, 2.85], l: [-1.94, 1.56, 0], fov: 37, f: 2.85, b: 0.8 },
            { t: 1.44, p: [-1.96, 1.5, 2.72], l: [-1.96, 1.56, 0], fov: 37, f: 2.72, b: 0.8 },
            { t: 1.57, p: [-3.7, 1.52, 3.2], l: [-4.0, 1.48, 0], fov: 37, f: 3.2, b: 0.8 },
            { t: 1.735, p: [-3.3, 1.52, 3.3], l: [-3.72, 1.5, 0], fov: 37, f: 3.3, b: 0.8 },
            { t: 1.88, p: [-0.72, 1.24, 1.66], l: [0.4, 0.96, 0.4], fov: 37, f: 1.6, b: 1.1 },
            { t: 2, p: [-0.62, 1.2, 1.56], l: [0.42, 0.95, 0.42], fov: 37, f: 1.5, b: 1.1 },
        ])
    }
    private jarak = 0.6

    override trackAt(t: number, tegak: boolean) {
        return t < 1 ? this.track : tegak ? this.dayTegak : this.day
    }

    //goyangan kamera hilang saat menembus layar, supaya sambungan ke dunia di dalamnya pas
    override calm(t: number) {
        return t < 1 ? 1 - smooth(0.8, 0.97, t) : smooth(1.01, 1.1, t)
    }

    //kontak: meja di kanan, tulisan di dinding kiri. layar tegak: isi gambar naik, tulisan di bawah
    override bingkai(t: number, aspect: number): [number, number, number] {
        const k = smooth(1.78, 1.9, t)
        if (aspect < 1) {
            const awal = 1 - smooth(0.4, 0.8, t)
            return t < 1 ? [-0.09 * awal, 0.11 * awal, 1 - 0.1 * awal] : [0, 0.24 * smooth(1.19, 1.28, t) - 0.05 * k, 1]
        }
        //layar 4:3: dijauhkan sedikit supaya bingkai foto & peta tidak terpotong
        const sempit = Math.max(0, 1.75 / aspect - 1) * smooth(1.2, 1.3, t) * (1 - k)
        return [0.115 * k, 0.015 * k, 1 + 0.12 * k + 0.45 * sempit]
    }

    override setSize(w: number, h: number) {
        super.setSize(w, h)
        this.jalur(w / h)
        this.rt?.dispose()
        this.rt = null
        this.segar = false
    }

    protected async build(l: Loader, gl: WebGLRenderer) {
        const nama = [...new Set(Object.values(BAHAN).flatMap((b) => b.tex ?? []))]
        const [root, foto, ...sisa] = await Promise.all([
            l.glb('kamar.glb'),
            createPhotos(),
            ...['lampu', 'layar', 'malam', 'fajar'].map((n) => l.tex(`kamar-${n}.avif`, { srgb: false, repeat: false, mip: false, aniso: 1 })),
            ...nama.flatMap((n) => [l.tex(`tex/${n}-c.avif`), l.tex(`tex/${n}-n.avif`, { srgb: false })]),
        ])
        const peta = sisa.slice(0, 4) as Texture[]
        const tex = new Map(nama.map((n, i) => [n, [sisa[4 + i * 2], sisa[5 + i * 2]] as [Texture, Texture]]))
        const { scene } = this
        root.updateMatrixWorld(true)
        const jadi = new Map<string, MeshStandardMaterial>()

        const bahan = (n: string, pakaiPeta: boolean) => {
            const key = n + (pakaiPeta ? '-p' : '')
            const ada = jadi.get(key)
            if (ada) return ada
            const b = BAHAN[n] ?? { r: 0.6 }
            const m = new MeshStandardMaterial({ vertexColors: true, roughness: b.r, metalness: b.m ?? 0, color: b.warna ?? '#ffffff', side: b.dua ? DoubleSide : FrontSide })
            if (b.tex) {
                const [c, d] = tex.get(b.tex)!
                m.map = c
                m.normalMap = m.roughnessMap = d
                m.normalScale.setScalar(b.n ?? 1)
            }
            if (b.nyala) {
                m.emissive.set(b.nyala)
                m.emissiveIntensity = b.kuat ?? 1
            }
            const extra: RoomMat = pakaiPeta ? { peta } : {}
            if (n === 'linen') {
                //tirai tipis: cahaya jendela tembus dari belakang
                extra.fEmissive = /* glsl */ `
{
    float y = smoothstep(.55, 1., vWPos.y) * smoothstep(2.62, 2.2, vWPos.y);
    float d = smoothstep(.75, .0, abs(vWPos.z - 1.65) - .95);
    totalEmissiveRadiance += diffuseColor.rgb * (vec3(.10, .17, .34) * uKuat.z * .06 + vec3(1.5, .95, .62) * uKuat.w * .09) * (.35 + .65 * y) * d;
}`
                this.linen = m
            }
            jadi.set(key, roomMaterial(m, n, extra))
            return m
        }

        const taruh = (m: Mesh, bayang = true) => {
            m.castShadow = bayang
            m.receiveShadow = true
            scene.add(m)
            return m
        }
        const kali = (g: BufferGeometry) => {
            const u = g.getAttribute('uv')
            if (u) for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 16, u.getY(i) * 16)
        }
        const kode = createMonitor(), hp = createPhone()
        this.layar.tKode.value = kode.texture
        this.layar.uKursor.value = kode.kursor

        const benda: Mesh[] = []
        root.traverse((o) => {
            const m = o as Mesh
            if (m.isMesh) benda.push(m)
        })
        for (const m of benda) {
            const n = m.name
            const jenis = n.slice(0, 2)
            if (jenis === 'S_' || jenis === 'V_') {
                const g = toFloat(m), b = n.slice(2)
                kali(g)
                if (jenis === 'S_') {
                    g.setAttribute('lm', g.getAttribute('uv1'))
                    g.deleteAttribute('uv1')
                }
                if (b === 'foto') {
                    mapPhotos(g)
                    const f = new MeshStandardMaterial({ map: foto, roughness: 0.42, color: '#b4b4b4' })
                    taruh(new Mesh(g, roomMaterial(f, 'foto', { peta })), false)
                } else if (b === 'layar') {
                    const s = new Mesh(g, this.monitor())
                    s.name = 'layar'
                    scene.add(s)
                } else if (b === 'layar-hp') scene.add(new Mesh(g, this.phone(hp.texture)))
                else if (b === 'led') scene.add(new Mesh(g, this.berpijar(0, '#ffb066', 5)))
                else if (b.startsWith('mini')) taruh(new Mesh(g, bahan('mini', false)))
                else taruh(new Mesh(g, bahan(b, jenis === 'S_')))
                continue
            }
            //perabot dengan tekstur sendiri
            const mat = m.material as MeshStandardMaterial
            m.updateWorldMatrix(true, false)
            m.matrixAutoUpdate = false
            m.matrix.copy(m.matrixWorld)
            if (/arm_01_light/.test(mat.name)) m.material = this.berpijar(0, '#ffc684', 26)
            else if (/lantern_01_glass/.test(mat.name)) m.material = this.berpijar(0, '#ff9a45', 0.55, true)
            else if (mat.transparent) {
                m.visible = false
                continue
            } else {
                const key = mat.name
                mat.vertexColors = false
                if (!jadi.has(key)) jadi.set(key, roomMaterial(mat, 'benda', { sendiri: true }))
                m.material = jadi.get(key)!
            }
            taruh(m, !/light|glass/.test(mat.name))
            const j = /(hour|houd|minute|second)_hand/.exec(n)
            if (j) this.jarum.push({ o: m, asal: m.matrix.clone(), sudut: arahJarum(m), putaran: j[1] === 'second' ? 60 : j[1] === 'minute' ? 1 : 1 / 12 })
        }

        //matahari sungguhan: bayangan kusen & ranting bergerak di dinding
        const s = this.sun
        s.castShadow = true
        s.shadow.mapSize.setScalar(quality.shadow)
        Object.assign(s.shadow.camera, { left: -3.9, right: 3.9, top: 2.3, bottom: -2.3, near: 1, far: 16 })
        s.shadow.bias = -0.0004
        s.shadow.normalBias = 0.006
        s.shadow.radius = 2.5
        s.shadow.needsUpdate = true //sekali di awal supaya shader-nya siap sebelum fajar
        s.target.position.set(-1.4, 1.3, 1.6)
        scene.add(s, s.target, this.out.group, this.beam.mesh, this.dust.points, this.steam.mesh)

        //kaca jendela memantulkan seisi kamar
        await this.potret(gl)
    }

    private berpijar(lapis: number, warna: string, kuat: number, tembus = false) {
        const m = new MeshBasicMaterial({ color: warna, transparent: tembus, blending: tembus ? AdditiveBlending : NormalBlending, depthWrite: !tembus })
        this.nyala.push({ m, lapis, warna: new Color(warna), kuat })
        return m
    }

    //jarum jam weker diputar di poros tengah muka jam. pukul dalam jam (2.35 = 2:21)
    private setel(pukul: number) {
        if (pukul === this.pukul) return
        this.pukul = pukul
        for (const { o, asal, sudut, putaran } of this.jarum) {
            putar.makeRotationAxis(HADAP, sudut - pukul * putaran * Math.PI * 2)
            o.matrix.makeTranslation(POROS).multiply(putar).multiply(geser.makeTranslation(-POROS.x, -POROS.y, -POROS.z)).multiply(asal)
            o.matrixWorldNeedsUpdate = true
        }
    }

    private monitor() {
        return new ShaderMaterial({
            uniforms: this.layar,
            vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform sampler2D tKode; uniform sampler2D tDunia; uniform float uDunia; uniform float uTerang; uniform float uPutih; uniform vec4 uKursor; uniform float uKedip;
varying vec2 vUv; varying vec3 vW;
void main() {
    vec3 k = texture2D(tKode, vUv).rgb;
    vec2 e = fwidth(vUv), c = smoothstep(uKursor.xy - e, uKursor.xy, vUv) * smoothstep(uKursor.xy + uKursor.zw + e, uKursor.xy + uKursor.zw, vUv);
    k = mix(k, vec3(1.), c.x * c.y * uKedip) * uTerang;
    if (uDunia > 0.) {
        //dunia di dalam layar terbuka seperti jendela aplikasi yang dibesarkan sampai penuh
        float b = 1. - pow(1. - uDunia, 2.2), sudut = .03 * (1. - b);
        vec2 q = abs(vUv - .5) * vec2(1.7776, 1.), h = mix(vec2(.16, .09), vec2(.8888, .5) + .004, b) - sudut;
        float d = length(max(q - h, 0.)) + min(max(q.x - h.x, q.y - h.y), 0.) - sudut;
        float a = smoothstep(.0018, -.0018, d) * smoothstep(0., .1, uDunia);
        k *= 1. - .55 * smoothstep(0., .4, uDunia) * exp(-max(d, 0.) * 9.);
        k = mix(k, texture2D(tDunia, vec2(vUv.x, 1. - vUv.y)).rgb, a);
        k += vec3(.45, .7, 1.2) * smoothstep(.0045, .0, abs(d)) * smoothstep(0., .1, uDunia) * (1. - b);
    }
    //layar sedikit meredup kalau dilihat dari samping
    vec3 v = normalize(cameraPosition - vW);
    k *= mix(.55 + .45 * smoothstep(.1, .8, v.z), 1., uDunia);
    gl_FragColor = vec4(mix(k, vec3(6., 6.4, 7.), uPutih), 1.);
}`,
        })
    }

    private phone(t: Texture) {
        return new ShaderMaterial({
            uniforms: { tMap: { value: t }, uTerang: this.layar.uTerang },
            vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
            fragmentShader: /* glsl */ `
uniform sampler2D tMap; uniform float uTerang; varying vec2 vUv;
void main() {
    vec2 q = abs(vUv - .5) * vec2(1., 2.13), b = vec2(.5, 1.065) - .1;
    if (length(max(q - b, 0.)) > .1) discard;
    gl_FragColor = vec4(texture2D(tMap, vUv).rgb * uTerang, 1.);
}`,
        })
    }

    //kamar memotret dirinya sendiri (malam & fajar) untuk pantulan di kayu, logam, dan keramik
    private async potret(gl: WebGLRenderer) {
        const pm = new PMREMGenerator(gl), o = { size: quality.small ? 128 : 256, position: L.uProbe.value }
        const ambil = (s: Object3D = this.scene) => pm.fromScene(s as never, 0, 0.05, 1000, o) as WebGLCubeRenderTarget
        const kosong = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: '#000000' }))
        const gelap = () => (this.scene.environment = ambil(kosong).texture)
        await susun(gl, () => {
            gelap()
            ambil()
        })
        gelap()
        const auto = gl.shadowMap.autoUpdate
        gl.shadowMap.autoUpdate = true
        this.suasana(0, 0)
        const a = ambil()
        this.suasana(1.75, 0)
        const b = ambil(), c = ambil()
        gl.shadowMap.autoUpdate = auto
        this.env = new EnvMix(gl, a, b, c)
        this.scene.environment = this.env.target.texture
        pm.dispose()
    }

    //semua cahaya untuk waktu t (0..1 malam, 1..2 fajar)
    private suasana(t: number, dunia: number) {
        const siang = t >= 1
        const k = L.uKuat.value, look = this.look
        const pagi = siang ? lerp(0.62, 1, smooth(1.05, 1.9, t)) : 0
        const lampu = siang ? 0.12 : 1
        k.set(siang ? 0.2 : 4, siang ? 0.5 : 2.6, siang ? 0 : 3.4, pagi * 9)
        //cahaya layar ikut warna isinya: biru untuk kode, jingga untuk dunia Awak Punyo
        this.kelas.set('#7fb2ff').lerp(new Color('#ffb27a'), siang ? 0 : dunia)
        const putih = siang ? smooth(1.09, 1.0, t) ** 1.5 : 0
        L.uTint.value[1].copy(this.kelas).lerp(new Color('#ffffff'), putih)
        k.y = lerp(k.y * (1 + dunia * 0.8), 14, putih)
        this.layar.uPutih.value = putih
        this.layar.uTerang.value = siang ? 1.5 : 1.25
        this.layar.uDunia.value = siang ? 0 : dunia
        for (const n of this.nyala) n.m.color.copy(n.warna).multiplyScalar(n.kuat * lampu)

        //matahari naik pelan. awalnya rendah supaya bayangan kisi jendela lewat di atas foto, bukan di wajah.
        //arahnya membuat sinar membelok di sudut dinding peta
        const el = siang ? 2.3 + 1.7 * smooth(1.48, 1.6, t) + 4.2 * smooth(1.7, 2, t) : 5
        arah(19, el, this.mood.sunDir)
        this.sun.color.set('#ffb877').lerp(new Color('#ffd6a6'), siang ? smooth(1.2, 2, t) : 0)
        this.sun.intensity = pagi * 15
        this.sun.position.copy(this.sun.target.position).addScaledVector(this.mood.sunDir, 8)
        this.sun.updateMatrixWorld()
        this.sun.shadow.autoUpdate = siang //malam tidak ada matahari, bayangannya tidak usah dihitung
        this.out.uniforms.uFajar.value = siang ? 1 : 0
        ;(this.out.leaves.material as MeshStandardMaterial).emissiveIntensity = siang ? 0.35 : 0
        this.dust.uniforms.uSiang.value = pagi
        this.dust.uniforms.uMalamD.value = siang ? 0 : 1
        this.steam.uniforms.uWarnaU.value.set(siang ? '#ffd2a0' : '#ffbe82')
        this.steam.uniforms.uKuatU.value = siang ? 0.4 : 0.16

        look.exposure = siang ? 1.12 : 1.35
        look.contrast = siang ? 1.03 : 1.05
        look.saturation = siang ? 1.04 : 1.06
        look.shadows.setRGB(siang ? 0.006 : 0, siang ? 0.005 : 0.004, siang ? 0.012 : 0.018)
        look.highlights.setRGB(1, siang ? 0.985 : 0.98, siang ? 0.95 : 0.95)
        look.bloom = siang ? 0.6 : 0.7
        look.bloomFrom = 1
        look.vignette = siang ? 0.3 : 0.42
        look.grain = 0.016
        look.ao = 1.1
        look.aoRadius = 0.22
        look.rays = 0
        look.fade = siang ? smooth(1.035, 1.0, t) : 0
        look.fadeColor.set('#f3f7ff')
    }

    //gambar dunia di balik monitor ke tekstur, dari sudut yang nanti dipakai kamera setelah menembus layar
    private intip(f: Frame) {
        const w = this.world
        if (!w?.ready) return false
        const { x, y } = U.uRes.value
        if (!this.rt) {
            const maks = quality.small ? 1280 : 2048
            const lebar = Math.min(maks, Math.round(Math.max(x, (y * SW) / SH)))
            this.rt = new WebGLRenderTarget(lebar, Math.round((lebar * SH) / SW), { type: HalfFloatType, samples: quality.msaa || 2, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
            this.rt.texture.anisotropy = quality.aniso
            this.layar.tDunia.value = this.rt.texture
            this.segar = false
        }
        //kartu grafis kuat: dunia di dalam layar ikut bergerak. selain itu cukup satu foto
        if (!this.segar || (quality.tier === 'tinggi' && f.t > 0.72)) {
            f.director.snapshot(w, 0, this.rt, (Math.atan(SH / 2 / this.jarak) * 360) / Math.PI, SW / SH)
            this.segar = true
        }
        return true
    }

    update(f: Frame) {
        const malam = f.t < 1
        const ada = malam && f.t > 0.6 && this.intip(f)
        const dunia = ada ? smooth(0.66, 0.88, f.t) : 0
        if (f.t < 0.5) {
            //dunia di balik layar digambar sekali begitu siap, supaya tidak tersendat saat jendelanya terbuka
            if (malam && !this.rt && this.world?.warm) this.intip(f)
            this.segar = false
        }
        this.suasana(f.t, dunia)
        //menjelang menembus layar, setelan gambar berpindah ke setelan dunia di dalamnya
        if (ada) mixLook(this.look, this.world!.look, smooth(0.78, 0.985, f.t))
        this.env.set(malam ? 0 : 1)
        this.layar.uKedip.value = f.time % 1.1 < 0.6 ? 1 : 0
        this.setel((malam ? WAKTU.malam : WAKTU.pagi) + Math.floor(f.time % 3600) / 3600)
        this.beam.set(f.camera, malam ? 0 : L.uKuat.value.w * 0.008, this.sun.color)
        this.dust.uniforms.uTinggi.value = f.director.gl.domElement.height
    }
}

const ANGKA = ['exposure', 'contrast', 'saturation', 'bloom', 'bloomFrom', 'vignette', 'grain'] as const
function mixLook(a: Look, b: Look, k: number) {
    for (const n of ANGKA) a[n] = lerp(a[n], b[n], k)
    a.shadows.lerp(b.shadows, k)
    a.highlights.lerp(b.highlights, k)
    a.ao *= 1 - k
}
