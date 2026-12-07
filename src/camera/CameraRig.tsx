import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import type { OrbitControls } from 'three-stdlib'
import type { CamName, Spots } from '../scene/Desk'

//pindah kamera pelan-pelan ke posisi yang dipilih (sementara, buat uji checkpoint 1)
export default function CameraRig({ spots, active }: { spots: Spots | null; active: CamName }) {
    const camera = useThree((s) => s.camera)
    const controls = useThree((s) => s.controls) as OrbitControls | null
    const anim = useRef<{ fromPos: Vector3; fromTarget: Vector3; t: number } | null>(null)
    const first = useRef(true)

    useEffect(() => {
        if (import.meta.env.DEV) Object.assign(window, { __cam: camera, __ctl: controls, __spots: spots })
        if (!spots || !controls) return
        if (first.current) {
            //pertama kali langsung lompat ke posisi hero
            first.current = false
            camera.position.copy(spots.Hero.pos)
            controls.target.copy(spots.Hero.target)
            controls.update()
            return
        }
        anim.current = { fromPos: camera.position.clone(), fromTarget: controls.target.clone(), t: 0 }
    }, [spots, controls, active, camera])

    useFrame((_, delta) => {
        const a = anim.current
        if (!a || !spots || !controls) return
        a.t = Math.min(1, a.t + delta / 1.2)
        const e = a.t < 0.5 ? 4 * a.t ** 3 : 1 - (-2 * a.t + 2) ** 3 / 2
        camera.position.lerpVectors(a.fromPos, spots[active].pos, e)
        controls.target.lerpVectors(a.fromTarget, spots[active].target, e)
        controls.update()
        if (a.t === 1) anim.current = null
    })

    return null
}
