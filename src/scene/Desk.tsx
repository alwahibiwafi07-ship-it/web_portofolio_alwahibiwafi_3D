import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { FrontSide, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three'
import { readRoomAnchors, type RoomAnchors } from './roomAnchors'
import { markMounted } from '../camera/rig'
import { createMonitorScreen, createPhoneScreen, type ScreenTexture } from '../ui/screens'
import { portalLinks } from './portalLinks'

const MODEL = '/models/desk.glb'

//benda yang tidak perlu ikut bayangan
const noShadow = (name: string) => name.startsWith('City') || name === 'Sky' || name === 'Moon'

export default function Desk({ onAnchors }: { onAnchors: (a: RoomAnchors) => void }) {
    const { scene } = useGLTF(MODEL)
    const screens = useRef<ScreenTexture[]>([])

    //posisi lampu dicari berdasarkan nama, dengan cadangan kalau node belum ada
    const lamp = useMemo(() => {
        scene.updateMatrixWorld(true)
        const at = (name: string, x: number, y: number, z: number) => {
            const o = scene.getObjectByName(name)
            return o ? o.getWorldPosition(new Vector3()) : new Vector3(x, y, z)
        }
        const pos = at('Lamp_LightPos', 0.438, 1.091, -0.09)
        const target = new Object3D()
        target.position.copy(at('Lamp_LightTarget', 0.3, 0.75, 0.04))
        const screen = at('Monitor_Screen', 0, 1.114, -0.287)
        return { pos, target, screen }
    }, [scene])

    useLayoutEffect(() => {
        if (import.meta.env.DEV) Object.assign(window, { __scene: scene })
        scene.traverse((o) => {
            if (!(o instanceof Mesh)) return
            o.castShadow = !noShadow(o.name) && !o.name.startsWith('Wall') && o.name !== 'Floor'
            o.receiveShadow = !noShadow(o.name)
        })
        onAnchors(readRoomAnchors(scene))

        //layar monitor (editor kode) dan layar hp dipasang sebagai emissive map
        const made: ScreenTexture[] = []
        const attach = (name: string, make: () => ScreenTexture, intensity: number, flip = false) => {
            const o = scene.getObjectByName(name)
            if (!(o instanceof Mesh) || Array.isArray(o.material)) return null
            const sc = make()
            //uv mesh layar terbalik vertikal
            if (flip) {
                sc.texture.flipY = false
            }
            const m = (o.material as MeshStandardMaterial).clone()
            m.color.set('#050608')
            m.map = null
            m.side = FrontSide
            m.emissive.set('#ffffff')
            m.emissiveMap = sc.texture
            m.emissiveIntensity = intensity
            m.needsUpdate = true
            o.material = m
            made.push(sc)
            return o
        }
        portalLinks.monitor = attach('Monitor_Screen', createMonitorScreen, 1, true)
        attach('Phone_Screen', createPhoneScreen, 0.9, true)
        screens.current = made

        markMounted('desk', true)
        return () => {
            markMounted('desk', false)
            portalLinks.monitor = null
            screens.current = []
            for (const sc of made) sc.dispose()
        }
    }, [scene, onAnchors])

    useFrame(({ clock }) => {
        for (const sc of screens.current) sc.update(clock.elapsedTime)
    })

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
