import { useSyncExternalStore } from 'react'
import { Vector3 } from 'three'
import { Loader } from '../engine/assets'
import { Director, type Cut } from '../engine/Director'
import type { StageSet } from '../engine/StageSet'
import { Plaza } from '../sets/plaza/Plaza'
import { Room } from '../sets/room/Room'
import { Tunnel } from '../sets/tunnel/Tunnel'
import { Valley } from '../sets/valley/Valley'
import { labelAnchors } from './anchors'
import { journey, LAYERS, layerRange, progressOf, segmentRange, WORLD_PHASES, type JourneyState, type SegmentId } from './journey'
import { Scroll } from './scroll'

//satu film untuk seluruh halaman:
//kamar malam → menembus monitor → Awak Punyo → Routinely → lorong skill → kamar saat fajar
export type FilmState = {
    ready: boolean //adegan pertama siap ditonton
    percent: number
    cover: boolean //layar ditutup sebentar (loncat jauh, atau adegan berikutnya belum siap)
    failed: boolean //perangkat tidak bisa menampilkan 3d
}

let state: FilmState = { ready: false, percent: 0, cover: false, failed: false }
const pendengar = new Set<() => void>()
const ubah = (o: Partial<FilmState>) => {
    if (Object.entries(o).every(([k, v]) => state[k as keyof FilmState] === v)) return
    state = { ...state, ...o }
    for (const f of pendengar) f()
}

export function useFilm<T>(pilih: (s: FilmState) => T): T {
    return useSyncExternalStore(
        (f) => {
            pendengar.add(f)
            return () => pendengar.delete(f)
        },
        () => pilih(state),
        () => pilih(state),
    )
}

//gelap lembut di belakang tulisan: kiri, kanan, bawah. mengikuti letak tulisan yang sedang tampil
function gelapUntuk({ segment: s, local: t }: JourneyState): [number, number, number] {
    let kuat = 0, kanan = false
    if (s === 'hero') kuat = t < 0.86 ? 0.8 : 0
    else if (s === 'worldAwak' || s === 'worldRoutinely') kuat = t < 0.02 || t > 0.92 ? 0 : t < 0.6 ? 0.84 : 1.2
    else if (s === 'tunnel') kuat = t < 0.12 ? 0.75 : 0
    else if (s === 'about') {
        kuat = t > 0.18 && t < 0.93 ? 0.95 : 0
        kanan = true
    } else if (s === 'origin') kuat = t > 0.22 && t < 0.93 ? 0.8 : 0
    else if (s === 'contact') kuat = t > 0.2 ? 0.92 : 0
    if (window.innerWidth >= 900 && window.innerWidth > window.innerHeight) return kanan ? [0, kuat, 0] : [kuat, 0, 0]
    //layar kecil: tulisan di bawah
    return [0, 0, s === 'tunnel' && t < 0.9 ? 0.85 : kuat && (s === 'worldRoutinely' ? 1.35 : 1.1)]
}

const tunggu = (ms: number) => new Promise((r) => setTimeout(r, ms))
const v = new Vector3()

class Film {
    private director: Director | null = null
    private scroll: Scroll | null = null
    private loncat = false
    private room = new Room()
    private valley = new Valley()
    private plaza = new Plaza()
    private tunnel = new Tunnel()

    start(canvas: HTMLCanvasElement) {
        if (this.scroll) return
        const p = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('p')) || 0 : 0
        this.scroll = new Scroll(p)
        try {
            this.director = new Director(canvas, () => journey.get().progress)
        } catch {
            this.gagal()
            return
        }
        const d = this.director
        canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault()
            d.stop()
            this.gagal()
        })
        this.room.world = this.valley
        const r = segmentRange
        const cuts: Cut[] = [
            { set: this.room, a: 0, b: r('portalIn').end, t0: 0, t1: 0.9999 },
            { set: this.valley, a: r('worldAwak').start, b: r('worldAwak').end, t0: 0, t1: 1 },
            { set: this.plaza, a: r('worldRoutinely').start, b: r('worldRoutinely').end, t0: 0, t1: 1 },
            { set: this.tunnel, a: r('tunnel').start, b: r('tunnel').end, t0: 0, t1: 1 },
            { set: this.room, a: r('portalOut').start, b: 1, t0: 1, t1: 2 },
        ]
        d.setCuts(cuts)
        d.before = (ms) => {
            this.scroll?.raf(ms)
            d.gelap = gelapUntuk(journey.get())
        }
        d.after = () => this.label()
        void this.siapkan()
    }

    private gagal() {
        ubah({ failed: true, ready: true, cover: false })
        const jalan = (ms: number) => {
            this.scroll?.raf(ms)
            requestAnimationFrame(jalan)
        }
        requestAnimationFrame(jalan)
    }

    //adegan yang sedang dilihat dimuat dulu, sisanya menyusul satu per satu di latar
    private async siapkan() {
        const d = this.director!
        const sisa = new Set<StageSet>([this.room, this.valley, this.plaza, this.tunnel])
        const pertama = d.need() ?? this.room
        const l = new Loader((p) => {
            if (!state.ready) ubah({ percent: Math.max(state.percent, Math.min(99, Math.round((p.done / Math.max(p.total, 1)) * 100))) })
        })
        try {
            await d.prepare(pertama, l)
        } catch (e) {
            console.error(e)
            this.gagal()
            return
        }
        sisa.delete(pertama)
        d.resize()
        d.start()
        await tunggu(120)
        ubah({ ready: true, percent: 100 })
        while (sisa.size) {
            const s = [d.need(), ...sisa].find((x) => x && sisa.has(x))!
            sisa.delete(s)
            await d.prepare(s, new Loader(), true).catch((e) => console.error(e))
        }
    }

    //label lapisan: titik 3d di bangunan → posisi di layar
    private label() {
        const d = this.director!
        this.tutup()
        const dunia = d.set === this.valley ? 'worldAwak' : d.set === this.plaza ? 'worldRoutinely' : null
        labelAnchors.world = dunia
        if (!dunia) return
        const anchors = d.set === this.valley ? this.valley.anchors : this.plaza.anchors
        const w = window.innerWidth, h = window.innerHeight, akhir = WORLD_PHASES.build.end
        LAYERS.forEach((id, i) => {
            const a = labelAnchors.points[id], g = layerRange(i)
            v.copy(anchors[id]).project(d.camera)
            a.x = (v.x * 0.5 + 0.5) * w
            a.y = (0.5 - v.y * 0.5) * h
            const muncul = Math.min(1, Math.max(0, (d.t - g.start) / (g.end - g.start)) * 3)
            const hilang = 1 - Math.min(1, Math.max(0, (d.t - akhir - 0.005) / 0.02))
            const depan = v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.95
            a.show = depan ? muncul * hilang : 0
        })
    }

    //adegan berikutnya belum selesai dimuat → layar ditutup dulu
    private tutup() {
        ubah({ cover: this.loncat || this.director!.waiting })
    }

    //pindah ke bagian lain (menu, titik navigasi, "lewati perjalanan")
    async go(id: SegmentId, local = 0) {
        const s = this.scroll
        if (!s) return
        const p = progressOf(id, local)
        const dekat = Math.abs(p - journey.get().progress) < 0.09
        if (state.failed || !state.ready || dekat) return s.to(p, state.failed)
        //jauh: tutup layar, loncat, lalu buka lagi (bukan ngebut melewati semua dunia)
        this.loncat = true
        ubah({ cover: true })
        await tunggu(420)
        s.to(p, true)
        this.director?.jump()
        await tunggu(120)
        this.loncat = false
    }

    lock(ya: boolean) {
        this.scroll?.lock(ya)
    }

    //pegangan untuk alat pemeriksa gambar (hanya saat pengembangan)
    alat() {
        return {
            d: this.director,
            sets: { room: this.room, valley: this.valley, plaza: this.plaza, tunnel: this.tunnel },
            ready: new Promise<void>((r) => {
                const cek = () => (state.ready ? r() : setTimeout(cek, 50))
                cek()
            }),
            set: (p: number) => {
                this.scroll?.to(p, true)
                this.director?.jump()
            },
            pose: (o: Director['override']) => {
                if (this.director) this.director.override = o
            },
            info: () => ({ calls: this.director?.gl.info.render.calls, tris: this.director?.gl.info.render.triangles }),
            progressOf,
            warm: () => [this.room, this.valley, this.plaza, this.tunnel].every((s) => s.warm),
        }
    }
}

export const film = new Film()
if (import.meta.env.DEV) Object.defineProperty(window, '__film', { configurable: true, get: () => (window as { __alat?: unknown }).__alat ?? ((window as { __alat?: unknown }).__alat = film.alat()) })
