import Lenis from 'lenis'
import { reducedMotion } from '../engine/quality'
import { journey } from './journey'

const batas = () => Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
const halus = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

//penggerak scroll: posisi halaman → progres perjalanan. Lenis hanya menghaluskan roda mouse
export class Scroll {
    private lenis = reducedMotion() ? null : new Lenis({ autoRaf: false, smoothWheel: true, lerp: 0.1 })
    private limit = batas()
    private lebar = window.innerWidth
    private tinggi = window.innerHeight
    private off: (() => void)[] = []

    constructor(awal: number) {
        history.scrollRestoration = 'manual'
        const sync = () => journey.setProgress(window.scrollY / this.limit)
        window.addEventListener('scroll', sync, { passive: true })
        //ukuran layar berubah: progres dipertahankan (abaikan bilah alamat HP yang muncul/hilang)
        const ukur = () => {
            const p = journey.get().progress
            const besar = window.innerWidth !== this.lebar || Math.abs(window.innerHeight - this.tinggi) > this.tinggi * 0.25
            this.lebar = window.innerWidth
            this.tinggi = window.innerHeight
            this.limit = batas()
            if (besar) this.to(p, true)
            else sync()
        }
        window.addEventListener('resize', ukur)
        this.off.push(
            () => window.removeEventListener('scroll', sync),
            () => window.removeEventListener('resize', ukur),
        )
        this.to(awal, true)
    }

    raf(ms: number) {
        this.lenis?.raf(ms)
    }

    //loncat = langsung, selain itu digulirkan halus
    to(p: number, loncat = false, detik?: number) {
        this.limit = batas()
        const y = p * this.limit
        if (this.lenis && !loncat) {
            this.lenis.resize()
            this.lenis.scrollTo(y, { duration: detik ?? Math.min(2.4, 0.7 + Math.abs(y - window.scrollY) / 3200), easing: halus, force: true })
            return
        }
        this.lenis?.resize()
        this.lenis?.scrollTo(y, { immediate: true, force: true })
        window.scrollTo({ top: y, behavior: 'instant' })
        journey.setProgress(p)
    }

    //dikunci saat menu atau jendela kredit terbuka
    lock(ya: boolean) {
        if (ya) this.lenis?.stop()
        else this.lenis?.start()
        document.documentElement.style.overflow = ya ? 'hidden' : ''
    }

    dispose() {
        for (const f of this.off) f()
        this.lenis?.destroy()
    }
}
