import { fallbackAnchors, type RoomAnchors } from '../scene/roomAnchors'
import { buildPath, createPose, type JourneyPath } from './path'

//keadaan bersama kamera (dibaca di useFrame, tanpa setState)
export const rig = {
    anchors: fallbackAnchors() as RoomAnchors,
    path: buildPath(fallbackAnchors()) as JourneyPath,
    pose: createPose(),
    snap: false, //true saat jump/shot: tanpa parallax & peredam
    mounted: new Set<string>(), //modul yang sudah termuat: 'desk', dunia, 'tunnel'
}

const listeners = new Set<() => void>()

export function setAnchors(a: RoomAnchors) {
    rig.anchors = a
    rig.path = buildPath(a)
    emitMounted()
}

export function markMounted(id: string, on: boolean) {
    if (on) rig.mounted.add(id)
    else rig.mounted.delete(id)
    emitMounted()
}

function emitMounted() {
    for (const fn of listeners) fn()
}

export function onMountedChange(fn: () => void) {
    listeners.add(fn)
    return () => {
        listeners.delete(fn)
    }
}
