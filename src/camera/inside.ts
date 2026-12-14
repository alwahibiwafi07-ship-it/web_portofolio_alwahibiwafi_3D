import { Vector3 } from 'three'
import type { SegmentId, WorldId } from '../scene/journey'

//susunan ruang "dalam layar" + titik kunci kamera di dalamnya
//semua angka meter. sudut theta diukur dari +z ke arah +x (theta 90 = sisi +x menara)

export type Key = {
    seg: SegmentId
    t: number //progres lokal di segmen
    pos: Vector3
    look: Vector3 //titik yang dilihat
}

const DEG = Math.PI / 180

//titik nol ruang dalam, jauh dari kamar supaya tidak pernah tumpang tindih
export const INSIDE_ORIGIN = new Vector3(0, 0, -1000)

//gerbang = layar monitor (0,60 x 0,34 m) diperbesar
export const GATE_W = 16
export const GATE_H = (GATE_W * 0.34) / 0.6
export const ENTRY_GATE = INSIDE_ORIGIN.clone().add(new Vector3(0, 10, 200))

//orbit kamera saat build: [t lokal, bagian dari sapuan, jarak, tinggi, tinggi titik pandang]
const BUILD: readonly [number, number, number, number, number][] = [
    [0.12, 0, 46, 15, 0.5],
    [0.236, 0.2, 48, 12.5, 3],
    [0.352, 0.42, 50, 14.5, 7],
    [0.468, 0.63, 54, 17.5, 11],
    [0.584, 0.83, 60, 22, 16],
]
//jeda info: menara di kanan frame, ruang kosong di kiri
const INFO = { t0: 0.74, t1: 0.88, r: 60, h: 15, lookY: 12, side: 17, extra: 6, drift: 1.5 }
const TRANSIT = 190 //jarak dari posisi info ke awal build dunia berikutnya
const START_THETA = 20 //sudut awal build (kanonik), dikali arah orbit

//dir 1 = kamera bergeser ke kanan (rute belok kiri), -1 = sebaliknya
const SPECS: readonly { id: WorldId; dir: 1 | -1; sweep: number }[] = [
    { id: 'worldAwak', dir: 1, sweep: 80 },
    //dir -1: Routinely di posisi bekas dunia Post Now. dengan dir 1 lorong berbalik dan menembus dunia Awak (±40 m dari menaranya)
    { id: 'worldRoutinely', dir: -1, sweep: 60 },
]

//facing = arah sisi depan (+z lokal) dunia dalam derajat, diukur dari +z ke +x; dipakai sebagai rotation.y grup dunia
export type WorldLayout = { id: WorldId; center: Vector3; dir: 1 | -1; infoPos: Vector3; infoLook: Vector3; facing: number }

const polar = (c: Vector3, thetaDeg: number, r: number, h: number) =>
    new Vector3(c.x + r * Math.sin(thetaDeg * DEG), c.y + h, c.z + r * Math.cos(thetaDeg * DEG))

const flat = (v: Vector3) => {
    const o = new Vector3(v.x, 0, v.z)
    return o.normalize()
}

//arah hadap (derajat) dari vektor datar, 180 = ke -z
const heading = (v: Vector3) => Math.atan2(v.x, v.z) / DEG

function build() {
    const keys: Key[] = []
    const worlds: WorldLayout[] = []

    //kamera muncul dari gerbang sambil maju ke -z
    const g0 = ENTRY_GATE.clone().add(new Vector3(0, 0, -0.5))
    keys.push({ seg: 'worldAwak', t: 0, pos: g0, look: g0.clone().add(new Vector3(0, -0.06, -1)) })

    let psi = 180
    let prevEnd = g0
    let center = INSIDE_ORIGIN.clone()
    let prevInfo: Vector3 | null = null
    let prevDir: Vector3 | null = null

    for (const s of SPECS) {
        const theta0 = START_THETA * s.dir + (psi - 180)
        if (prevInfo && prevDir) {
            const b = prevInfo.clone().addScaledVector(prevDir, TRANSIT)
            center = new Vector3(b.x - 46 * Math.sin(theta0 * DEG), 0, b.z - 46 * Math.cos(theta0 * DEG))
        }
        const c = center
        const tower = (y: number) => new Vector3(c.x, y, c.z)
        const b0 = polar(c, theta0, BUILD[0][2], BUILD[0][3])

        //tiba: terbang masuk ke awal orbit
        const mid = prevEnd.clone().lerp(b0, 0.62).add(new Vector3(0, 6, 0))
        keys.push({ seg: s.id, t: 0.06, pos: mid, look: tower(8) })

        //build: orbit + naik pelan, pandangan ikut lapisan yang sedang dibangun
        for (const [t, f, r, h, ly] of BUILD) {
            keys.push({ seg: s.id, t, pos: polar(c, theta0 + s.dir * s.sweep * f, r, h), look: tower(ly) })
        }

        //info: hampir diam, titik pandang digeser ke kiri menara
        const thInfo = theta0 + s.dir * (s.sweep + INFO.extra)
        const info0 = polar(c, thInfo, INFO.r, INFO.h)
        const top = tower(INFO.lookY)
        const v = flat(top.clone().sub(info0))
        const right = new Vector3(-v.z, 0, v.x)
        const infoLook = top.clone().addScaledVector(right, -INFO.side)
        const info1 = polar(c, thInfo + s.dir * INFO.drift, INFO.r - 0.5, INFO.h + 0.3)
        const end = polar(c, theta0 + s.dir * s.sweep, 55, 17)
        keys.push({ seg: s.id, t: 0.7, pos: end, look: infoLook.clone().lerp(top, 0.35) })
        keys.push({ seg: s.id, t: INFO.t0, pos: info0, look: infoLook })
        keys.push({ seg: s.id, t: INFO.t1, pos: info1, look: infoLook.clone() })

        //berangkat: jarak fase info dipertahankan, melebar ke kiri menara lalu maju melewatinya
        //titik dep (untuk arah dunia berikutnya) tetap, kamera sendiri bergeser lebih jauh ke kiri supaya tidak memotong menara
        const dir = flat(infoLook.clone().sub(info1))
        const left = new Vector3(v.z, 0, -v.x)
        const at = (side: number, ahead: number, up: number) => info1.clone().addScaledVector(left, side).addScaledVector(dir, ahead).add(new Vector3(0, up, 0))
        const aim = (pos: Vector3, drop: number) => pos.clone().addScaledVector(dir, 100).add(new Vector3(0, -drop, 0))
        const k1 = at(5, 0, 0.2)
        const k2 = at(17, 16, 4)
        const dep = at(22, 55, 9)
        keys.push({ seg: s.id, t: 0.92, pos: k1, look: infoLook.clone().addScaledVector(left, 5) })
        keys.push({ seg: s.id, t: 0.965, pos: k2, look: aim(k2, 4.5) })
        keys.push({ seg: s.id, t: 1, pos: dep, look: aim(dep, 8) })

        //sisi +x lokal (tempat layar fasad) selalu menghadap kamera saat info, apa pun arah orbitnya
        //dir 1: sama persis dengan rumus lama (theta0 - START_THETA). dir -1: kamera melihat sisi +x, bukan sisi belakang layar
        const facing = thInfo - (s.sweep + INFO.extra + START_THETA)
        worlds.push({ id: s.id, center: c.clone(), dir: s.dir, infoPos: info0, infoLook, facing })
        psi = heading(dir)
        prevEnd = dep
        prevInfo = info1
        prevDir = dir
    }

    //lorong: lurus sebentar, belok kanan sedikit, lalu belok kiri panjang sampai menghadap +z (kembali), lurus ke gerbang keluar
    const route: Vector3[] = []
    const step = 1
    let p = prevEnd.clone()
    let h = psi
    const drop = { from: p.y, to: 11, len: 60 }
    let s = 0
    const push = () => {
        const k = Math.min(1, s / drop.len)
        const e = k * k * (3 - 2 * k)
        route.push(new Vector3(p.x, drop.from + (drop.to - drop.from) * e, p.z))
    }
    const advance = (len: number, turn: number) => {
        //turn = derajat per meter (positif = belok kiri)
        for (let i = 0; i < len; i += step) {
            h += turn * step
            p = p.clone().add(new Vector3(Math.sin(h * DEG) * step, 0, Math.cos(h * DEG) * step))
            s += step
            push()
        }
    }
    push()
    const R = 90
    const toSouth = ((360 - h) % 360 + 360) % 360
    advance(40, 0)
    const rightLen = Math.round(25 * DEG * R)
    advance(rightLen, -25 / rightLen)
    const leftDeg = toSouth + 25
    const leftLen = Math.round(leftDeg * DEG * R)
    advance(leftLen, leftDeg / leftLen)
    //rapikan arah akhir supaya pas ke +z
    h = 0
    advance(120, 0)

    const total = route.length - 1
    const at = (f: number) => route[Math.min(total, Math.max(0, Math.round(f * total)))]
    const lookAhead = (f: number) => at(Math.min(1, f + 25 / total)).clone()

    //jatah: lorong 150vh + setengah keluar layar 50vh
    const tunnelKeys: [SegmentId, number, number][] = [
        ['tunnel', 0.2, 0.15],
        ['tunnel', 0.4, 0.3],
        ['tunnel', 0.6, 0.45],
        ['tunnel', 0.8, 0.6],
        ['tunnel', 1, 0.75],
        ['portalOut', 0.25, 0.875],
    ]
    for (const [seg, t, f] of tunnelKeys) keys.push({ seg, t, pos: at(f).clone(), look: lookAhead(f) })

    //titik tembus keluar: 1 m sebelum bidang gerbang, menghadap +z
    const last = at(1).clone()
    const exitGate = last.clone().add(new Vector3(0, 0, 1))
    keys.push({ seg: 'portalOut', t: 0.5, pos: last, look: last.clone().add(new Vector3(0, 0, 10)) })

    return { keys, worlds, exitGate, route }
}

const built = build()

export const INSIDE_KEYS: readonly Key[] = built.keys
export const WORLD_LAYOUT: readonly WorldLayout[] = built.worlds
export const EXIT_GATE = built.exitGate
//rute lorong (titik tiap 1 m), dari akhir dunia terakhir sampai gerbang keluar
export const TUNNEL_ROUTE: readonly Vector3[] = built.route

export function worldLayout(id: WorldId): WorldLayout {
    return WORLD_LAYOUT.find((w) => w.id === id)!
}
