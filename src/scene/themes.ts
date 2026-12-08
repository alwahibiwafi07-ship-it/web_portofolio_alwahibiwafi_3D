import type { WorldId } from './journey'
import { gp } from '../camera/path'

//warna SEMENTARA tiap tema (nanti diambil alih vfx-lighting)
export type ThemeKey = 'gate' | WorldId | 'tunnel'

export type Theme = {
    bg: string //latar = warna kabut
    fogNear: number
    fogFar: number
    sky: string //cahaya hemisphere atas
    low: string //cahaya hemisphere bawah
    hemi: number
    sun: string
    sunI: number
    ground: string
    grid: string
    silhouette: string
}

export const ROOM_BG = '#0a1120'

//warna layar monitor, dipakai fade saat menembus layar
export const SCREEN_COLOR = '#1b2a4a'

export const THEMES: Record<ThemeKey, Theme> = {
    gate: { bg: '#101c38', fogNear: 60, fogFar: 330, sky: '#7d93c9', low: '#1a2238', hemi: 1, sun: '#a9c1ff', sunI: 1, ground: '#0c1428', grid: '#3d5a9e', silhouette: '#18264a' },
    //senja hangat merah-emas
    worldAwak: { bg: '#6b2c22', fogNear: 70, fogFar: 340, sky: '#ffb38a', low: '#3a1a12', hemi: 1.15, sun: '#ffb36b', sunI: 2.2, ground: '#2a1410', grid: '#e0a85a', silhouette: '#4a1f19' },
    //malam ungu
    worldPostNow: { bg: '#1a1038', fogNear: 60, fogFar: 320, sky: '#9b87ff', low: '#140b28', hemi: 0.95, sun: '#c4a6ff', sunI: 1.4, ground: '#110b24', grid: '#8b5cf6', silhouette: '#261a52' },
    //pagi pastel
    worldRoutinely: { bg: '#cfe1ee', fogNear: 80, fogFar: 380, sky: '#ffffff', low: '#b9cbb4', hemi: 1.3, sun: '#fff1d6', sunI: 1.8, ground: '#dfe8ee', grid: '#7fa9c9', silhouette: '#a5c3d8' },
    tunnel: { bg: '#05080f', fogNear: 25, fogFar: 170, sky: '#5b7bd6', low: '#05080f', hemi: 0.8, sun: '#7dd3fc', sunI: 1, ground: '#05080f', grid: '#38bdf8', silhouette: '#0b1222' },
}

//titik perpindahan tema sepanjang progres (diantara dua titik = campuran halus)
export const THEME_STOPS: readonly [number, ThemeKey][] = [
    [gp('worldAwak', 0), 'gate'],
    [gp('worldAwak', 0.07), 'worldAwak'],
    [gp('worldAwak', 0.9), 'worldAwak'],
    [gp('worldPostNow', 0.08), 'worldPostNow'],
    [gp('worldPostNow', 0.9), 'worldPostNow'],
    [gp('worldRoutinely', 0.08), 'worldRoutinely'],
    [gp('worldRoutinely', 0.9), 'worldRoutinely'],
    [gp('tunnel', 0.12), 'tunnel'],
    [gp('portalOut', 0.3), 'tunnel'],
    [gp('portalOut', 0.5), 'gate'],
]
