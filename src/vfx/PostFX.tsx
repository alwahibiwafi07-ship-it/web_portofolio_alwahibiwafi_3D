import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Bloom, DepthOfField, EffectComposer, N8AO, SMAA, ToneMapping, Vignette, createEffectComponent } from '@react-three/postprocessing'
import { ToneMappingMode, type BloomEffect, type DepthOfFieldEffect, type VignetteEffect } from 'postprocessing'
import type { Vector3 } from 'three'
import { rig } from '../camera/rig'
import { moodState } from './moods'
import { PortalEffect } from './PortalEffect'
import { quality, useQuality } from './quality'
import { tickVfx, vfxState } from './vfxState'

const PortalFx = createEffectComponent<typeof PortalEffect, object>(PortalEffect)

export type PostFXProps = {
    //semua efek bisa dimatikan; undefined = ikut tier kualitas
    enabled?: boolean //false = tidak ada composer sama sekali (render biasa)
    ao?: boolean
    bloom?: boolean
    vignette?: boolean
    portal?: boolean //efek portal + kilatan
    dof?: boolean
    smaa?: boolean
    toneMapping?: boolean
    //pengali kuat bloom / vignette di atas nilai dari mood
    bloomGain?: number
    vignetteGain?: number
    //depth of field ringan: titik fokus (dunia) dan jumlah 0..1 (dipanggil tiap frame)
    dofTarget?: Vector3 | null
    dofAmount?: () => number
}

//radius AO per ruang (kamar berskala meter kecil, dunia dalam berskala puluhan meter)
const AO = {
    room: { radius: 0.4, falloff: 0.6, intensity: 2.2 },
    inside: { radius: 6, falloff: 2, intensity: 2 },
}

type AoLike = { configuration: { aoRadius: number; distanceFalloff: number; intensity: number } }

//komposer postprocessing: AO, DOF, bloom, vignette, portal, tone mapping, SMAA
//pasang SEBAGAI ANAK TERAKHIR di dalam <Canvas>; komposer mengambil alih render (renderPriority 1)
export default function PostFX(props: PostFXProps) {
    const q = useQuality()
    const advance = useThree((s) => s.advance)
    const [ov, setOv] = useState<Partial<PostFXProps>>({})
    const p = { ...props, ...ov }

    const enabled = p.enabled ?? true
    const ao = p.ao ?? q.ao
    const bloom = p.bloom ?? true
    const vignette = p.vignette ?? true
    const portal = p.portal ?? true
    const dof = p.dof ?? q.dof
    const tone = p.toneMapping ?? true
    //N8AO tidak akur dengan MSAA komposer, jadi saat AO aktif anti-alias lewat SMAA
    const smaa = p.smaa ?? (ao ? true : q.smaa)
    const msaa = ao ? 0 : q.msaa

    const bloomRef = useRef<BloomEffect>(null)
    const vigRef = useRef<VignetteEffect>(null)
    const dofRef = useRef<DepthOfFieldEffect>(null)
    const aoRef = useRef<AoLike | null>(null)
    const lastSpace = useRef<'room' | 'inside' | ''>('')

    useFrame(() => {
        tickVfx()
        const b = bloomRef.current
        if (b) b.intensity = moodState.bloom * (p.bloomGain ?? 1)
        const v = vigRef.current
        if (v) v.darkness = moodState.vignette * (p.vignetteGain ?? 1)
        const a = aoRef.current
        const sp = rig.pose.space
        if (a && sp !== lastSpace.current) {
            lastSpace.current = sp
            const c = AO[sp]
            a.configuration.aoRadius = c.radius
            a.configuration.distanceFalloff = c.falloff
            a.configuration.intensity = c.intensity
        }
        const d = dofRef.current
        if (d) {
            const amt = p.dofAmount ? p.dofAmount() : 0
            d.bokehScale = 0.001 + amt * 2.5
            d.target = amt > 0.01 ? (p.dofTarget ?? null) : null
        }
    }, 0)

    //alat dev: render satu frame penuh dengan efek, ubah flag lewat konsol
    useEffect(() => {
        if (!import.meta.env.DEV) return
        const w = window as unknown as Record<string, unknown>
        w.__postfx = {
            render: () => advance(performance.now() / 1000, true),
            set: (v: Partial<PostFXProps>) => setOv((o) => ({ ...o, ...v })),
            reset: () => setOv({}),
            portal: (v: number) => (vfxState.portal = v),
            flash: (v: number) => (vfxState.flash = v),
            tier: (t: 'low' | 'high') => quality.set(t),
            mood: () => ({ bloom: moodState.bloom, vignette: moodState.vignette, exposure: moodState.exposure }),
            flags: () => ({ enabled, ao, bloom, vignette, portal, dof, tone, smaa, msaa }),
        }
        return () => {
            delete w.__postfx
        }
    })

    if (!enabled) return null

    return (
        <EffectComposer multisampling={msaa} renderPriority={1} enableNormalPass={false}>
            {ao ? <N8AO ref={aoRef as never} quality="medium" aoRadius={0.4} distanceFalloff={0.6} intensity={2.2} halfRes={false} depthAwareUpsampling /> : null}
            {dof ? <DepthOfField ref={dofRef} focusDistance={20} focusRange={30} bokehScale={0.001} /> : null}
            {bloom ? <Bloom ref={bloomRef} mipmapBlur luminanceThreshold={0.85} luminanceSmoothing={0.25} intensity={0.6} radius={0.7} levels={q.bloomLevels} /> : null}
            {vignette ? <Vignette ref={vigRef} offset={0.3} darkness={0.5} /> : null}
            {portal ? <PortalFx /> : null}
            {tone ? <ToneMapping mode={ToneMappingMode.ACES_FILMIC} /> : null}
            {smaa ? <SMAA /> : null}
        </EffectComposer>
    )
}
