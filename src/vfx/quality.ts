import { useSyncExternalStore } from 'react'

//tier kualitas efek: high = laptop/desktop, low = HP / perangkat lemah
//override lewat ?q=low atau ?q=high

export type Tier = 'high' | 'low'

export type QualityProfile = {
    tier: Tier
    dprMax: number //batas atas dpr yang disarankan untuk <Canvas dpr={[1, dprMax]}>
    shadowMap: number //ukuran shadow map matahari ruang dalam
    particleScale: number //pengali jumlah partikel
    ao: boolean
    dof: boolean
    bloomLevels: number
    msaa: number
    smaa: boolean
    clouds: boolean
}

const PROFILES: Record<Tier, QualityProfile> = {
    high: { tier: 'high', dprMax: 2, shadowMap: 2048, particleScale: 1, ao: true, dof: true, bloomLevels: 7, msaa: 4, smaa: false, clouds: true },
    low: { tier: 'low', dprMax: 1.5, shadowMap: 1024, particleScale: 0.3, ao: false, dof: false, bloomLevels: 4, msaa: 0, smaa: true, clouds: false },
}

export function detectTier(): Tier {
    if (typeof window === 'undefined') return 'high'
    const q = new URLSearchParams(window.location.search).get('q')
    if (q === 'low' || q === 'high') return q
    const nav = navigator as Navigator & { deviceMemory?: number }
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const small = Math.min(window.innerWidth, window.innerHeight) < 600 || window.innerWidth < 760
    const mem = nav.deviceMemory !== undefined && nav.deviceMemory <= 4
    const cpu = nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4
    return coarse || small || mem || cpu ? 'low' : 'high'
}

export function prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

let tier: Tier = detectTier()
const listeners = new Set<() => void>()

export const quality = {
    get tier(): Tier {
        return tier
    },
    get profile(): QualityProfile {
        return PROFILES[tier]
    },
    //reduced motion = tanpa partikel bergerak & tanpa efek portal berat
    reducedMotion: prefersReducedMotion(),
    set(next: Tier) {
        if (next === tier) return
        tier = next
        for (const fn of listeners) fn()
    },
    subscribe(fn: () => void) {
        listeners.add(fn)
        return () => {
            listeners.delete(fn)
        }
    },
}

export function useQuality(): QualityProfile {
    return useSyncExternalStore(quality.subscribe, () => PROFILES[tier], () => PROFILES[tier])
}
