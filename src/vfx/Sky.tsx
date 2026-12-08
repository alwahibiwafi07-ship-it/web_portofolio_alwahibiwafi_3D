import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh, SphereGeometry } from 'three'
import { createSkyMaterial } from '../shaders/sky'
import { moodState } from './moods'
import { quality } from './quality'

//kubah langit untuk ruang dalam layar. parameter dari moodState (diisi Atmosphere)
export default function Sky() {
    const sky = useMemo(() => {
        const geo = new SphereGeometry(1, 32, 16)
        const mat = createSkyMaterial()
        const mesh = new Mesh(geo, mat)
        mesh.frustumCulled = false
        mesh.renderOrder = -1000
        return { mesh, geo, mat }
    }, [])

    useEffect(
        () => () => {
            sky.geo.dispose()
            sky.mat.dispose()
        },
        [sky],
    )

    useFrame(({ clock }) => {
        const u = sky.mat.uniforms
        const m = moodState
        u.uZenith.value.copy(m.zenith)
        u.uHorizon.value.copy(m.horizon)
        u.uGround.value.copy(m.ground)
        u.uFog.value.copy(m.fog)
        u.uSunColor.value.copy(m.sunColor)
        u.uSunDir.value.copy(m.lightDir)
        u.uCloudColor.value.copy(m.cloudColor)
        u.uSunSize.value = m.sunSize
        u.uGlow.value = m.glow
        u.uStars.value = m.stars
        u.uCloud.value = m.cloud
        u.uClouds.value = quality.profile.clouds ? 1 : 0
        //reduced motion: waktu dibekukan (bintang tidak berkelip, awan diam)
        u.uTime.value = quality.reducedMotion ? 0 : clock.elapsedTime
    }, -1)

    return <primitive object={sky.mesh} />
}
