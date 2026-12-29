import { Color, DirectionalLight, PMREMGenerator, Vector3, type BufferGeometry, type Mesh, type WebGLRenderer } from 'three'
import type { Loader } from '../../engine/assets'
import { findMesh, rng } from '../../engine/geom'
import { bidik, hadapi, lebarPandang } from '../../engine/lens'
import { quality } from '../../engine/quality'
import { createLook, StageSet, type Frame } from '../../engine/StageSet'
import { Track, type Key, type Pose } from '../../engine/Track'
import { createBirds } from '../../fx/Birds'
import { Mirror } from '../../fx/Mirror'
import { createMist, type Puff } from '../../fx/Mist'
import { createMountainMaterial } from '../../fx/Mountain'
import { Tufts } from '../../fx/Plants'
import { Sky } from '../../fx/Sky'
import { createTreeMaterial, plantTrees, type Place } from '../../fx/Trees'
import { createLake } from '../../fx/Water'
import { journey, WORLD_PHASES } from '../../film/journey'
import { antara, LANGKAH, langkahDi, letak, tegak as layarTegak, ukuranLayar, type Langkah } from '../../film/langkah'
import { naik, SAMPAI, TENGAH, zona } from '../../film/zona'
import { createCinema, GAMBAR } from './cinema'
import { createGround } from './ground'
import { createHouse } from './house'

const DEG = Math.PI / 180
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
    const t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)
}
//matahari terbenam sedikit di kiri rumah makan, rendah di atas pegunungan seberang danau
const SUN = { az: -7 * DEG, el: 8 * DEG }
const { build: B, info: I } = WORLD_PHASES
const bt = (k: number) => B.start + (B.end - B.start) * k
const LAYAR = { x: -15.6, y: 5.72, z: 6.4, w: 7.7, h: 4.95, hadap: -0.2 } //layar proyektor, lihat cinema.ts

//HP tegak: selama tulisan dibaca, kamera melihat rumah makannya dari depan
const LATAR = {
    1: { p: [2.2, 3.8, 23], l: [0.6, 7, 3], fov: 42 },
    2: { p: [0, 3, 46], l: [0, 7, 0], fov: 36 },
} satisfies Record<1 | 2, Omit<Key, 't'>>
const SLIDE: Record<string, number> = { menu: 0, pesanan: 0, qris: 1, dashboard: 2 }
const dekatLayar = (k: Langkah) => (k.gambar ? 1 : 0)

//dunia Awak Punyo: tepi timur Danau Singkarak saat senja, rumah makan bagonjong dibangun di tengah sawah
export class Valley extends StageSet {
    track!: Track
    private sisi = 1 //1 = layar mendatar, 0 = tegak
    private slide = 0

    constructor() {
        super()
        this.jalur(16 / 9)
    }

    //saat bagian info, kamera berhenti tepat di depan layar proyektor dan layarnya mengisi ruang di samping tulisan
    override jalur(aspect: number) {
        const tegak = layarTegak(), arah = { turun: 0.09, geser: -0.05 }
        this.sisi = tegak ? 0 : 1
        const { lebar, tinggi } = ukuranLayar()
        const akhir: Key[] = [
            ...(tegak
                ? //HP: berhenti tepat di depan bagian layarnya, satu bagian satu langkah
                  LANGKAH.worldAwak.map((k): Key => ({ t: k.t, diam: true, ...(k.gambar ? hadapi(GAMBAR, letak(k.gambar), lebar, tinggi, 41) : LATAR[k.tulis!]) }))
                : [
                      { t: SAMPAI, ...bidik(LAYAR, zona.awak1, 41, aspect, arah) },
                      { t: TENGAH - 0.015, ...bidik(LAYAR, zona.awak1, 41, aspect, { ...arah, dekat: 1.03 }) },
                      { t: TENGAH + 0.03, ...bidik(LAYAR, zona.awak2, 41, aspect, arah) },
                      { t: I.end - 0.01, ...bidik(LAYAR, zona.awak2, 41, aspect, { ...arah, dekat: 1.03 }) },
                  ]),
            { t: 1, p: [-17, 52, 42], l: [-14, 62, -60], fov: 46 },
        ]
        const awal: Key[] = tegak
            ? [
                  { t: 0, p: [-15.5, 5.6, 95], l: [0, 8.6, 0], fov: 32 },
                  { t: B.start, p: [-11.5, 3.6, 62], l: [-2, 8, 0], fov: 35 },
                  { t: bt(0.2), p: [-13.5, 3.3, 45], l: [-1, 8, 0], fov: 38 },
                  { t: bt(0.4), p: [-15, 3.3, 31], l: [0, 6.6, 0], fov: 40 },
                  { t: bt(0.6), p: [4.6, 3.3, 30], l: [0, 8, 0], fov: 42 },
                  { t: bt(0.8), p: [16, 4.4, 28], l: [0.5, 7.6, 0], fov: 41 },
                  { t: bt(1), p: [2.2, 3.8, 23], l: [0.6, 7, 3], fov: 42 },
              ]
            : [
                  { t: 0, p: [-15.5, 5.6, 95], l: [0, 8.6, 0], fov: 32 },
                  { t: B.start, p: [-11.5, 3.6, 62], l: [0, 8.6, 0], fov: 35 },
                  { t: bt(0.2), p: [-13.5, 3.3, 45], l: [-0.5, 9, 0], fov: 38 },
                  { t: bt(0.4), p: [-15, 3.3, 31], l: [0, 6.4, 0], fov: 40 },
                  { t: bt(0.6), p: [4.6, 3.3, 30], l: [0, 8.8, 0], fov: 42 },
                  { t: bt(0.8), p: [19.5, 5, 26], l: [0.5, 7.8, 0], fov: 41 },
                  { t: bt(1), p: [2.2, 3.8, 21], l: [-0.2, 7, 3], fov: 44 },
              ]
        this.track = new Track([...awal, ...akhir])
    }

    private plants: Tufts[] = []
    private sky!: Sky
    private sun!: DirectionalLight
    private isi!: DirectionalLight
    private house!: Awaited<ReturnType<typeof createHouse>>
    private cinema!: Awaited<ReturnType<typeof createCinema>>

    protected async build(l: Loader, gl: WebGLRenderer) {
        Object.assign(this.look, createLook({ exposure: 0.98, contrast: 1.07, saturation: 1.06, bloom: 0.36, bloomFrom: 1, rays: 0.3, vignette: 0.38, ao: 1.6, aoRadius: 1.4 }))
        this.look.shadows.set(0.008, 0.013, 0.034)
        this.look.highlights.set(1, 0.985, 0.95)
        this.look.fadeColor.set('#f2c3a4')
        const m = this.mood
        m.sunDir.set(Math.sin(SUN.az) * Math.cos(SUN.el), Math.sin(SUN.el), -Math.cos(SUN.az) * Math.cos(SUN.el))
        m.fog.set(0.00055, 0.0016, 0.05, 0)
        m.wind = 0.5

        const [langit, cahaya, riak, kabut, gunung, lembah, pohon, kulit] = await Promise.all([
            l.tex('langit-senja.avif', { mip: false }),
            l.env('cahaya-senja.hdr'),
            l.tex('tex/riak.webp', { srgb: false, utuh: true }),
            l.tex('tex/kabut.webp', { srgb: false, repeat: false, utuh: true }),
            l.glb('gunung-danau.glb', true),
            l.glb('lembah.glb'),
            l.glb('pohon.glb', true),
            l.tex('tex/kelapa-c.avif'),
        ])
        const s = this.scene

        //langit: awan menyala (u=0.66 di foto) diarahkan ke posisi matahari
        const sky = new Sky({ a: langit, low: -4, rotA: (0.16 * 360 + 7) * DEG })
        sky.u.uHaze.value = 0.7
        sky.u.uHazeH.value = 11
        s.add(sky.mesh)
        const pm = new PMREMGenerator(gl)
        s.environment = pm.fromEquirectangular(cahaya).texture
        s.environmentRotation.y = 156.8 * DEG
        cahaya.dispose()

        const sun = new DirectionalLight(new Color(1, 0.6, 0.33), 3.2)
        sun.position.copy(m.sunDir).multiplyScalar(120)
        sun.castShadow = true
        sun.shadow.mapSize.set(quality.shadow, quality.shadow)
        Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 34, bottom: -30, near: 10, far: 260 })
        sun.shadow.bias = -0.0004
        sun.shadow.normalBias = 0.05
        //cahaya pengisi: langit timur yang lembayung menerangi sisi depan rumah
        const isi = new DirectionalLight(new Color(0.62, 0.6, 0.95), 1.15)
        isi.position.set(30, 42, 90)
        s.add(sun, sun.target, isi, isi.target)
        Object.assign(this, { sky, sun, isi })
        this.petang(0)

        this.mirror = new Mirror(1.05)
        const g = findMesh(gunung, 'Gunung')
        g.material = createMountainMaterial({ mist: 0.5 })
        g.frustumCulled = false
        s.add(g)
        s.add(createLake({ mirror: this.mirror, ripple: riak, radius: 3600, y: 0 }))

        const { mat } = await createGround(l, this.mirror, riak)
        for (const n of ['Tanah', 'Pinggir']) {
            const t = findMesh(lembah, n)
            t.material = mat
            t.receiveShadow = true
            s.add(t)
        }
        this.plants.push(
            new Tufts({ points: points(findMesh(lembah, 'Padi')), blades: 9, height: 0.52, width: 0.0085, spread: 0.055, lean: 0.55, root: '#3d5a1c', tip: '#9fc043', dry: '#c0b34a', seed: 4, wind: 0.34 }),
            new Tufts({ points: points(findMesh(lembah, 'Rumput')), blades: 10, height: 0.3, width: 0.0075, spread: 0.16, lean: 0.85, root: '#2c4216', tip: '#7f9a3a', dry: '#a8954a', seed: 9, wind: 0.3 }),
        )
        for (const p of this.plants) s.add(p.group)

        this.house = await createHouse(l)
        this.cinema = await createCinema(l)
        s.add(this.house.group, this.cinema.group)

        //kelapa & pisang: pembingkai di kiri-kanan, kebun di kedua sisi, sebagian di belakang rumah makan
        const { mat: mPohon, slots } = createTreeMaterial(kulit)
        const { kelapa, pisang } = groves()
        for (let i = 0; i < 3; i++) s.add(plantTrees(findMesh(pohon, `Kelapa${i + 1}`), kelapa.filter((_, k) => k % 3 === i), mPohon, slots))
        for (let i = 0; i < 2; i++) s.add(plantTrees(findMesh(pohon, `Pisang${i + 1}`), pisang.filter((_, k) => k % 2 === i), mPohon, slots))

        //kabut tipis di atas danau dan sela-sela kebun, burung pulang petang
        s.add(createMist(kabut, mist()).mesh)
        s.add(createBirds({ count: quality.small ? 13 : 23, from: [95, 34, -120], to: [-130, 47, -160], seconds: 70, size: 0.95 }))
    }

    get anchors() {
        return this.house.anchors
    }

    override calm(t: number) {
        return smooth(0, 0.05, t) * (this.sisi ? 1 : 1 - antara('worldAwak', t, dekatLayar))
    }

    //selama dibangun: rumah makan di kanan & tulisan di kiri. layar tegak: rumah di atas, tulisan di bawah
    override bingkai(t: number, aspect: number, pose: Pose): [number, number, number] {
        const k = smooth(0.02, 0.13, t) * (1 - smooth(I.start, I.start + 0.07, t))
        //sejauh apa gambar perlu dijauhkan supaya seluruh rumah (±25 m) muat
        const lebar = 2 * Math.hypot(pose.pos.x, pose.pos.z - 4) * lebarPandang(pose.fov, aspect)
        if (!this.sisi) return [0, naik('awak0') * k + antara('worldAwak', t, (l) => (l.tulis ? naik(`awak${l.tulis}`) : 0)), 1 + (Math.max(0.9, 25 / lebar) - 1) * k]
        return [0.165 * k, 0, 1 + (Math.max(1.1, 25 / 0.66 / lebar) - 1) * k]
    }

    //0 = matahari di atas pegunungan, 1 = petang: langit meredup sehingga lampu & layar proyektor menonjol
    private petang(k: number) {
        const m = this.mood
        m.sun.setRGB(3.4, 1.75, 0.85).multiplyScalar(lerp(1, 0.3, k))
        m.ambUp.setRGB(0.56, 0.53, 0.76).multiplyScalar(lerp(1, 0.62, k))
        m.ambDn.setRGB(0.22, 0.18, 0.17).multiplyScalar(lerp(1, 0.55, k))
        m.fogA.setRGB(0.27, 0.25, 0.38).multiplyScalar(lerp(1, 0.75, k))
        m.fogB.setRGB(0.86, 0.45, 0.27).multiplyScalar(lerp(1, 0.55, k))
        this.sky.u.uDim.value = lerp(1, 0.52, k)
        this.sun.intensity = lerp(3.2, 0.9, k)
        this.isi.intensity = lerp(1.15, 0.95, k)
        this.scene.environmentIntensity = lerp(0.8, 0.58, k)
    }

    //gambar di layar mengikuti langkah yang dituju. selama tulisan dibaca layarnya tidak terlihat: saat itulah gambarnya diganti
    private slideHp(t: number) {
        const k = langkahDi(journey.get())
        if (!k) this.slide = t < I.start ? 0 : this.slide
        else if (k.gambar) this.slide = SLIDE[k.id]
        else if (k.tulis === 1 && Math.abs(t - k.t) < 0.005) this.slide = 1
        return this.slide
    }

    update(f: Frame) {
        for (const p of this.plants) p.update(f.camera)
        const v = clamp((f.t - B.start) / (B.end - B.start)) * 5
        this.house.set(v)
        //layar: rancangan digambar bersama lapisan UI, menjadi aplikasi sungguhan saat lapisan frontend dipasang
        //proyektor diredupkan selama layarnya lewat di belakang tulisan, lalu menyala begitu kamera sampai di depannya
        const hp = !this.sisi
        const dekat = hp ? antara('worldAwak', f.t, dekatLayar) : smooth(SAMPAI - 0.045, SAMPAI, f.t) * (1 - smooth(I.end, I.end + 0.025, f.t))
        const nyala = lerp(lerp(0.42, 0.06, smooth(4.2, 4.8, v) * (1 - smooth(I.end, I.end + 0.025, f.t))), 1, dekat)
        //selama dibaca, layarnya tidak berpendar dan sudut gambarnya tidak digelapkan
        this.look.bloomFrom = lerp(1, 8, dekat)
        this.look.vignette = lerp(0.38, hp ? 0 : 0.1, dekat)
        this.look.netral = hp ? dekat : 0
        const gambar = hp ? this.slideHp(f.t) : Math.min(3, Math.floor(clamp((f.t - I.start - 0.09) / (I.end - I.start - 0.09)) * 4))
        this.cinema.set(smooth(0, 0.95, v), smooth(3.1, 3.85, v), gambar, nyala, f.still ? Infinity : f.dt, this.look.netral)
        this.look.fade = smooth(0.925, 0.995, f.t)
        //senja turun sedikit demi sedikit sejak lampu menyala, terang lagi saat kamera naik ke awan
        this.petang((0.3 * smooth(4, 5, v) + 0.7 * smooth(I.start, I.start + 0.1, f.t)) * (1 - smooth(0.88, 0.96, f.t)))
        //baru menyala setelah kamera keluar dari layar monitor, supaya sambungannya tidak terasa
        const masuk = smooth(0, 0.06, f.t)
        this.look.ao = 1.6 * masuk
        this.look.rays = 0.3 * masuk
    }
}

function points(m: Mesh<BufferGeometry>) {
    m.updateMatrixWorld(true)
    const a = m.geometry.getAttribute('position'), out = new Float32Array(a.count * 3), v = new Vector3()
    for (let i = 0; i < a.count; i++) v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).toArray(out, i * 3)
    return out
}

function mist(): Puff[] {
    const r = rng(12)
    const out: Puff[] = []
    for (let i = 0; i < 26; i++) {
        const z = -60 - r() ** 1.4 * 520, w = 90 + r() * 150 - z * 0.12
        out.push({ x: (r() - 0.5) * (260 - z * 1.3), y: 2 + r() * 5 - z * 0.008, z, w, h: 9 + r() * 12 - z * 0.02, a: 0.34 + r() * 0.3 })
    }
    for (let i = 0; i < 22; i++) {
        const s = r() < 0.5 ? -1 : 1
        out.push({ x: s * (34 + r() * 50), y: 2.6 + r() * 1.6, z: -10 + r() * 100, w: 26 + r() * 26, h: 3.4 + r() * 3.4, a: 0.2 + r() * 0.2 })
    }
    return out
}

//susunan pohon: yang penting untuk komposisi ditaruh tangan, sisanya diacak di kebun
function groves() {
    const r = rng(31)
    const kelapa: Place[] = [
        { x: -30, y: 1.2, z: -6, r: 0.4, s: 1.05 },
        { x: -34, y: 1.1, z: 3, r: 2.2, s: 1 },
        { x: -27.5, y: 1.2, z: -13, r: 4, s: 1.05 },
        { x: 29.5, y: 1.2, z: -9, r: 1.5, s: 1.05 },
        { x: 33, y: 1.2, z: 1, r: 3.4, s: 1 },
        { x: 31, y: 1.3, z: 8, r: 5.2, s: 1.1 },
        { x: -38, y: 1.2, z: 12, r: 1.1, s: 1 },
        { x: -21, y: 1.1, z: -21, r: 2.7, s: 0.95 },
        { x: 24, y: 1, z: -21, r: 0.2, s: 1 },
    ]
    const pisang: Place[] = [
        { x: -25.6, y: 1.9, z: -9, r: 1, s: 1.15 },
        { x: 24.5, y: 1.9, z: -5, r: 3, s: 1.2 },
        { x: 25, y: 1.9, z: 5, r: 5, s: 1 },
        { x: -31, y: 1.3, z: 8, r: 5, s: 1.1 },
        { x: 30, y: 1.4, z: 12, r: 4, s: 1.1 },
        { x: 16.5, y: 1.9, z: -9, r: 2, s: 1 },
    ]
    const tanah = (z: number) => 1.1 + 0.03 * Math.max(0, z - 15)
    for (const sisi of [-1, 1])
        for (let i = 0; i < 40; i++) {
            const z = -16 + r() * 108
            const x = sisi * (56 + 0.12 * Math.max(0, z - 30) + r() ** 1.5 * 38)
            const o = { x, y: tanah(z), z, r: r() * 6.28, s: 0.85 + r() * 0.35 }
            if (r() < 0.5) kelapa.push(o)
            else pisang.push({ ...o, x: x - sisi * 3, s: 1.2 + r() * 0.6 })
        }
    return { kelapa, pisang }
}
