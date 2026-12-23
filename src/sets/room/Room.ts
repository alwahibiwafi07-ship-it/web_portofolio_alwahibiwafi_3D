import {
    AdditiveBlending,
    Color,
    DirectionalLight,
    DoubleSide,
    FrontSide,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    NormalBlending,
    PMREMGenerator,
    PlaneGeometry,
    ShaderMaterial,
    Vector3,
    type BufferGeometry,
    type Object3D,
    type Texture,
    type WebGLCubeRenderTarget,
    type WebGLRenderer,
} from 'three'
import type { Loader } from '../../engine/assets'
import { toFloat } from '../../engine/geom'
import { quality } from '../../engine/quality'
import { StageSet, type Frame } from '../../engine/StageSet'
import { Track } from '../../engine/Track'
import { EnvMix } from '../../fx/EnvMix'
import { GLSL_COMMON, shared } from '../../fx/uniforms'
import { createBeam, createDust, createSteam } from './air'
import data from './data.json'
import { L, roomMaterial, type RoomMat } from './light'
import { createOutside } from './outside'
import { createPhotos, mapPhotos } from './photos'
import { createMonitor, createPhone, type Screen } from './screens'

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

export class Room extends StageSet {
    override near = 0.02
    override far = 1200
    override parallax = 0.05
    override handheld = 1.2

    //malam: kamera masuk dari sudut kamar lalu menembus layar monitor
    track = new Track([
        { t: 0, p: [-1.85, 1.5, 3.55], l: [0.42, 1.1, 0.4], fov: 37, f: 3.9, b: 1.2 },
        { t: 0.55, p: [-1.4, 1.42, 3.2], l: [0.55, 1.12, 0.35], fov: 36, f: 3.4, b: 1.4 },
        { t: 0.8, p: [0.1, 1.3, 2.0], l: [0.82, 1.17, 0.3], fov: 36, f: 1.9, b: 1.6 },
        { t: 1, p: [SX, SY, SZ + 0.6], l: [SX, SY, SZ], fov: 36, f: 0.6, b: 0 },
    ])
    //fajar: mundur dari monitor, lalu dinding tentang, peta asal, dan meja di dekat jendela
    private day = new Track([
        { t: 1, p: [SX, SY, SZ + 0.6], l: [SX, SY, SZ], fov: 36, f: 0.6, b: 0 },
        { t: 1.2, p: [-0.4, 1.45, 3.7], l: [0.1, 1.2, 0.2], fov: 38, f: 3.6, b: 0.8 },
        { t: 1.36, p: [-1.5, 1.52, 2.35], l: [-1.55, 1.42, 0], fov: 36, f: 2.4, b: 1 },
        { t: 1.6, p: [-3.1, 1.55, 2.5], l: [-3.3, 1.5, 0], fov: 38, f: 2.4, b: 1 },
        { t: 1.86, p: [-0.75, 1.2, 1.5], l: [0.42, 0.92, 0.45], fov: 36, f: 1.3, b: 2 },
        { t: 2, p: [-0.7, 1.18, 1.45], l: [0.45, 0.93, 0.47], fov: 36, f: 1.3, b: 2 },
    ])

    private sun = new DirectionalLight('#ffa35c', 0)
    private out = createOutside()
    private beam = createBeam()
    private lampu = new Vector3(...data.letak.bohlam)
    private dust = createDust(this.lampu)
    private steam = createSteam(new Vector3(0.6, 0.83, 0.36))
    private env!: EnvMix
    private screens: Screen[] = []
    private nyala: { m: MeshBasicMaterial; lapis: number; warna: Color; kuat: number }[] = []
    private jarum: { o: Object3D; dasar: number; per: number }[] = []
    private linen!: MeshStandardMaterial
    private kelas = new Color()
    readonly layar: Record<string, { value: unknown }> = {
        ...shared(),
        tKode: { value: null },
        tDunia: { value: null },
        uDunia: { value: 0 }, //0 = kode, 1 = dunia di dalam layar
        uTerang: { value: 1 },
        uPutih: { value: 0 },
    }

    override trackAt(t: number) {
        return t < 1 ? this.track : this.day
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
        this.screens.push(kode, hp)
        this.layar.tKode.value = kode.texture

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
            const j = /(houd|minute|second)_hand/.exec(n)
            if (j) this.putarJarum(m, j[1])
        }

        //matahari sungguhan: bayangan kusen & ranting bergerak di dinding
        const s = this.sun
        s.castShadow = true
        s.shadow.mapSize.setScalar(quality.shadow)
        Object.assign(s.shadow.camera, { left: -3.9, right: 3.9, top: 2.3, bottom: -2.3, near: 1, far: 16 })
        s.shadow.bias = -0.0004
        s.shadow.normalBias = 0.006
        s.shadow.radius = 2.5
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

    private putarJarum(m: Mesh, jenis: string) {
        //poros jarum ada di tengah muka jam
        const g = m.geometry
        g.computeBoundingBox()
        this.jarum.push({ o: m, dasar: 0, per: jenis === 'houd' ? 12 : jenis === 'minute' ? 1 : 1 / 60 })
    }

    private monitor() {
        return new ShaderMaterial({
            uniforms: this.layar,
            vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }',
            fragmentShader: /* glsl */ `
${GLSL_COMMON}
uniform sampler2D tKode; uniform sampler2D tDunia; uniform float uDunia; uniform float uTerang; uniform float uPutih;
varying vec2 vUv; varying vec3 vW;
void main() {
    vec3 k = texture2D(tKode, vUv).rgb * uTerang;
    if (uDunia > 0.) {
        //dunia di dalam layar muncul seperti membuka: dari tengah ke tepi
        vec2 q = vUv - .5;
        float r = length(q * vec2(1.78, 1.)), a = smoothstep(r - .12, r + .12, uDunia * 1.25 - .08);
        k = mix(k, texture2D(tDunia, vec2(vUv.x, 1. - vUv.y)).rgb, a);
        k += vec3(.35, .6, 1.) * a * (1. - a) * 1.6;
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
        const ambil = () => pm.fromScene(this.scene, 0, 0.05, 1000, o) as WebGLCubeRenderTarget
        const kosong = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ color: '#000000' }))
        this.scene.environment = (pm.fromScene(kosong as never, 0, 0.05, 1000, o) as WebGLCubeRenderTarget).texture
        const auto = gl.shadowMap.autoUpdate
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
        const putih = siang ? smooth(1.13, 1.0, t) : 0
        L.uTint.value[1].copy(this.kelas).lerp(new Color('#ffffff'), putih)
        k.y = lerp(k.y * (1 + dunia * 0.8), 14, putih)
        this.layar.uPutih.value = putih
        this.layar.uTerang.value = siang ? 1.5 : 1.25
        this.layar.uDunia.value = siang ? 0 : dunia
        for (const n of this.nyala) n.m.color.copy(n.warna).multiplyScalar(n.kuat * lampu)

        //matahari naik pelan selama bagian fajar
        const el = siang ? lerp(5, 8.5, smooth(1.1, 2, t)) : 5
        arah(22, el, this.mood.sunDir)
        this.sun.color.set('#ffb877').lerp(new Color('#ffd6a6'), siang ? smooth(1.2, 2, t) : 0)
        this.sun.intensity = pagi * 15
        this.sun.position.copy(this.sun.target.position).addScaledVector(this.mood.sunDir, 8)
        this.sun.updateMatrixWorld()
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
        look.grain = 0.03
        look.ao = 1.1
        look.aoRadius = 0.22
        look.rays = 0
        look.fade = putih * 0
        look.fadeColor.set('#f3f7ff')
    }

    update(f: Frame) {
        const dunia = f.t < 1 ? smooth(0.66, 0.9, f.t) : 0
        this.suasana(f.t, dunia)
        this.env.set(f.t < 1 ? 0 : 1)
        this.scene.environmentIntensity = 1
        for (const s of this.screens) s.update(f.time)
        const jam = f.t < 1 ? WAKTU.malam : WAKTU.pagi
        void jam
        this.beam.set(f.camera, f.t < 1 ? 0 : L.uKuat.value.w * 0.008, this.sun.color)
        this.dust.uniforms.uTinggi.value = f.director.gl.domElement.height
        this.scene.traverse(() => undefined)
    }
}
