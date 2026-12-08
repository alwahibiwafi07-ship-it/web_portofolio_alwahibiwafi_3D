import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DirectionalLight, Fog, HemisphereLight, Vector3 } from 'three'
import { rig } from '../camera/rig'
import { INSIDE_ORIGIN, WORLD_LAYOUT } from '../camera/inside'
import { journey, WORLDS, type SegmentId } from '../scene/journey'
import { moodAt, moodState, roomMood, ROOM_BG } from './moods'
import { useQuality } from './quality'
import Sky from './Sky'

//suasana ruang dalam layar: latar, kabut, exposure, hemisphere, matahari ber-shadow, dan langit
//pasang di dalam grup 'inside' (menggantikan scene/Atmosphere.tsx sementara)
//kamar tetap memakai Lights.tsx + lampu Desk: di kamar komponen ini hanya mengatur latar & exposure

const SUN_DIST = 110
const BOX = 60
//titik parkir: tidak ada benda di sana, jadi shadow map hampir gratis di lorong / gerbang
const PARK = INSIDE_ORIGIN.clone().add(new Vector3(0, -4000, 0))
const SWITCH = 0.96 //pindah ke dunia berikutnya sedikit sebelum segmen berganti

const tmp = new Vector3()
const center = new Vector3()

//pusat bayangan untuk segmen + progres lokal
function shadowCenter(seg: SegmentId, local: number, out: Vector3) {
    let idx = -1
    if (seg === 'portalIn') idx = 0
    else {
        const w = (WORLDS as readonly SegmentId[]).indexOf(seg)
        if (w >= 0) idx = local > SWITCH ? w + 1 : w
    }
    if (idx < 0 || idx >= WORLD_LAYOUT.length) return out.copy(PARK)
    return out.copy(WORLD_LAYOUT[idx].center)
}

export default function Atmosphere({ shadows = true, sky = true }: { shadows?: boolean; sky?: boolean }) {
    const scene = useThree((s) => s.scene)
    const gl = useThree((s) => s.gl)
    const q = useQuality()

    const c = useMemo(
        () => ({
            bg: new Color(ROOM_BG),
            fog: new Fog(ROOM_BG, 100, 200),
            base: -1, //exposure dasar renderer (diambil di frame pertama, setelah onCreated)
            hemi: new HemisphereLight('#ffffff', '#222222', 1),
            sun: new DirectionalLight('#ffffff', 1),
        }),
        [],
    )

    useLayoutEffect(() => {
        const prevBg = scene.background
        const prevFog = scene.fog
        scene.background = c.bg
        scene.fog = c.fog
        return () => {
            scene.background = prevBg
            scene.fog = prevFog
            if (c.base > 0) gl.toneMappingExposure = c.base
        }
    }, [scene, gl, c])

    //ukuran shadow map mengikuti tier
    useEffect(() => {
        const s = c.sun
        const n = q.shadowMap
        if (s.shadow.mapSize.x === n) return
        s.shadow.mapSize.set(n, n)
        s.shadow.map?.dispose()
        s.shadow.map = null
    }, [q.shadowMap, c])

    //kotak bayangan tetap, hanya posisinya yang mengikuti dunia aktif
    useLayoutEffect(() => {
        const s = c.sun
        s.castShadow = shadows
        const cam = s.shadow.camera
        cam.left = -BOX
        cam.right = BOX
        cam.top = BOX
        cam.bottom = -BOX
        cam.near = 5
        cam.far = SUN_DIST + 150
        cam.updateProjectionMatrix()
        s.shadow.bias = -0.0003
        s.shadow.normalBias = 0.2
        s.shadow.radius = 3
    }, [c, shadows])

    useFrame(() => {
        const inside = rig.pose.space === 'inside'
        const j = journey.get()
        if (inside) moodAt(j.progress, moodState)
        else roomMood(moodState)
        const m = moodState

        c.bg.copy(m.fog)
        c.fog.color.copy(m.fog)
        c.fog.near = m.fogNear
        c.fog.far = m.fogFar
        if (c.base < 0) c.base = gl.toneMappingExposure
        gl.toneMappingExposure = c.base * m.exposure

        const h = c.hemi
        h.color.copy(m.hemiSky)
        h.groundColor.copy(m.hemiGround)
        h.intensity = m.hemiI

        if (inside) {
            const s = c.sun
            s.color.copy(m.lightColor)
            s.intensity = m.lightI
            shadowCenter(j.segment, j.local, center)
            //geser kotak ke arah bayangan jatuh supaya bayangan panjang tidak terpotong
            tmp.set(-m.lightDir.x, 0, -m.lightDir.z).normalize().multiplyScalar(BOX * 0.35)
            center.add(tmp)
            s.target.position.copy(center)
            s.position.copy(center).addScaledVector(m.lightDir, SUN_DIST)
            s.target.updateMatrixWorld()
        }
    }, -2)

    return (
        <>
            <primitive object={c.hemi} />
            <primitive object={c.sun} />
            <primitive object={c.sun.target} />
            {sky && <Sky />}
        </>
    )
}
