import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3 } from 'three'
import { ENTRY_GATE, EXIT_GATE, GATE_H, GATE_W } from '../camera/inside'
import { gp } from '../camera/path'
import { journey } from './journey'
import { portalLinks } from './portalLinks'
import { SCREEN_COLOR } from './themes'
import { disposeTree } from './worlds/shared'

function frame(center: Vector3, withScreen: boolean) {
    const g = new Group()
    g.position.copy(center)
    const t = 0.8
    const m = new MeshStandardMaterial({ color: '#141a2b', emissive: '#4f7cff', emissiveIntensity: 0.6, roughness: 0.4, metalness: 0.4 })
    const bar = (w: number, h: number, x: number, y: number) => {
        const b = new Mesh(new BoxGeometry(w, h, t), m)
        b.position.set(x, y, 0)
        g.add(b)
    }
    bar(GATE_W + 2 * t, t, 0, GATE_H / 2 + t / 2)
    bar(GATE_W + 2 * t, t, 0, -GATE_H / 2 - t / 2)
    bar(t, GATE_H, -GATE_W / 2 - t / 2, 0)
    bar(t, GATE_H, GATE_W / 2 + t / 2, 0)
    if (withScreen) {
        //permukaan "layar" dilihat dari belakang, warnanya sama dengan fade
        //menghadap kamera yang datang dari -z; isinya jendela ke kamar (diisi Portals)
        const mat = new MeshBasicMaterial({ color: SCREEN_COLOR, side: DoubleSide, fog: false, toneMapped: false })
        const s = new Mesh(new PlaneGeometry(GATE_W, GATE_H), mat)
        s.rotation.y = Math.PI
        s.name = 'ExitWindow'
        g.add(s)
    }
    return g
}

//gerbang masuk (kamera muncul dari sini) & gerbang keluar (sisi belakang layar)
export default function Gates() {
    const g = useMemo(() => ({ entry: frame(ENTRY_GATE, false), exit: frame(EXIT_GATE, true) }), [])
    useEffect(() => {
        const w = g.exit.getObjectByName('ExitWindow') as Mesh | undefined
        portalLinks.exitMat = (w?.material as MeshBasicMaterial) ?? null
        return () => {
            portalLinks.exitMat = null
            disposeTree(g.entry)
            disposeTree(g.exit)
        }
    }, [g])
    const showEntry = gp('worldAwak', 0.3)
    const showExit = gp('worldRoutinely', 0.9)
    useFrame(() => {
        const p = journey.get().progress
        g.entry.visible = p < showEntry
        g.exit.visible = p > showExit
    })
    return (
        <>
            <primitive object={g.entry} />
            <primitive object={g.exit} />
        </>
    )
}
