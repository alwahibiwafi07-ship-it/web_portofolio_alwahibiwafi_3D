import { lazy, Suspense, useEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import CameraRig from '../camera/CameraRig'
import { markMounted, rig, setAnchors } from '../camera/rig'
import Debug from './Debug'
import Desk from './Desk'
import Fade from './Fade'
import Gates from './Gates'
import Portals from './Portals'
import RoomExtras from './RoomExtras'
import Atmosphere from '../vfx/Atmosphere'
import { MoodParticles } from '../vfx/Particles'
import { journey, segmentAt, segmentIndex, useJourney } from './journey'
import { LAZY_IDS, wantMounted, type LazyId } from './lazy'

//tiap isi dalam layar jadi chunk sendiri
const LOADERS: Record<LazyId, () => Promise<{ default: ComponentType }>> = {
    worldAwak: () => import('./worlds/WorldAwak'),
    worldPostNow: () => import('./worlds/WorldPostNow'),
    worldRoutinely: () => import('./worlds/WorldRoutinely'),
    tunnel: () => import('./Tunnel'),
}
const PARTS = {
    worldAwak: lazy(LOADERS.worldAwak),
    worldPostNow: lazy(LOADERS.worldPostNow),
    worldRoutinely: lazy(LOADERS.worldRoutinely),
    tunnel: lazy(LOADERS.tunnel),
} satisfies Record<LazyId, ComponentType>

const debug = import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug')

//daftar isi lazy yang harus ada untuk progres p
function neededFor(p: number): LazyId[] {
    const active = segmentIndex(segmentAt(p).segment)
    return LAZY_IDS.filter((id) => wantMounted(id, active))
}

function DevTools() {
    const gl = useThree((s) => s.gl)
    const scene = useThree((s) => s.scene)
    const camera = useThree((s) => s.camera)
    const advance = useThree((s) => s.advance)

    useEffect(() => {
        const render = () => {
            rig.snap = true
            const fx = (window as unknown as { __postfx?: { render: () => void } }).__postfx
            if (fx) fx.render()
            else advance(performance.now() / 1000, true)
        }
        const info = () => {
            const s = journey.get()
            return { progress: s.progress, segment: s.segment, local: s.local, space: rig.path.pieceAt(s.progress).space, mounted: [...rig.mounted] }
        }
        const jump = (p: number) => {
            rig.snap = true
            journey.scrollTo(p, { immediate: true })
            render()
        }
        const shot = async (p: number, quality = 0.85) => {
            jump(p)
            //tunggu isi lazy untuk p termuat
            const need = ['desk', ...neededFor(p)]
            const t0 = performance.now()
            while (need.some((id) => !rig.mounted.has(id)) && performance.now() - t0 < 15000) {
                await new Promise((r) => setTimeout(r, 50))
            }
            await new Promise((r) => setTimeout(r, 30))
            render()
            return gl.domElement.toDataURL('image/jpeg', quality)
        }
        const w = window as unknown as Record<string, unknown>
        w.__journey = { jump, shot, info }
        w.__three = { gl, scene, camera }
        return () => {
            delete w.__journey
            delete w.__three
        }
    }, [gl, scene, camera, advance])

    //parallax dan peredam nyala lagi setelah satu frame normal
    useFrame(() => {
        rig.snap = false
    })
    return null
}

//seluruh isi Canvas: kamar, ruang dalam layar, kamera, dan tutupan portal
export default function Experience({ room }: { room?: ReactNode }) {
    const roomRef = useRef<Group>(null)
    const insideRef = useRef<Group>(null)
    //re-render hanya saat segmen berganti
    const active = segmentIndex(useJourney((s) => s.segment))

    useFrame(() => {
        const inside = rig.pose.space === 'inside'
        if (roomRef.current) roomRef.current.visible = !inside
        if (insideRef.current) insideRef.current.visible = inside
    }, -1)

    useEffect(() => {
        markMounted('experience', true)
        return () => markMounted('experience', false)
    }, [])

    return (
        <>
            <group ref={roomRef}>
                <Suspense fallback={null}>
                    <Desk onAnchors={setAnchors} />
                </Suspense>
                {room}
                <RoomExtras />
            </group>

            <group ref={insideRef} visible={false}>
                <Atmosphere />
                <MoodParticles />
                <Gates />
                {LAZY_IDS.map((id) => {
                    if (!wantMounted(id, active)) return null
                    const Part = PARTS[id]
                    return (
                        <Suspense key={id} fallback={null}>
                            <Part />
                        </Suspense>
                    )
                })}
            </group>

            <Fade />
            <Portals roomRef={roomRef} insideRef={insideRef} />
            <CameraRig />
            {import.meta.env.DEV && <DevTools />}
            {debug && <Debug roomRef={roomRef} insideRef={insideRef} />}
        </>
    )
}
