import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type PointLight } from 'three'
import { gp } from '../camera/path'
import { journey } from './journey'

const smooth = (a: number, b: number, x: number) => {
    const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a)
    return t * t * (3 - 2 * t)
}

//tambahan kamar sementara: latar sisi +z dan cahaya pengisi untuk kamar akhir
export default function RoomExtras() {
    const fill = useRef<PointLight>(null)

    const back = useMemo(() => {
        const c = document.createElement('canvas')
        c.width = 8
        c.height = 256
        const g = c.getContext('2d')!
        const grad = g.createLinearGradient(0, 0, 0, 256)
        grad.addColorStop(0, '#0d1730')
        grad.addColorStop(0.55, '#1a2340')
        grad.addColorStop(1, '#161827')
        g.fillStyle = grad
        g.fillRect(0, 0, 8, 256)
        const tex = new CanvasTexture(c)
        tex.colorSpace = SRGBColorSpace
        const mat = new MeshBasicMaterial({ map: tex, fog: false })
        return { tex, mat, geo: new PlaneGeometry(14, 7) }
    }, [])

    useEffect(
        () => () => {
            back.tex.dispose()
            back.mat.dispose()
            back.geo.dispose()
        },
        [back],
    )

    useFrame(() => {
        const l = fill.current
        if (!l) return
        const p = journey.get().progress
        l.intensity = 2.6 * smooth(gp('portalOut', 0.5), gp('about', 0.4), p)
    })

    return (
        <>
            {/* TODO: hapus kalau modeler sudah membuat dinding sisi +z */}
            <mesh name="TEMP_BackdropPlusZ" geometry={back.geo} material={back.mat} position={[-0.4, 2.4, 2.6]} rotation={[0, Math.PI, 0]} />
            {/* cahaya pengisi lembut di p 0.78-1 */}
            <pointLight ref={fill} position={[-0.5, 1.9, 1.3]} color="#aebfe8" intensity={0} distance={7} decay={2} />
        </>
    )
}
