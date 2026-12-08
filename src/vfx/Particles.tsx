import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Float32BufferAttribute, Points } from 'three'
import { createParticleMaterial } from '../shaders/particles'
import { moodWeight } from './moods'
import { quality, useQuality } from './quality'

export type ParticlePreset = 'dust' | 'data' | 'firefly' | 'pollen'

type Preset = {
    count: number //jumlah di tier high
    box: [number, number, number]
    vel: [number, number, number] //m/s
    wobble: number
    size: number //meter
    blink: number
    colorA: string
    colorB: string
    glow: number
    shape: 0 | 1
    opacity: number
    anchorY?: number //kalau ada: tinggi kotak dikunci di y dunia ini (tidak ikut tinggi kamera)
}

export const PRESETS: Record<ParticlePreset, Preset> = {
    //debu hangat di cahaya senja
    dust: { count: 700, box: [120, 60, 120], vel: [0.35, 0.12, 0.1], wobble: 2.5, size: 0.14, blink: 0.2, colorA: '#ffc78a', colorB: '#ffe6c4', glow: 1.1, shape: 0, opacity: 0.55 },
    //bit/huruf data yang naik pelan (neon)
    data: { count: 520, box: [100, 80, 100], vel: [0, 3.2, 0], wobble: 0.6, size: 0.2, blink: 0.8, colorA: '#38e8ff', colorB: '#ff4fd8', glow: 1.8, shape: 1, opacity: 0.9 },
    //kunang-kunang berkedip, dekat tanah
    firefly: { count: 170, box: [90, 26, 90], vel: [0, 0.2, 0], wobble: 4, size: 0.4, blink: 1, colorA: '#e6ff8a', colorB: '#8aff9c', glow: 2.2, shape: 0, opacity: 0.95, anchorY: 8 },
    //serbuk sari pastel melayang turun
    pollen: { count: 520, box: [100, 50, 100], vel: [0.25, -0.18, 0.12], wobble: 3, size: 0.13, blink: 0.15, colorA: '#fff3c9', colorB: '#ffd9e6', glow: 1, shape: 0, opacity: 0.7 },
}

type Props = {
    preset: ParticlePreset
    //jumlah dasar (tier high); dikali profil tier
    count?: number
    //opasitas 0..1 (pengali), atau fungsi yang dipanggil tiap frame
    opacity?: number | (() => number)
    colorA?: string
    colorB?: string
    follow?: boolean //kotak mengikuti kamera (default true)
}

//satu sistem partikel = satu draw call
export default function Particles({ preset, count, opacity = 1, colorA, colorB, follow = true }: Props) {
    const q = useQuality()
    const cfg = PRESETS[preset]
    const n = Math.max(0, Math.round((count ?? cfg.count) * q.particleScale))

    const sys = useMemo(() => {
        const geo = new BufferGeometry()
        const seed = new Float32Array(n * 4)
        for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
        geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3))
        geo.setAttribute('aSeed', new Float32BufferAttribute(seed, 4))
        const mat = createParticleMaterial()
        const u = mat.uniforms
        u.uBox.value.set(...cfg.box)
        u.uVel.value.set(...cfg.vel)
        u.uWobble.value = cfg.wobble
        u.uSize.value = cfg.size
        u.uBlink.value = cfg.blink
        u.uGlow.value = cfg.glow
        u.uShape.value = cfg.shape
        u.uColorA.value.set(colorA ?? cfg.colorA)
        u.uColorB.value.set(colorB ?? cfg.colorB)
        const pts = new Points(geo, mat)
        pts.frustumCulled = false
        pts.renderOrder = 10
        return { pts, geo, mat }
    }, [n, cfg, colorA, colorB])

    useEffect(
        () => () => {
            sys.geo.dispose()
            sys.mat.dispose()
        },
        [sys],
    )

    useFrame(({ camera, clock, size, gl }) => {
        const u = sys.mat.uniforms
        const o = (typeof opacity === 'function' ? opacity() : opacity) * cfg.opacity
        sys.pts.visible = o > 0.004 && n > 0
        if (!sys.pts.visible) return
        u.uOpacity.value = o
        //reduced motion: waktu dibekukan, partikel diam
        u.uTime.value = quality.reducedMotion ? 0 : clock.elapsedTime
        const fov = (camera as { fov?: number }).fov ?? 45
        u.uPx.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((fov * Math.PI) / 360))
        if (follow) u.uCenter.value.copy(camera.position)
        if (cfg.anchorY !== undefined) u.uCenter.value.y = cfg.anchorY
    }, -1)

    return <primitive object={sys.pts} />
}

//empat sistem sekaligus, opasitasnya mengikuti suasana (debu senja, bit neon, serbuk sari, bit lorong)
//pasang di dalam grup 'inside'
export function MoodParticles() {
    const dust = useMemo(() => () => moodWeight('worldAwak'), [])
    const data = useMemo(() => () => moodWeight('worldPostNow'), [])
    const pollen = useMemo(() => () => moodWeight('worldRoutinely'), [])
    const tunnel = useMemo(() => () => moodWeight('tunnel') * 0.8, [])
    return (
        <>
            <Particles preset="dust" opacity={dust} />
            <Particles preset="firefly" opacity={dust} colorA="#ffcf7a" colorB="#ff9a5a" count={90} />
            <Particles preset="data" opacity={data} />
            <Particles preset="pollen" opacity={pollen} />
            <Particles preset="data" opacity={tunnel} colorA="#7dd3fc" colorB="#a78bfa" count={380} />
        </>
    )
}
