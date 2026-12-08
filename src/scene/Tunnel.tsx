import { useEffect, useLayoutEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Color, ConeGeometry, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OctahedronGeometry, Quaternion, TorusGeometry, Vector3 } from 'three'
import { gp, INSIDE_PIECE } from '../camera/path'
import { markMounted } from '../camera/rig'
import { disposeTree } from './worlds/shared'

//titik sepanjang jalur kamera di lorong (jarak lintasan, posisi, arah)
function sampleTunnel() {
    const pa = gp('tunnel', 0.02)
    const pb = gp('portalOut', 0.42)
    const e = new Euler()
    const pts: { s: number; pos: Vector3 }[] = []
    let s = 0
    const prev = new Vector3()
    for (let i = 0; i <= 1500; i++) {
        const pos = new Vector3()
        INSIDE_PIECE.evaluate(pa + ((pb - pa) * i) / 1500, pos, e)
        if (i > 0) s += pos.distanceTo(prev)
        prev.copy(pos)
        pts.push({ s, pos })
    }
    const at = (d: number) => {
        let i = 0
        while (i < pts.length - 2 && pts[i + 1].s < d) i++
        const a = pts[i]
        const b = pts[i + 1]
        const f = b.s > a.s ? (d - a.s) / (b.s - a.s) : 0
        const pos = a.pos.clone().lerp(b.pos, Math.min(1, Math.max(0, f)))
        const tan = b.pos.clone().sub(a.pos).normalize()
        return { pos, tan }
    }
    return { length: s, at }
}

const UP = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)

//lorong skill placeholder: cincin di sepanjang jalur, 12 skill, 1 kartu "Bot WA" di bagian AI
export default function Tunnel() {
    const t = useMemo(() => {
        const tun = sampleTunnel()
        const group = new Group()
        const m = new Matrix4()
        const q = new Quaternion()
        const one = new Vector3(1, 1, 1)

        //cincin
        const step = 14
        const count = Math.floor(tun.length / step)
        const rings = new InstancedMesh(new TorusGeometry(9, 0.22, 6, 48), new MeshStandardMaterial({ color: '#38bdf8', emissive: '#38bdf8', emissiveIntensity: 1.2, roughness: 0.4 }), count)
        for (let i = 0; i < count; i++) {
            const { pos, tan } = tun.at((i + 0.5) * step)
            q.setFromUnitVectors(Z, tan)
            rings.setMatrixAt(i, m.compose(pos, q, one))
        }
        rings.instanceMatrix.needsUpdate = true
        rings.computeBoundingSphere()
        group.add(rings)

        //12 skill: bentuk menyala bergantian kiri-kanan
        const skills: Mesh[] = []
        const geo = new OctahedronGeometry(1.3, 0)
        for (let k = 0; k < 12; k++) {
            const { pos, tan } = tun.at(tun.length * (0.08 + (0.7 * k) / 11))
            const right = new Vector3().crossVectors(tan, UP).normalize()
            const up = new Vector3().crossVectors(right, tan).normalize()
            const side = k % 2 === 0 ? 1 : -1
            const color = new Color().setHSL(k / 12, 0.75, 0.6)
            const mesh = new Mesh(geo, new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.1, roughness: 0.35 }))
            mesh.position.copy(pos).addScaledVector(right, side * 5.4).addScaledVector(up, k % 4 < 2 ? 0.6 : 2.8)
            group.add(mesh)
            skills.push(mesh)
        }

        //kartu Bot WA: panel pesan besar + ekor gelembung chat, menonjol di bagian AI
        const { pos, tan } = tun.at(tun.length * 0.86)
        const right = new Vector3().crossVectors(tan, UP).normalize()
        const card = new Group()
        const cardMat = new MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.3, roughness: 0.4 })
        card.add(new Mesh(new BoxGeometry(7, 4.4, 0.35), cardMat))
        const tail = new Mesh(new ConeGeometry(0.9, 1.6, 3), cardMat)
        tail.rotation.z = Math.PI * 0.75
        tail.position.set(-3.2, -2.4, 0)
        card.add(tail)
        card.position.copy(pos).addScaledVector(right, 5.2).add(new Vector3(0, 1.4, 0))
        //menghadap kamera yang datang, sedikit miring ke tengah lorong
        card.lookAt(card.position.clone().addScaledVector(tan, -10).addScaledVector(right, -4))
        group.add(card)

        return { group, skills, card }
    }, [])

    useLayoutEffect(() => {
        markMounted('tunnel', true)
        return () => markMounted('tunnel', false)
    }, [])

    useEffect(() => () => disposeTree(t.group), [t])

    useFrame((_, delta) => {
        for (let k = 0; k < t.skills.length; k++) t.skills[k].rotation.y += delta * (0.4 + k * 0.03)
    })

    return <primitive object={t.group} />
}
