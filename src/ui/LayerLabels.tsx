import { useEffect, useRef } from 'react'
import { LAYERS, type LayerId } from '../scene/journey'
import { labelAnchors } from '../scene/labelAnchors'
import { getWorld, layerRows } from '../data/profile'
import { useReducedMotion } from './useReducedMotion'
import './fonts'
import './ui.css'

//label teknologi yang menempel di tiap lapisan menara. posisi dibaca dari labelAnchors
//lewat satu loop rAF dan langsung ditulis ke style (tanpa setState per frame)

const MIN_WIDTH = 700 //di bawah ini label 3d mati, daftar log kiri yang dipakai
const OFFSET_X = 64 //jarak horizontal label dari titik anchor
const MARGIN = 12 //jarak minimal dari tepi layar
const GAP = 8 //jarak vertikal minimal antar label
const LERP = 0.25

type Side = 'left' | 'right'

type Slot = {
    root: HTMLDivElement | null
    line: HTMLDivElement | null
    x: number
    y: number
    alpha: number
    side: Side
    seen: boolean
    h: number
    w: number
}

const newSlot = (): Slot => ({ root: null, line: null, x: 0, y: 0, alpha: 0, side: 'right', seen: false, h: 64, w: 232 })

export default function LayerLabels() {
    const reduced = useReducedMotion()
    const slots = useRef<Record<LayerId, Slot>>(Object.fromEntries(LAYERS.map((l) => [l, newSlot()])) as Record<LayerId, Slot>)
    const hostRef = useRef<HTMLDivElement>(null)
    const textRef = useRef<Record<LayerId, HTMLDivElement | null>>({ ui: null, database: null, backend: null, frontend: null, deploy: null })
    const lastWorld = useRef<string | null>(null)

    useEffect(() => {
        let raf = 0
        let frame = 0

        const hideAll = () => {
            for (const id of LAYERS) {
                const s = slots.current[id]
                s.seen = false
                s.alpha = 0
                if (s.root) s.root.style.opacity = '0'
                if (s.line) s.line.style.opacity = '0'
            }
        }

        const tick = () => {
            raf = requestAnimationFrame(tick)
            frame++
            const vw = window.innerWidth
            const vh = window.innerHeight
            const host = hostRef.current
            if (!host) return
            const world = labelAnchors.world
            const enabled = vw >= MIN_WIDTH && world !== null
            if (!enabled) {
                if (lastWorld.current !== 'off') {
                    lastWorld.current = 'off'
                    hideAll()
                }
                return
            }
            //dunia berganti: isi teks ditukar lewat ref (tanpa render ulang)
            if (world !== lastWorld.current) {
                lastWorld.current = world
                const rows = layerRows(getWorld(world))
                for (const r of rows) {
                    const el = textRef.current[r.id]
                    if (!el) continue
                    const cmd = el.querySelector('[data-k="cmd"]')
                    const text = el.querySelector('[data-k="text"]')
                    const detail = el.querySelector('[data-k="detail"]')
                    if (cmd) cmd.textContent = r.meta.cmd
                    if (text) text.textContent = r.text
                    if (detail) {
                        detail.textContent = r.detail ?? ''
                        ;(detail as HTMLElement).style.display = r.detail ? '' : 'none'
                    }
                }
                for (const id of LAYERS) slots.current[id].seen = false
            }

            //ukur ulang ukuran label sesekali (font/teks bisa berubah)
            if (frame % 30 === 1) {
                for (const id of LAYERS) {
                    const s = slots.current[id]
                    if (s.root) {
                        s.h = s.root.offsetHeight || s.h
                        s.w = s.root.offsetWidth || s.w
                    }
                }
            }

            //tentukan posisi yang diinginkan untuk lapisan yang tampil
            type Want = { id: LayerId; y: number }
            const want: Want[] = []
            for (const id of LAYERS) {
                const s = slots.current[id]
                const a = labelAnchors.points[id]
                const show = a.visible && a.built > 0
                const target = show ? Math.min(1, a.built * 1.5) : 0
                s.alpha = reduced ? target : s.alpha + (target - s.alpha) * 0.3
                if (!show) continue
                //sisi: ikuti saran anchor (default kanan), pindah ke sisi lain hanya kalau tidak muat
                const fitsRight = a.x + OFFSET_X + s.w <= vw - MARGIN
                const fitsLeft = a.x - OFFSET_X - s.w >= MARGIN
                const pref: Side = a.side ?? 'right'
                if (pref === 'left' ? fitsLeft : fitsRight) s.side = pref
                else if (pref === 'left' ? fitsRight : fitsLeft) s.side = pref === 'left' ? 'right' : 'left'
                want.push({ id, y: a.y - s.h / 2 })
            }

            //susun vertikal supaya tidak bertumpuk, lalu jaga tetap di layar
            want.sort((p, q) => p.y - q.y)
            for (let i = 0; i < want.length; i++) {
                const hPrev = i > 0 ? slots.current[want[i - 1].id].h : 0
                if (i > 0) want[i].y = Math.max(want[i].y, want[i - 1].y + hPrev + GAP)
                want[i].y = Math.max(want[i].y, MARGIN)
            }
            for (let i = want.length - 1; i >= 0; i--) {
                const h = slots.current[want[i].id].h
                const maxY = vh - MARGIN - h
                if (want[i].y > maxY) want[i].y = maxY
                if (i < want.length - 1) {
                    const limit = want[i + 1].y - GAP - h
                    if (want[i].y > limit) want[i].y = limit
                }
            }

            const wanted = new Set(want.map((w) => w.id))
            for (const w of want) {
                const s = slots.current[w.id]
                const a = labelAnchors.points[w.id]
                const tx = s.side === 'right' ? a.x + OFFSET_X : a.x - OFFSET_X - s.w
                const ty = w.y
                if (!s.seen || reduced) {
                    s.x = tx
                    s.y = ty
                    s.seen = true
                } else {
                    s.x += (tx - s.x) * LERP
                    s.y += (ty - s.y) * LERP
                }
                const cx = Math.min(Math.max(s.x, MARGIN), vw - MARGIN - s.w)
                if (s.root) {
                    s.root.style.transform = `translate3d(${cx.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`
                    s.root.style.opacity = s.alpha.toFixed(3)
                }
                //garis dari sisi label (tengah tinggi) ke titik anchor
                if (s.line) {
                    const lx = s.side === 'right' ? cx : cx + s.w
                    const ly = s.y + Math.min(s.h / 2, 18)
                    const dx = a.x - lx
                    const dy = a.y - ly
                    const len = Math.hypot(dx, dy)
                    const ang = Math.atan2(dy, dx)
                    s.line.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) rotate(${ang.toFixed(4)}rad)`
                    s.line.style.width = `${len.toFixed(1)}px`
                    s.line.style.opacity = s.alpha.toFixed(3)
                }
            }
            for (const id of LAYERS) {
                if (wanted.has(id)) continue
                const s = slots.current[id]
                s.seen = false
                if (s.root) s.root.style.opacity = s.alpha.toFixed(3)
                if (s.line) s.line.style.opacity = s.alpha.toFixed(3)
            }
        }

        raf = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf)
    }, [reduced])

    return (
        //hiasan: teks yang sama sudah ada di daftar log lapisan (Captions) untuk pembaca layar & mesin pencari
        <div ref={hostRef} className="ui-ll" aria-hidden="true">
            {LAYERS.map((id) => (
                <div key={id}>
                    <div
                        className="ui-ll-line"
                        ref={(el) => {
                            slots.current[id].line = el
                        }}
                    />
                    <div
                        className="ui-ll-label"
                        ref={(el) => {
                            slots.current[id].root = el
                            textRef.current[id] = el
                        }}
                    >
                        <p className="ui-ll-cmd">
                            <span className="ui-tok">&gt;</span> <span data-k="cmd" />
                        </p>
                        <p className="ui-ll-text" data-k="text" />
                        <p className="ui-ll-detail" data-k="detail" />
                    </div>
                </div>
            ))}
        </div>
    )
}
