import { useLayoutEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Mesh, Object3D, Vector3 } from 'three'

export const CAMS = ['Hero', 'About', 'Origin', 'Skills', 'Projects', 'Contact'] as const
export type CamName = (typeof CAMS)[number]
export type Spot = { pos: Vector3; target: Vector3 }
export type Spots = Record<CamName, Spot>

const MODEL = '/models/desk.glb'

//benda yang tidak perlu ikut bayangan
const noShadow = (name: string) => name.startsWith('City') || name === 'Sky' || name === 'Moon'

export default function Desk({ onReady }: { onReady: (spots: Spots) => void }) {
    const { scene, nodes } = useGLTF(MODEL)

    const lamp = useMemo(() => {
        scene.updateMatrixWorld(true)
        const pos = nodes.Lamp_LightPos.getWorldPosition(new Vector3())
        const target = new Object3D()
        nodes.Lamp_LightTarget.getWorldPosition(target.position)
        const screen = nodes.Monitor_Screen.getWorldPosition(new Vector3())
        return { pos, target, screen }
    }, [scene, nodes])

    useLayoutEffect(() => {
        if (import.meta.env.DEV) Object.assign(window, { __scene: scene })
        scene.traverse((o) => {
            if (!(o instanceof Mesh)) return
            o.castShadow = !noShadow(o.name) && !o.name.startsWith('Wall') && o.name !== 'Floor'
            o.receiveShadow = !noShadow(o.name)
        })
        const spots = {} as Spots
        for (const c of CAMS) {
            spots[c] = {
                pos: nodes[`Cam_${c}`].getWorldPosition(new Vector3()),
                target: nodes[`Cam_${c}_Target`].getWorldPosition(new Vector3()),
            }
        }
        onReady(spots)
    }, [scene, nodes, onReady])

    return (
        <>
            <primitive object={scene} />
            <primitive object={lamp.target} />

            {/* lampu meja = sumber cahaya utama */}
            <spotLight
                position={lamp.pos}
                target={lamp.target}
                color="#ffc47a"
                intensity={9}
                angle={0.95}
                penumbra={0.7}
                distance={4}
                decay={2}
                castShadow
                shadow-mapSize={[1024, 1024]}
                shadow-bias={-0.0004}
            />
            <pointLight position={lamp.pos} color="#ffb766" intensity={0.8} distance={3} decay={2} />

            {/* cahaya biru tipis dari layar monitor */}
            <pointLight position={[lamp.screen.x, lamp.screen.y - 0.08, lamp.screen.z + 0.3]} color="#5b7bd6" intensity={0.35} distance={1.5} decay={2} />
        </>
    )
}

useGLTF.preload(MODEL)
