import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, Vector3 } from 'three'
import { journey } from '../scene/journey'
import { rig } from './rig'

//amplitudo parallax mouse (meter)
const PARALLAX = { room: 0.03, inside: 0.6 }

const right = new Vector3()
const up = new Vector3()

//menggerakkan kamera mengikuti jalur sesuai progres journey (dibaca tiap frame, tanpa setState)
export default function CameraRig() {
    const camera = useThree((s) => s.camera) as PerspectiveCamera
    const mouse = useRef({ tx: 0, ty: 0, x: 0, y: 0, on: false })

    useEffect(() => {
        const coarse = matchMedia('(pointer: coarse)')
        const reduce = matchMedia('(prefers-reduced-motion: reduce)')
        const m = mouse.current
        const check = () => {
            m.on = !coarse.matches && !reduce.matches
            if (!m.on) m.tx = m.ty = 0
        }
        const move = (e: PointerEvent) => {
            if (!m.on || e.pointerType === 'touch') return
            m.tx = (e.clientX / window.innerWidth) * 2 - 1
            m.ty = -((e.clientY / window.innerHeight) * 2 - 1)
        }
        const leave = () => {
            m.tx = m.ty = 0
        }
        check()
        coarse.addEventListener('change', check)
        reduce.addEventListener('change', check)
        window.addEventListener('pointermove', move, { passive: true })
        document.documentElement.addEventListener('pointerleave', leave)
        return () => {
            coarse.removeEventListener('change', check)
            reduce.removeEventListener('change', check)
            window.removeEventListener('pointermove', move)
            document.documentElement.removeEventListener('pointerleave', leave)
        }
    }, [])

    useFrame((_, delta) => {
        const pose = rig.pose
        rig.path.evaluate(journey.get().progress, pose)

        //parallax teredam, dikecilkan saat menembus layar
        const m = mouse.current
        if (rig.snap) {
            m.x = m.y = 0
        } else {
            const k = 1 - Math.exp(-Math.min(delta, 0.1) * 3.5)
            m.x += (m.tx - m.x) * k
            m.y += (m.ty - m.y) * k
        }
        camera.position.copy(pose.pos)
        camera.quaternion.copy(pose.quat)
        const amp = PARALLAX[pose.space] * (1 - pose.fade)
        if (amp > 0 && (m.x !== 0 || m.y !== 0)) {
            right.set(1, 0, 0).applyQuaternion(pose.quat)
            up.set(0, 1, 0).applyQuaternion(pose.quat)
            camera.position.addScaledVector(right, m.x * amp).addScaledVector(up, m.y * amp)
        }

        //lensa per ruang
        if (camera.fov !== pose.fov || camera.near !== pose.near || camera.far !== pose.far) {
            camera.fov = pose.fov
            camera.near = pose.near
            camera.far = pose.far
            camera.updateProjectionMatrix()
        }
        camera.updateMatrixWorld()

        if (journey.get().space !== pose.space) journey.setSpace(pose.space)
    }, -2)

    return null
}
