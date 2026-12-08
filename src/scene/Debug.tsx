import { useEffect, type RefObject } from 'react'
import { addAfterEffect, useFrame } from '@react-three/fiber'
import { BufferGeometry, Euler, Float32BufferAttribute, Group, Line, LineBasicMaterial, Mesh, Points, PointsMaterial, Vector3 } from 'three'
import { isWorld, journey, phaseAt } from './journey'
import { rig } from '../camera/rig'
import type { Piece } from '../camera/path'

//waktu cpu per frame: dari useFrame pertama sampai selesai render
const stat = { t0: 0, cpu: 0, frame: 0, last: 0, n: 0 }

//garis jalur + titik kunci untuk satu bagian jalur
function pieceLine(piece: Piece, color: string) {
    const g = new Group()
    const pts: number[] = []
    const e = new Euler()
    const p = new Vector3()
    for (let i = 0; i <= 800; i++) {
        piece.evaluate(piece.p0 + ((piece.p1 - piece.p0) * i) / 800, p, e)
        pts.push(p.x, p.y, p.z)
    }
    const lg = new BufferGeometry()
    lg.setAttribute('position', new Float32BufferAttribute(pts, 3))
    g.add(new Line(lg, new LineBasicMaterial({ color, depthTest: false, transparent: true })))
    const kg = new BufferGeometry()
    kg.setAttribute('position', new Float32BufferAttribute(piece.keys.flatMap((k) => [k.pos.x, k.pos.y, k.pos.z]), 3))
    g.add(new Points(kg, new PointsMaterial({ color: '#ffffff', size: 6, sizeAttenuation: false, depthTest: false, transparent: true })))
    g.traverse((o) => (o.renderOrder = 9000))
    return g
}

function dispose(g: Group) {
    g.traverse((o) => {
        if (!(o instanceof Line || o instanceof Points || o instanceof Mesh)) return
        o.geometry.dispose()
        const m = o.material as LineBasicMaterial
        m.dispose()
    })
}

//?debug: garis jalur kamera + HUD kecil (segmen, lokal, fase, ruang, ms/frame)
export default function Debug({ roomRef, insideRef }: { roomRef: RefObject<Group | null>; insideRef: RefObject<Group | null> }) {
    useEffect(() => {
        const room = roomRef.current
        const inside = insideRef.current
        if (!room || !inside) return
        let path = rig.path
        let lines = [pieceLine(path.roomIn, '#ff9f43'), pieceLine(path.roomOut, '#4ade80'), pieceLine(path.inside, '#38bdf8')]
        room.add(lines[0], lines[1])
        inside.add(lines[2])
        //jalur kamar dibuat ulang kalau anchor glb berubah
        const iv = window.setInterval(() => {
            if (rig.path === path) return
            path = rig.path
            room.remove(lines[0], lines[1])
            dispose(lines[0])
            dispose(lines[1])
            lines = [pieceLine(path.roomIn, '#ff9f43'), pieceLine(path.roomOut, '#4ade80'), lines[2]]
            room.add(lines[0], lines[1])
        }, 500)
        return () => {
            window.clearInterval(iv)
            room.remove(lines[0], lines[1])
            inside.remove(lines[2])
            lines.forEach(dispose)
        }
    }, [roomRef, insideRef])

    //hud
    useEffect(() => {
        const el = document.createElement('div')
        el.style.cssText =
            'position:fixed;right:10px;top:10px;z-index:50;padding:6px 9px;font:12px/1.45 ui-monospace,Consolas,monospace;color:#d6e2ff;background:rgba(5,9,18,.78);border:1px solid #26324a;border-radius:6px;white-space:pre;pointer-events:none'
        document.body.appendChild(el)
        const off = addAfterEffect(() => {
            const now = performance.now()
            stat.cpu += (now - stat.t0 - stat.cpu) * 0.1
            if (stat.last) stat.frame += (now - stat.last - stat.frame) * 0.1
            stat.last = now
            stat.n++
            if (stat.n % 8 !== 0) return
            const s = journey.get()
            const phase = isWorld(s.segment) ? phaseAt(s.local) : '-'
            el.textContent =
                `segmen ${s.segment}\nlokal  ${s.local.toFixed(3)}\nfase   ${phase}\nruang  ${s.space}\n` +
                `p      ${s.progress.toFixed(4)}\ncpu    ${stat.cpu.toFixed(2)} ms/frame\nframe  ${stat.frame.toFixed(1)} ms`
        })
        return () => {
            off()
            el.remove()
        }
    }, [])

    useFrame(() => {
        stat.t0 = performance.now()
    }, -100)

    return null
}
