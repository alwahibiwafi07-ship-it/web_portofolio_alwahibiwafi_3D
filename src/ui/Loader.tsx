import { useCallback, useEffect, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { profile } from '../data/profile'
import { useReducedMotion } from './useReducedMotion'
import './fonts'
import './ui.css'

const { identity, ui } = profile

const FADE_MS = 700 //samakan dengan transisi .ui-loader di ui.css
const SETTLE_MS = 200 //jeda kecil supaya frame pertama scene sempat tergambar
const IDLE_MS = 5000 //tidak ada yang dimuat sama sekali (mis. webgl gagal) → loader tetap ditutup

//layar pembuka html murni (tanpa webgl), tampil begitu react jalan.
//sekali hilang tidak muncul lagi walau dunia lain dimuat belakangan (lazy load)
export default function Loader() {
    const [gone, setGone] = useState(false)
    const onGone = useCallback(() => setGone(true), [])
    if (gone) return null
    return <LoaderScreen onGone={onGone} />
}

function LoaderScreen({ onGone }: { onGone: () => void }) {
    const active = useProgress((s) => s.active)
    const progress = useProgress((s) => s.progress)
    const total = useProgress((s) => s.total)
    const reduced = useReducedMotion()
    const [leaving, setLeaving] = useState(false)
    const ready = !active && progress >= 100
    const idle = !active && total === 0

    //selesai dimuat (atau tidak ada yang dimuat) → mulai menghilang
    useEffect(() => {
        if (leaving || (!ready && !idle)) return
        const t = setTimeout(() => setLeaving(true), ready ? SETTLE_MS : IDLE_MS)
        return () => clearTimeout(t)
    }, [leaving, ready, idle])

    //setelah pudar, lepas dari halaman. kurangi gerakan = langsung hilang
    useEffect(() => {
        if (!leaving) return
        const t = setTimeout(onGone, reduced ? 0 : FADE_MS)
        return () => clearTimeout(t)
    }, [leaving, reduced, onGone])

    const pct = Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.round(progress))) : 0

    //nama & role di sini hanya tampilan (aria-hidden), h1 aslinya ada di Captions
    return (
        <div className={'ui-loader' + (leaving ? ' is-leaving' : '')}>
            <div className="ui-loader-inner">
                <p className="ui-label" aria-hidden="true">
                    {ui.hero.prompt}
                </p>
                <p className="ui-name" aria-hidden="true">
                    {identity.name}
                </p>
                <p className="ui-role" aria-hidden="true">
                    {identity.role}
                </p>
                <p className="ui-meta" aria-hidden="true">
                    {identity.coreStack}
                </p>
                <div
                    className="ui-loader-bar"
                    role="progressbar"
                    aria-label={ui.loader.status}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                >
                    <span style={{ transform: `scaleX(${pct / 100})` }} />
                </div>
                <p className="ui-loader-status" aria-hidden="true">
                    <span className="ui-tok">&gt;</span> {ui.loader.status} <span className="ui-loader-pct">{pct}%</span>
                </p>
            </div>
        </div>
    )
}
