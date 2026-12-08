import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three'
import { segmentRange, type SegmentId, type Space } from '../scene/journey'
import type { RoomAnchors } from '../scene/roomAnchors'
import { Pchip } from './pchip'
import { INSIDE_KEYS, type Key } from './inside'

//jalur kamera: titik kunci (posisi + titik pandang) per segmen
//posisi = CatmullRomCurve3 centripetal per ruang (kamar masuk, dalam layar, kamar pulang)
//tempo = progres -> panjang lintasan lewat interpolasi monoton (jeda = dua titik kunci berdekatan)
//arah pandang = yaw/pitch diinterpolasi monoton, jadi tidak pernah berguling dan belokan 180 derajat aman

export const gp = (seg: SegmentId, t: number) => {
    const r = segmentRange(seg)
    return r.start + (r.end - r.start) * t
}

const SAMPLES_PER_SPAN = 64

export class Piece {
    readonly space: Space
    readonly p0: number
    readonly p1: number
    readonly curve: CatmullRomCurve3
    readonly keys: readonly Key[]
    readonly keyP: number[]
    readonly length: number
    private readonly lens: Float64Array
    private readonly n: number
    private readonly timing: Pchip
    private readonly yaw: Pchip
    private readonly pitch: Pchip

    constructor(space: Space, keys: readonly Key[]) {
        this.space = space
        this.keys = keys
        this.keyP = keys.map((k) => gp(k.seg, k.t))
        this.p0 = this.keyP[0]
        this.p1 = this.keyP[this.keyP.length - 1]
        this.curve = new CatmullRomCurve3(
            keys.map((k) => k.pos),
            false,
            'centripetal',
        )
        //tabel panjang lintasan
        const spans = keys.length - 1
        this.n = spans * SAMPLES_PER_SPAN
        this.lens = new Float64Array(this.n + 1)
        const a = new Vector3()
        const b = new Vector3()
        this.curve.getPoint(0, a)
        for (let i = 1; i <= this.n; i++) {
            this.curve.getPoint(i / this.n, b)
            this.lens[i] = this.lens[i - 1] + a.distanceTo(b)
            a.copy(b)
        }
        this.length = this.lens[this.n]
        const keyS = keys.map((_, i) => this.lens[i * SAMPLES_PER_SPAN])
        this.timing = new Pchip(this.keyP, keyS)

        //yaw/pitch tiap kunci, yaw dibuka (unwrap) supaya belok lewat jalan terpendek antar kunci
        const yaws: number[] = []
        const pitches: number[] = []
        const d = new Vector3()
        for (const k of keys) {
            d.subVectors(k.look, k.pos)
            let y = Math.atan2(-d.x, -d.z)
            if (yaws.length) {
                const prev = yaws[yaws.length - 1]
                while (y - prev > Math.PI) y -= Math.PI * 2
                while (y - prev < -Math.PI) y += Math.PI * 2
            }
            yaws.push(y)
            const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
            pitches.push(Math.max(-1.45, Math.min(1.45, pitch)))
        }
        this.yaw = new Pchip(this.keyP, yaws)
        this.pitch = new Pchip(this.keyP, pitches)
    }

    //posisi di jarak lintasan s
    pointAtS(s: number, out: Vector3) {
        const { lens, n } = this
        if (s <= 0) return this.curve.getPoint(0, out)
        if (s >= this.length) return this.curve.getPoint(1, out)
        let lo = 0
        let hi = n
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1
            if (lens[mid] <= s) lo = mid
            else hi = mid
        }
        const span = lens[hi] - lens[lo]
        const f = span > 0 ? (s - lens[lo]) / span : 0
        return this.curve.getPoint((lo + f) / n, out)
    }

    evaluate(p: number, out: Vector3, euler: Euler) {
        const q = p < this.p0 ? this.p0 : p > this.p1 ? this.p1 : p
        this.pointAtS(this.timing.at(q), out)
        euler.set(this.pitch.at(q), this.yaw.at(q), 0, 'YXZ')
    }
}

export type Pose = {
    pos: Vector3
    quat: Quaternion
    space: Space
    fade: number //0..1 tutupan warna layar saat menembus
    fov: number
    near: number
    far: number
}

export function createPose(): Pose {
    return { pos: new Vector3(), quat: new Quaternion(), space: 'room', fade: 0, fov: 40, near: 0.01, far: 50 }
}

const LENS = {
    room: { fov: 40, near: 0.01, far: 50 },
    inside: { fov: 45, near: 0.1, far: 2000 },
} as const

const smooth = (a: number, b: number, x: number) => {
    const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a)
    return t * t * (3 - 2 * t)
}

export class JourneyPath {
    readonly roomIn: Piece
    readonly inside: Piece
    readonly roomOut: Piece
    readonly cuts: readonly [number, number]
    private readonly euler = new Euler()
    private readonly fadeAt: readonly [number, number, number, number]

    constructor(roomIn: Piece, inside: Piece, roomOut: Piece) {
        this.roomIn = roomIn
        this.inside = inside
        this.roomOut = roomOut
        this.cuts = [inside.p0, inside.p1]
        //tutupan hanya menyembunyikan lompatan di titik tembus; selebihnya dikerjakan efek portal
        this.fadeAt = [gp('portalIn', 0.97), gp('worldAwak', 0.01), gp('portalOut', 0.47), gp('portalOut', 0.53)]
    }

    pieceAt(p: number): Piece {
        return p < this.cuts[0] ? this.roomIn : p < this.cuts[1] ? this.inside : this.roomOut
    }

    fade(p: number) {
        const [c1, c2] = this.cuts
        const [a, b, c, d] = this.fadeAt
        if (p < c1) return smooth(a, c1, p)
        if (p < c2) return Math.max(1 - smooth(c1, b, p), smooth(c, c2, p))
        return 1 - smooth(c2, d, p)
    }

    evaluate(p: number, out: Pose) {
        const piece = this.pieceAt(p)
        piece.evaluate(p, out.pos, this.euler)
        out.quat.setFromEuler(this.euler)
        out.space = piece.space
        out.fade = this.fade(p)
        const l = LENS[piece.space]
        //lensa melebar saat bingkai papan gabus supaya utuh di sepertiga kanan
        const wide = smooth(gp('about', 0.45), gp('about', 0.6), p) * (1 - smooth(gp('origin', 0.1), gp('origin', 0.4), p))
        out.fov = l.fov * (1 + 0.2 * wide)
        out.near = l.near
        out.far = l.far
    }
}

//titik kunci kamar dari anchor glb
function roomKeys(a: RoomAnchors) {
    const S = a.screen
    const n = a.screenNormal
    const H = a.head
    const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
    const add = (b: Vector3, x: number, y: number, z: number) => b.clone().add(v(x, y, z))
    const onN = (d: number) => S.clone().addScaledVector(n, d)
    const toward = (from: Vector3, to: Vector3, d: number) => from.clone().addScaledVector(to.clone().sub(from).normalize(), d)

    //hero -> pandangan rendah lewat bahu kanan -> dorong ke layar
    //acuan dari modeler: (0.308, 1.325, 0.98) melihat (-0.02, 1.0, -0.08), kepala di (-0.02, 1.145, 0.55)
    const shoulder = add(H, 0.328, 0.18, 0.43)
    const shoulderLook = add(H, 0, -0.145, -0.63)
    const roomIn: Key[] = [
        { seg: 'hero', t: 0, pos: a.camHero.clone(), look: a.heroTarget.clone() },
        { seg: 'hero', t: 0.3, pos: toward(a.camHero, a.heroTarget, 0.05), look: a.heroTarget.clone() },
        { seg: 'hero', t: 0.62, pos: a.camHero.clone().lerp(shoulder, 0.55).add(v(0, 0.04, 0)), look: a.heroTarget.clone().lerp(shoulderLook, 0.6) },
        { seg: 'hero', t: 1, pos: shoulder, look: shoulderLook },
        { seg: 'portalIn', t: 0.4, pos: add(H, 0.25, -0.03, 0), look: S.clone() },
        { seg: 'portalIn', t: 0.7, pos: add(onN(0.4), 0.07, 0.011, 0), look: S.clone() },
        { seg: 'portalIn', t: 0.88, pos: onN(0.2), look: S.clone() },
        { seg: 'portalIn', t: 1, pos: onN(0.03), look: onN(-1) },
    ]

    //muncul dari layar menghadap +z (melihat programmer), naik & mundur ke atas monitor,
    //lalu menoleh 180 derajat (lewat kiri ruangan) ke papan gabus
    const p0 = add(onN(0.075), 0, 0.36, 0)
    //mundur & geser sedikit supaya papan gabus utuh di sepertiga kanan, kiri lega untuk teks
    const camAbout = add(a.camAbout, -0.15, 0, 0.42)
    const aboutLook = v(a.cork.x - 0.36, a.aboutTarget.y, a.cork.z)
    const turnAt = (f: number, dx: number, dz: number, dy: number) => {
        const pos = p0.clone().lerp(camAbout, f).add(v(0, Math.sin(f * Math.PI) * 0.04, 0))
        return { pos, look: pos.clone().add(v(dx, dy, dz)) }
    }
    const t1 = turnAt(0.31, -0.7, 0.7, -0.2)
    const t2 = turnAt(0.57, -1, 0, -0.08)
    const t3 = turnAt(0.78, -0.7, -0.7, 0)
    const originPos = v(a.map.x - 0.2, a.camOrigin.y, a.camOrigin.z)
    const originLook = v(a.map.x - 0.2, a.originTarget.y, a.map.z)
    const contactLook = add(a.contactTarget, -0.11, 0, 0)
    const camContact = add(a.camContact, 0, 0.03, 0.1)
    const roomOut: Key[] = [
        { seg: 'portalOut', t: 0.5, pos: onN(0.03), look: onN(1.03) },
        { seg: 'portalOut', t: 0.62, pos: add(onN(0.16), 0, 0.035, 0), look: H.clone() },
        { seg: 'portalOut', t: 0.7, pos: add(onN(0.175), 0, 0.075, 0), look: H.clone() },
        { seg: 'portalOut', t: 0.86, pos: add(onN(0.12), 0, 0.25, 0), look: add(H, 0, -0.08, 0) },
        { seg: 'about', t: 0, pos: p0, look: add(H, 0, -0.1, 0) },
        { seg: 'about', t: 0.18, ...t1 },
        { seg: 'about', t: 0.33, ...t2 },
        { seg: 'about', t: 0.45, ...t3 },
        { seg: 'about', t: 0.58, pos: camAbout.clone(), look: aboutLook },
        { seg: 'about', t: 0.88, pos: add(camAbout, -0.005, 0, -0.025), look: aboutLook.clone() },
        { seg: 'origin', t: 0.45, pos: originPos, look: originLook },
        { seg: 'origin', t: 0.85, pos: add(originPos, 0.01, 0, -0.025), look: originLook.clone() },
        { seg: 'contact', t: 0.5, pos: camContact.clone(), look: contactLook },
        //gerakan selesai di sekitar p 0.985
        { seg: 'contact', t: 0.85, pos: add(camContact, 0.006, -0.012, -0.03), look: contactLook.clone() },
    ]
    return { roomIn, roomOut }
}

//bagian dalam layar tidak bergantung pada glb, jadi dibuat sekali saja
export const INSIDE_PIECE = new Piece('inside', INSIDE_KEYS)

export function buildPath(a: RoomAnchors): JourneyPath {
    const { roomIn, roomOut } = roomKeys(a)
    return new JourneyPath(new Piece('room', roomIn), INSIDE_PIECE, new Piece('room', roomOut))
}
