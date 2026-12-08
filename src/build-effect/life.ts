import type { Object3D } from 'three'
import { seedOf } from '../scene/worlds/shared'
import type { ParsedWorld } from './parseWorld'

//kehidupan murah: burung berputar di langit, motor mengelilingi plaza, daun bergoyang. dipanggil tiap frame tanpa alokasi
type Orbiter = { o: Object3D; r: number; y: number; a0: number; speed: number; bob: number; phase: number; yaw0: number }
type Sway = { o: Object3D; rx: number; rz: number; phase: number; amp: number }

export type Life = { tick(t: number): void; reset(): void }

export function createLife(world: ParsedWorld): Life {
    const orbit = (list: Object3D[], speed: number, bob: number, spread: number): Orbiter[] =>
        list.map((o, i) => {
            const r = Math.hypot(o.position.x, o.position.z)
            const sd = seedOf(o.name)
            return { o, r, y: o.position.y, a0: Math.atan2(o.position.x, o.position.z), speed: speed * (1 + ((sd % 100) / 100) * spread) * (i % 2 ? -1 : 1), bob, phase: (sd % 628) / 100, yaw0: o.rotation.y }
        })
    const birds = orbit(world.birds, 0.08, 0.8, 0.5)
    const bikes = orbit(world.bikes, 0.1, 0, 0.2)
    const sways: Sway[] = world.foliage.map((o) => ({ o, rx: o.rotation.x, rz: o.rotation.z, phase: (seedOf(o.name) % 628) / 100, amp: 0.015 + (seedOf(o.name) % 10) / 600 }))

    const place = (b: Orbiter, t: number) => {
        const a = b.a0 + t * b.speed
        b.o.position.set(Math.sin(a) * b.r, b.y + Math.sin(t * 1.3 + b.phase) * b.bob, Math.cos(a) * b.r)
        //menghadap arah gerak (tangen lingkaran)
        b.o.rotation.y = a + (b.speed > 0 ? Math.PI / 2 : -Math.PI / 2)
    }
    return {
        tick(t) {
            for (const b of birds) place(b, t)
            for (const b of bikes) place(b, t)
            for (const s of sways) {
                s.o.rotation.z = s.rz + Math.sin(t * 0.9 + s.phase) * s.amp
                s.o.rotation.x = s.rx + Math.cos(t * 0.7 + s.phase) * s.amp * 0.6
            }
        },
        reset() {
            for (const b of birds) place(b, 0)
            for (const b of bikes) place(b, 0)
            for (const s of sways) {
                s.o.rotation.z = s.rz
                s.o.rotation.x = s.rx
            }
        },
    }
}
