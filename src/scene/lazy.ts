import { segmentIndex, type SegmentId } from './journey'

//isi dalam layar yang dimuat malas (modul sendiri-sendiri)
export const LAZY_IDS = ['worldAwak', 'worldPostNow', 'worldRoutinely', 'tunnel'] as const satisfies readonly SegmentId[]
export type LazyId = (typeof LAZY_IDS)[number]

//di-mount hanya kalau segmen aktif berjarak paling jauh 1 segmen
export function wantMounted(id: LazyId, active: number) {
    return Math.abs(segmentIndex(id) - active) <= 1
}
