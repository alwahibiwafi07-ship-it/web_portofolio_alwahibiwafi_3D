import { Suspense, useCallback, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, useProgress } from '@react-three/drei'
import Desk, { CAMS, type CamName, type Spots } from './components/Desk'
import CameraRig from './components/CameraRig'
import Lights from './components/Lights'

const LABEL: Record<CamName, string> = {
    Hero: 'Hero',
    About: 'Tentang Saya',
    Origin: 'Asal Saya',
    Skills: 'Skill',
    Projects: 'Proyek',
    Contact: 'Kontak',
}

function Loader() {
    const { progress, active } = useProgress()
    if (!active && progress === 100) return null
    return (
        <div className="loader">
            <h1>Alwahibi Wafi</h1>
            <p>Fullstack Developer</p>
            <div className="bar"><span style={{ width: `${progress}%` }} /></div>
        </div>
    )
}

export default function App() {
    const [spots, setSpots] = useState<Spots | null>(null)
    const [active, setActive] = useState<CamName>('Hero')
    const onReady = useCallback((s: Spots) => setSpots(s), [])

    return (
        <>
            <Canvas
                shadows="percentage"
                dpr={[1, 2]}
                camera={{ fov: 40, near: 0.01, far: 100, position: [-0.3, 1.8, 3.1] }}
                onCreated={({ gl }) => {
                    gl.toneMappingExposure = 1.15
                    if (import.meta.env.DEV) Object.assign(window, { __gl: gl })
                }}
            >
                <color attach="background" args={['#0a1120']} />
                <Lights />
                <Suspense fallback={null}>
                    <Desk onReady={onReady} />
                </Suspense>
                <OrbitControls makeDefault enableDamping />
                <CameraRig spots={spots} active={active} />
            </Canvas>

            <Loader />

            <div className="panel">
                <p>Uji posisi kamera (sementara)</p>
                <div>
                    {CAMS.map((c) => (
                        <button key={c} className={c === active ? 'on' : ''} onClick={() => setActive(c)}>
                            {LABEL[c]}
                        </button>
                    ))}
                </div>
                <small>Seret untuk memutar · scroll untuk zoom · klik kanan untuk geser</small>
            </div>
        </>
    )
}
