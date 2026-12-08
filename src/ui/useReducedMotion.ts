import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

function subscribe(fn: () => void) {
    const mq = window.matchMedia(QUERY)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
}

const read = () => window.matchMedia(QUERY).matches

//true kalau pengunjung memilih "kurangi gerakan" di sistem operasinya
export function useReducedMotion(): boolean {
    return useSyncExternalStore(subscribe, read, () => false)
}
