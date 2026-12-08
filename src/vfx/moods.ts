import { Color, Vector3 } from 'three'
import { gp } from '../camera/path'
import type { WorldId } from '../scene/journey'

//preset suasana. warna hex sRGB. dicampur halus mengikuti progres, tanpa alokasi per frame

export type MoodKey = 'room' | 'gate' | WorldId | 'tunnel'

type MoodDef = {
    fog: string //warna kabut = latar jauh
    fogNear: number
    fogFar: number
    zenith: string
    horizon: string
    ground: string
    sunColor: string //warna cakram matahari/bulan di langit
    sunSize: number //radius sudut (radian)
    glow: number //kuat cahaya sekitar matahari
    stars: number
    cloud: number
    cloudColor: string
    hemiSky: string
    hemiGround: string
    hemiI: number
    lightColor: string
    lightI: number
    lightDir: [number, number, number] //arah menuju matahari
    exposure: number //pengali exposure dasar renderer
    bloom: number
    vignette: number
}

export const ROOM_BG = '#0a1120'

const DEFS: Record<MoodKey, MoodDef> = {
    //kamar tidak memakai nilai ini kecuali latar, exposure, bloom, vignette
    room: { fog: ROOM_BG, fogNear: 100, fogFar: 200, zenith: ROOM_BG, horizon: ROOM_BG, ground: ROOM_BG, sunColor: '#000000', sunSize: 0.01, glow: 0, stars: 0, cloud: 0, cloudColor: '#000000', hemiSky: '#7d93c9', hemiGround: '#2a2018', hemiI: 0, lightColor: '#8fb0ff', lightI: 0, lightDir: [0.4, 0.6, -0.6], exposure: 1, bloom: 0.5, vignette: 0.55 },
    //ambang layar: biru malam dingin
    gate: { fog: '#101c38', fogNear: 60, fogFar: 330, zenith: '#070d22', horizon: '#16254a', ground: '#0c1428', sunColor: '#a9c1ff', sunSize: 0.02, glow: 0.3, stars: 0.6, cloud: 0, cloudColor: '#1b2a4a', hemiSky: '#7d93c9', hemiGround: '#1a2238', hemiI: 0.9, lightColor: '#a9c1ff', lightI: 0.8, lightDir: [0.3, 0.7, 0.5], exposure: 1, bloom: 0.6, vignette: 0.55 },
    //senja hangat merah-emas, matahari rendah dari belakang-kiri
    worldAwak: { fog: '#8a3f2a', fogNear: 90, fogFar: 620, zenith: '#2a1633', horizon: '#9a4630', ground: '#3b1a12', sunColor: '#ffcf8a', sunSize: 0.045, glow: 1, stars: 0.12, cloud: 0.65, cloudColor: '#ff9a6a', hemiSky: '#ffb38a', hemiGround: '#3a1a12', hemiI: 1.05, lightColor: '#ffb36b', lightI: 2.5, lightDir: [-0.62, 0.26, 0.74], exposure: 1, bloom: 0.55, vignette: 0.55 },
    //malam ungu neon, bulan magenta, bintang
    worldPostNow: { fog: '#24134f', fogNear: 80, fogFar: 560, zenith: '#080418', horizon: '#341b6a', ground: '#0e0820', sunColor: '#ff5fe0', sunSize: 0.032, glow: 0.55, stars: 1, cloud: 0.25, cloudColor: '#5b3fa8', hemiSky: '#9b87ff', hemiGround: '#140b28', hemiI: 0.9, lightColor: '#b79cff', lightI: 1.3, lightDir: [0.35, 0.55, -0.62], exposure: 1, bloom: 0.95, vignette: 0.6 },
    //pagi pastel: peach ke biru muda
    worldRoutinely: { fog: '#e6d5cb', fogNear: 120, fogFar: 760, zenith: '#86bff0', horizon: '#ffd6b8', ground: '#cfd9e4', sunColor: '#fff3d6', sunSize: 0.05, glow: 0.7, stars: 0, cloud: 0.75, cloudColor: '#ffffff', hemiSky: '#ffffff', hemiGround: '#b9cbb4', hemiI: 1.2, lightColor: '#fff1d6', lightI: 2, lightDir: [0.5, 0.52, 0.45], exposure: 1.05, bloom: 0.25, vignette: 0.3 },
    //lorong skill: gelap, aksen bercahaya (dari benda emissive + bloom)
    tunnel: { fog: '#05080f', fogNear: 25, fogFar: 170, zenith: '#02040a', horizon: '#070d1a', ground: '#02030a', sunColor: '#000000', sunSize: 0.01, glow: 0, stars: 0.35, cloud: 0, cloudColor: '#000000', hemiSky: '#5b7bd6', hemiGround: '#05080f', hemiI: 0.6, lightColor: '#7dd3fc', lightI: 0, lightDir: [0.3, 0.8, 0.4], exposure: 1, bloom: 1.15, vignette: 0.7 },
}

//keadaan hasil campuran (objek tunggal, diubah di tempat)
export type MoodState = {
    fog: Color
    fogNear: number
    fogFar: number
    zenith: Color
    horizon: Color
    ground: Color
    sunColor: Color
    sunSize: number
    glow: number
    stars: number
    cloud: number
    cloudColor: Color
    hemiSky: Color
    hemiGround: Color
    hemiI: number
    lightColor: Color
    lightI: number
    lightDir: Vector3
    exposure: number
    bloom: number
    vignette: number
}

type Compiled = MoodState

function compile(d: MoodDef): Compiled {
    return {
        fog: new Color(d.fog), fogNear: d.fogNear, fogFar: d.fogFar,
        zenith: new Color(d.zenith), horizon: new Color(d.horizon), ground: new Color(d.ground),
        sunColor: new Color(d.sunColor), sunSize: d.sunSize, glow: d.glow, stars: d.stars, cloud: d.cloud, cloudColor: new Color(d.cloudColor),
        hemiSky: new Color(d.hemiSky), hemiGround: new Color(d.hemiGround), hemiI: d.hemiI,
        lightColor: new Color(d.lightColor), lightI: d.lightI, lightDir: new Vector3(...d.lightDir).normalize(),
        exposure: d.exposure, bloom: d.bloom, vignette: d.vignette,
    }
}

const COMPILED = {} as Record<MoodKey, Compiled>
for (const k of Object.keys(DEFS) as MoodKey[]) COMPILED[k] = compile(DEFS[k])

export function createMoodState(): MoodState {
    return compile(DEFS.room)
}

//titik perpindahan: antara dua titik = campuran halus (smoothstep)
//perpindahan antar dunia terjadi di fase depart + awal arrive dunia berikutnya
const STOPS: readonly [number, MoodKey][] = [
    [gp('worldAwak', 0), 'gate'],
    [gp('worldAwak', 0.07), 'worldAwak'],
    [gp('worldAwak', 0.9), 'worldAwak'],
    [gp('worldPostNow', 0.08), 'worldPostNow'],
    [gp('worldPostNow', 0.9), 'worldPostNow'],
    [gp('worldRoutinely', 0.08), 'worldRoutinely'],
    [gp('worldRoutinely', 0.9), 'worldRoutinely'],
    [gp('tunnel', 0.12), 'tunnel'],
    [gp('portalOut', 0.3), 'tunnel'],
    [gp('portalOut', 0.5), 'gate'],
]

export function lerpMood(out: MoodState, a: Compiled, b: Compiled, f: number) {
    out.fog.copy(a.fog).lerp(b.fog, f)
    out.fogNear = a.fogNear + (b.fogNear - a.fogNear) * f
    out.fogFar = a.fogFar + (b.fogFar - a.fogFar) * f
    out.zenith.copy(a.zenith).lerp(b.zenith, f)
    out.horizon.copy(a.horizon).lerp(b.horizon, f)
    out.ground.copy(a.ground).lerp(b.ground, f)
    out.sunColor.copy(a.sunColor).lerp(b.sunColor, f)
    out.sunSize = a.sunSize + (b.sunSize - a.sunSize) * f
    out.glow = a.glow + (b.glow - a.glow) * f
    out.stars = a.stars + (b.stars - a.stars) * f
    out.cloud = a.cloud + (b.cloud - a.cloud) * f
    out.cloudColor.copy(a.cloudColor).lerp(b.cloudColor, f)
    out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, f)
    out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, f)
    out.hemiI = a.hemiI + (b.hemiI - a.hemiI) * f
    out.lightColor.copy(a.lightColor).lerp(b.lightColor, f)
    out.lightI = a.lightI + (b.lightI - a.lightI) * f
    out.lightDir.copy(a.lightDir).lerp(b.lightDir, f).normalize()
    out.exposure = a.exposure + (b.exposure - a.exposure) * f
    out.bloom = a.bloom + (b.bloom - a.bloom) * f
    out.vignette = a.vignette + (b.vignette - a.vignette) * f
}

//isi out dengan suasana untuk progres p di dalam layar. mengembalikan kunci mood terdekat
export function moodAt(p: number, out: MoodState): MoodKey {
    let i = 0
    while (i < STOPS.length - 2 && p >= STOPS[i + 1][0]) i++
    const [pa, ka] = STOPS[i]
    const [pb, kb] = STOPS[i + 1]
    let f = pb > pa ? (p - pa) / (pb - pa) : 1
    f = f < 0 ? 0 : f > 1 ? 1 : f
    f = f * f * (3 - 2 * f)
    lerpMood(out, COMPILED[ka], COMPILED[kb], f)
    noteMix(ka, kb, f)
    return f < 0.5 ? ka : kb
}

//suasana kamar (tanpa campuran)
export function roomMood(out: MoodState) {
    lerpMood(out, COMPILED.room, COMPILED.room, 0)
    noteMix('room', 'room', 0)
}

//keadaan bersama, diisi Atmosphere tiap frame, dibaca Sky / PostFX
export const moodState: MoodState = createMoodState()

//info campuran terakhir dari moodAt, untuk bobot per mood (pengatur opasitas partikel, dll)
const mixInfo: { a: MoodKey; b: MoodKey; f: number } = { a: 'gate', b: 'gate', f: 0 }

//bobot 0..1 sebuah mood pada progres terakhir yang dihitung moodAt
export function moodWeight(key: MoodKey): number {
    return (mixInfo.a === key ? 1 - mixInfo.f : 0) + (mixInfo.b === key ? mixInfo.f : 0)
}

export function noteMix(a: MoodKey, b: MoodKey, f: number) {
    mixInfo.a = a
    mixInfo.b = b
    mixInfo.f = f
}
