import { useEffect, useRef } from 'react'
import { profile } from './data/profile'
import { film, useFilm } from './film/film'
import { TOTAL_VH } from './film/journey'
import { Luar } from './ui/bits'
import Captions from './ui/Captions'
import Labels from './ui/Labels'
import Loader from './ui/Loader'
import Nav from './ui/Nav'
import './ui/ui.css'

//lvh tidak berubah saat bilah alamat HP muncul/hilang
const SATUAN = CSS.supports('height', '1lvh') ? 'lvh' : 'vh'

function Panggung() {
    const ref = useRef<HTMLCanvasElement>(null)
    const gagal = useFilm((s) => s.failed)
    useEffect(() => {
        if (ref.current) film.start(ref.current)
    }, [])
    return (
        <>
            <canvas ref={ref} className="panggung" aria-hidden="true" hidden={gagal} />
            {gagal && (
                <div className="cadangan">
                    <p>
                        {profile.ui.loader.failed}{' '}
                        <Luar className="tautan" href={profile.site.href}>
                            {profile.site.label}
                        </Luar>
                    </p>
                </div>
            )}
        </>
    )
}

export default function App() {
    return (
        <>
            <Panggung />
            <Nav />
            <Captions />
            <Labels />
            <Loader />
            <div aria-hidden="true" className="penyangga" style={{ height: `${TOTAL_VH + 100}${SATUAN}` }} />
        </>
    )
}
