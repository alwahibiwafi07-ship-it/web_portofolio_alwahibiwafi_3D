import { useEffect, useState, type CSSProperties } from 'react'
import { profile } from '../data/profile'
import { useFilm } from '../film/film'
import { cx } from './bits'
import { Logo } from './Logo'

const { loader } = profile.ui

//layar pembuka: monogram AW terisi sesuai kemajuan memuat, lalu terbuka
export default function Loader() {
    const siap = useFilm((s) => s.ready)
    const persen = useFilm((s) => s.percent)
    const tutup = useFilm((s) => s.cover)
    const [hilang, setHilang] = useState(false)
    const [lama, setLama] = useState(false)

    useEffect(() => {
        if (!siap) return
        const t = setTimeout(() => setHilang(true), 1400)
        return () => clearTimeout(t)
    }, [siap])

    //tulisan "menyiapkan" hanya muncul kalau penutupnya bertahan lama
    useEffect(() => {
        if (!tutup) {
            setLama(false)
            return
        }
        const t = setTimeout(() => setLama(true), 700)
        return () => clearTimeout(t)
    }, [tutup])

    return (
        <>
            <div className={cx('tutup', tutup && 'is-on')} aria-hidden={!tutup}>
                <p className={cx(lama && 'is-on')} role="status">
                    {lama ? loader.slow : ''}
                </p>
            </div>
            {!hilang && (
                <div className={cx('muat', siap && 'is-siap')} role="progressbar" aria-label={loader.status} aria-valuemin={0} aria-valuemax={100} aria-valuenow={persen}>
                    <div className="muat-logo" style={{ '--p': persen / 100 } as CSSProperties}>
                        <Logo />
                        <Logo className="isi" />
                    </div>
                    <p aria-hidden="true">
                        {loader.status} <b>{persen}%</b>
                    </p>
                </div>
            )}
        </>
    )
}
