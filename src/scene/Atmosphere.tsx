import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DirectionalLight, Fog, HemisphereLight } from 'three'
import { journey } from './journey'
import { rig } from '../camera/rig'
import { ROOM_BG, THEME_STOPS, THEMES, type ThemeKey } from './themes'

type Mix = { bg: Color; sky: Color; low: Color; sun: Color; fogNear: number; fogFar: number; hemi: number; sunI: number }

//latar, kabut, dan cahaya sementara di dalam layar, berganti halus mengikuti progres
export default function Atmosphere() {
    const scene = useThree((s) => s.scene)
    const hemi = useRef<HemisphereLight>(null)
    const sun = useRef<DirectionalLight>(null)

    const c = useMemo(() => {
        const pal = {} as Record<ThemeKey, Mix>
        for (const k of Object.keys(THEMES) as ThemeKey[]) {
            const t = THEMES[k]
            pal[k] = { bg: new Color(t.bg), sky: new Color(t.sky), low: new Color(t.low), sun: new Color(t.sun), fogNear: t.fogNear, fogFar: t.fogFar, hemi: t.hemi, sunI: t.sunI }
        }
        return { pal, room: new Color(ROOM_BG), bg: new Color(ROOM_BG), fog: new Fog(ROOM_BG, 100, 200) }
    }, [])

    useLayoutEffect(() => {
        scene.background = c.bg
        scene.fog = c.fog
        return () => {
            if (scene.background === c.bg) scene.background = null
            if (scene.fog === c.fog) scene.fog = null
        }
    }, [scene, c])

    useFrame(() => {
        if (rig.pose.space === 'room') {
            c.bg.copy(c.room)
            c.fog.color.copy(c.room)
            //kabut sejauh ini tidak pernah terlihat di kamar (far kamera 50 m)
            c.fog.near = 100
            c.fog.far = 200
            return
        }
        const p = journey.get().progress
        let i = 0
        while (i < THEME_STOPS.length - 2 && p >= THEME_STOPS[i + 1][0]) i++
        const [pa, ka] = THEME_STOPS[i]
        const [pb, kb] = THEME_STOPS[i + 1]
        let f = pb > pa ? (p - pa) / (pb - pa) : 1
        f = f < 0 ? 0 : f > 1 ? 1 : f
        f = f * f * (3 - 2 * f)
        const A = c.pal[ka]
        const B = c.pal[kb]
        c.bg.copy(A.bg).lerp(B.bg, f)
        c.fog.color.copy(c.bg)
        c.fog.near = A.fogNear + (B.fogNear - A.fogNear) * f
        c.fog.far = A.fogFar + (B.fogFar - A.fogFar) * f
        const h = hemi.current
        if (h) {
            h.color.copy(A.sky).lerp(B.sky, f)
            h.groundColor.copy(A.low).lerp(B.low, f)
            h.intensity = A.hemi + (B.hemi - A.hemi) * f
        }
        const s = sun.current
        if (s) {
            s.color.copy(A.sun).lerp(B.sun, f)
            s.intensity = A.sunI + (B.sunI - A.sunI) * f
        }
    }, -1)

    //arah cahaya matahari = posisi ke titik nol (cahaya arah tidak bergantung letak)
    return (
        <>
            <hemisphereLight ref={hemi} args={['#ffffff', '#222222', 1]} />
            <directionalLight ref={sun} position={[40, 90, 25]} intensity={1} />
        </>
    )
}
