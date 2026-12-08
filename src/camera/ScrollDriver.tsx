import { useEffect, useState } from 'react'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { journey, TOTAL_VH } from '../scene/journey'

gsap.registerPlugin(ScrollTrigger)

//lvh tidak berubah saat bilah alamat HP muncul/hilang
const UNIT = typeof CSS !== 'undefined' && CSS.supports('height', '1lvh') ? 'lvh' : 'vh'

const limitNow = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

type LenisWindow = Window & { __lenis?: Lenis }

function useReducedMotion() {
    const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
    useEffect(() => {
        const mq = matchMedia('(prefers-reduced-motion: reduce)')
        const on = () => setReduce(mq.matches)
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    return reduce
}

//penggerak scroll: spacer setinggi perjalanan + Lenis (inersia) + ScrollTrigger
//progres scroll ditulis ke journey (satu sumber untuk kamera, teks, dan timeline nanti)
export default function ScrollDriver() {
    const reduce = useReducedMotion()

    useEffect(() => {
        history.scrollRestoration = 'manual'
        const w = window as LenisWindow
        //jaga-jaga sisa instance lama (HMR)
        w.__lenis?.destroy()
        const lenis = reduce ? null : new Lenis({ autoRaf: false, smoothWheel: true, lerp: 0.1 })
        if (lenis) w.__lenis = lenis

        let limit = limitNow()
        const read = () => (lenis ? lenis.scroll : window.scrollY)
        const sync = () => journey.setProgress(limit > 0 ? read() / limit : 0)

        const tick = (time: number) => lenis?.raf(time * 1000)
        const offs: (() => void)[] = []
        if (lenis) {
            offs.push(lenis.on('scroll', ScrollTrigger.update))
            offs.push(lenis.on('scroll', sync))
            gsap.ticker.add(tick)
            gsap.ticker.lagSmoothing(0)
            offs.push(() => gsap.ticker.remove(tick))
        } else {
            //kurangi gerakan: scroll bawaan, progres tetap diperbarui
            window.addEventListener('scroll', sync, { passive: true })
            offs.push(() => window.removeEventListener('scroll', sync))
        }

        const go = (p: number, opts?: { immediate?: boolean }) => {
            limit = limitNow()
            const y = p * limit
            if (lenis) {
                lenis.resize()
                if (opts?.immediate) lenis.scrollTo(y, { immediate: true, force: true })
                else lenis.scrollTo(y, { duration: Math.min(3, 0.8 + Math.abs(y - lenis.scroll) / 4000), easing: easeInOut, force: true })
            } else {
                window.scrollTo({ top: y, behavior: 'instant' })
            }
            if (opts?.immediate || !lenis) journey.setProgress(p)
        }
        journey.setScroller(go)

        //ukuran layar berubah: pertahankan progres (abaikan perubahan kecil tinggi, misalnya bilah alamat HP)
        let lastW = window.innerWidth
        let lastH = window.innerHeight
        const onResize = () => {
            const p = journey.get().progress
            const big = window.innerWidth !== lastW || Math.abs(window.innerHeight - lastH) > lastH * 0.25
            lastW = window.innerWidth
            lastH = window.innerHeight
            limit = limitNow()
            if (big) go(p, { immediate: true })
            else sync()
            ScrollTrigger.refresh()
        }
        window.addEventListener('resize', onResize)
        offs.push(() => window.removeEventListener('resize', onResize))

        //posisi awal: ?p=0.42 (khusus dev), atau posisi terakhir kalau dipasang ulang (StrictMode/HMR)
        let start = journey.get().progress
        if (import.meta.env.DEV && start === 0) {
            const q = new URLSearchParams(window.location.search).get('p')
            if (q !== null && q !== '' && !Number.isNaN(+q)) start = Math.min(1, Math.max(0, +q))
        }
        go(start, { immediate: true })

        return () => {
            for (const off of offs) off()
            if (lenis) {
                lenis.destroy()
                if (w.__lenis === lenis) w.__lenis = undefined
            }
            journey.setScroller(null)
        }
    }, [reduce])

    return <div className="journey-spacer" aria-hidden="true" style={{ height: `${TOTAL_VH + 100}${UNIT}`, pointerEvents: 'none' }} />
}
