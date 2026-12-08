import { useSyncExternalStore } from 'react'

//kontrak bersama: dipakai scene-engineer (kamera, scroll) dan ui-content (teks, menu)
//boleh ditambah, tapi nama & arti yang sudah ada jangan diubah tanpa izin orkestrator

//bagian perjalanan, urut dari atas ke bawah halaman
export type SegmentId =
    | 'hero'
    | 'portalIn'
    | 'worldAwak'
    | 'worldPostNow'
    | 'worldRoutinely'
    | 'tunnel'
    | 'portalOut'
    | 'about'
    | 'origin'
    | 'contact'

//room = di kamar, inside = di dalam layar monitor
export type Space = 'room' | 'inside'

export type Segment = {
    id: SegmentId
    vh: number //jatah scroll, 100 = satu tinggi layar
    space: Space //ruang saat segmen dimulai
}

export const SEGMENTS: readonly Segment[] = [
    { id: 'hero', vh: 150, space: 'room' },
    { id: 'portalIn', vh: 100, space: 'room' },
    { id: 'worldAwak', vh: 250, space: 'inside' },
    { id: 'worldPostNow', vh: 250, space: 'inside' },
    { id: 'worldRoutinely', vh: 250, space: 'inside' },
    { id: 'tunnel', vh: 150, space: 'inside' },
    { id: 'portalOut', vh: 100, space: 'inside' },
    { id: 'about', vh: 100, space: 'room' },
    { id: 'origin', vh: 100, space: 'room' },
    { id: 'contact', vh: 100, space: 'room' },
]

export const TOTAL_VH = SEGMENTS.reduce((n, s) => n + s.vh, 0)

export type Range = { start: number; end: number }

//awal & akhir tiap segmen dalam progres 0..1
const RANGES = (() => {
    const r = {} as Record<SegmentId, Range>
    let acc = 0
    for (const s of SEGMENTS) {
        const start = acc / TOTAL_VH
        acc += s.vh
        r[s.id] = { start, end: acc / TOTAL_VH }
    }
    return r
})()

export function segmentRange(id: SegmentId): Range {
    return RANGES[id]
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

//segmen + progres lokal (0..1) untuk progres global tertentu
export function segmentAt(progress: number): { segment: SegmentId; local: number } {
    const p = clamp01(progress)
    const last = SEGMENTS[SEGMENTS.length - 1]
    for (const s of SEGMENTS) {
        const r = RANGES[s.id]
        if (p < r.end || s === last) return { segment: s.id, local: clamp01((p - r.start) / (r.end - r.start)) }
    }
    return { segment: last.id, local: 1 }
}

//3 dunia proyek, urut sesuai perjalanan
export const WORLDS = ['worldAwak', 'worldPostNow', 'worldRoutinely'] as const
export type WorldId = (typeof WORLDS)[number]

export function isWorld(id: SegmentId): id is WorldId {
    return (WORLDS as readonly SegmentId[]).includes(id)
}

//pembagian waktu di dalam satu segmen dunia (progres lokal 0..1)
//arrive = kamera tiba, build = 5 lapisan dibangun, info = jeda baca panel info, depart = pindah ke dunia berikutnya
export const WORLD_PHASES = {
    arrive: { start: 0, end: 0.12 },
    build: { start: 0.12, end: 0.7 },
    info: { start: 0.7, end: 0.9 },
    depart: { start: 0.9, end: 1 },
} as const satisfies Record<string, Range>

export type WorldPhase = keyof typeof WORLD_PHASES

export function phaseAt(local: number): WorldPhase {
    if (local < WORLD_PHASES.arrive.end) return 'arrive'
    if (local < WORLD_PHASES.build.end) return 'build'
    if (local < WORLD_PHASES.info.end) return 'info'
    return 'depart'
}

//5 lapisan menara stack, urut dari bawah ke atas (urutan pembangunan)
export const LAYERS = ['ui', 'database', 'backend', 'frontend', 'deploy'] as const
export type LayerId = (typeof LAYERS)[number]

//progres lokal saat lapisan ke-i mulai & selesai dibangun (fase build dibagi rata)
export function layerRange(i: number): Range {
    const { start, end } = WORLD_PHASES.build
    const step = (end - start) / LAYERS.length
    return { start: start + step * i, end: start + step * (i + 1) }
}

//urutan segmen (0 = hero), dipakai untuk aturan "aktif ±1"
export function segmentIndex(id: SegmentId): number {
    return SEGMENTS.findIndex((s) => s.id === id)
}

//progres lokal (0..1, dibatasi) segmen tertentu untuk progres global p
export function localProgress(id: SegmentId, progress: number): number {
    const r = RANGES[id]
    return clamp01((progress - r.start) / (r.end - r.start))
}

export type JourneyState = {
    progress: number //0..1 seluruh halaman
    segment: SegmentId //segmen yang sedang aktif
    local: number //0..1 di dalam segmen aktif
    space: Space //ruang kamera saat ini (diisi CameraRig saat menembus layar)
}

type Scroller = (progress: number, opts?: { immediate?: boolean }) => void

let state: JourneyState = { progress: 0, segment: 'hero', local: 0, space: 'room' }
let scroller: Scroller | null = null
const listeners = new Set<() => void>()

function emit() {
    for (const fn of listeners) fn()
}

export const journey = {
    get: (): JourneyState => state,

    //dipanggil penggerak scroll setiap posisi scroll berubah
    setProgress(progress: number) {
        const p = clamp01(progress)
        if (p === state.progress) return
        const { segment, local } = segmentAt(p)
        state = { ...state, progress: p, segment, local }
        emit()
    },

    //dipanggil CameraRig saat kamera menembus layar monitor
    setSpace(space: Space) {
        if (space === state.space) return
        state = { ...state, space }
        emit()
    },

    //pindah ke progres tertentu (menu, tombol "lewati perjalanan")
    scrollTo(progress: number, opts?: { immediate?: boolean }) {
        scroller?.(clamp01(progress), opts)
    },

    scrollToSegment(id: SegmentId, local = 0, opts?: { immediate?: boolean }) {
        const r = RANGES[id]
        journey.scrollTo(r.start + (r.end - r.start) * clamp01(local), opts)
    },

    //didaftarkan penggerak scroll (Lenis) supaya scrollTo bisa bekerja
    setScroller(fn: Scroller | null) {
        scroller = fn
    },

    subscribe(fn: () => void) {
        listeners.add(fn)
        return () => {
            listeners.delete(fn)
        }
    },
}

//hook untuk UI. selector sebaiknya mengembalikan nilai sederhana (string/angka/boolean)
//jangan pilih nilai yang berubah tiap frame (progress, local) kalau tidak perlu, supaya tidak render ulang terus
export function useJourney<T>(selector: (s: JourneyState) => T): T {
    return useSyncExternalStore(
        journey.subscribe,
        () => selector(state),
        () => selector(state),
    )
}
