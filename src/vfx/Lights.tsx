import { useMemo } from 'react'
import { Object3D } from 'three'

//cahaya ruangan selain lampu meja (lampu meja ada di Desk.tsx)
export default function Lights() {
    const wallTarget = useMemo(() => {
        const o = new Object3D()
        o.position.set(-0.9, 1.45, -0.55)
        return o
    }, [])

    return (
        <>
            {/* cahaya pengisi biru malam supaya ruangan tidak hitam total */}
            <hemisphereLight args={['#7d93c9', '#2a2018', 1.1]} />

            {/* cahaya bulan dari arah jendela */}
            <directionalLight position={[3, 4, -5]} color="#8fb0ff" intensity={0.35} />

            {/* sapuan cahaya hangat di dinding, buat peta & papan gabus */}
            <primitive object={wallTarget} />
            <spotLight
                position={[-0.9, 2.7, 1.3]}
                target={wallTarget}
                color="#ffe2c4"
                intensity={7}
                angle={0.95}
                penumbra={1}
                distance={6}
                decay={2}
            />
        </>
    )
}
