import { useEffect, useMemo, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Box3, CircleGeometry, Group, Mesh, Vector3, type Object3D } from 'three'
import { applyFacade, createLife, createSyntheticWorld, createWorldBuild, parseWorld, type Life, type WorldBuild } from '../../build-effect'
import { worldLayout } from '../../camera/inside'
import { markMounted, rig } from '../../camera/rig'
import { quality } from '../../vfx/quality'
import { labelAnchors } from '../labelAnchors'
import { journey, LAYERS, localProgress, type WorldId } from '../journey'
import { THEMES } from '../themes'
import { buildSilhouettes, type Terrain } from './PlaceholderWorld'
import { disposeTree, groundMaterial } from './shared'

//dunia dengan Menara Stack: model glb kalau ada, kalau belum pakai dunia sintetis berpenamaan sama
//menara dirakit mengikuti progres lokal dunia (lihat src/build-effect)

type Props = { id: WorldId; url: string; terrain: Terrain; facade: string[] }

const DEG = Math.PI / 180

type World = { outer: Group; extras: Group; root: Object3D; build: WorldBuild; life: Life; anchorPos: Vector3[]; halfW: number[] }
const exists = new Map<string, Promise<boolean>>()
function glbExists(url: string) {
    let p = exists.get(url)
    if (!p) {
        p = fetch(url, { method: 'HEAD' })
            .then((r) => r.ok && !(r.headers.get('content-type') ?? '').includes('html'))
            .catch(() => false)
        exists.set(url, p)
    }
    return p
}

export default function TowerWorld(props: Props) {
    const [src, setSrc] = useState<'check' | 'glb' | 'synthetic'>('check')
    useEffect(() => {
        let alive = true
        glbExists(props.url).then((ok) => alive && setSrc(ok ? 'glb' : 'synthetic'))
        return () => {
            alive = false
        }
    }, [props.url])
    if (src === 'check') return null
    return src === 'glb' ? <GlbSource {...props} /> : <Body {...props} makeRoot={() => createSyntheticWorld()} owned />
}

function GlbSource(props: Props) {
    const { scene } = useGLTF(props.url)
    return <Body {...props} makeRoot={() => scene.clone(true)} owned={false} />
}

function Body({ id, terrain, facade, makeRoot, owned }: Props & { makeRoot: () => Object3D; owned: boolean }) {
    const layout = worldLayout(id)
    const theme = THEMES[id]

    //dibuat di effect (bukan useMemo) supaya aman terhadap mount ganda StrictMode: tiap mount membuat dunia baru dan cleanup membongkarnya
    const [w, setW] = useState<World | null>(null)
    useEffect(() => {
        const outer = new Group()
        outer.position.copy(layout.center)
        const extras = new Group()
        outer.add(extras)
        const inner = new Group()
        inner.rotation.y = layout.facing * DEG
        outer.add(inner)
        const root = makeRoot()
        inner.add(root)
        outer.updateMatrixWorld(true)
        const parsed = parseWorld(root)

        if (!parsed.hasGround) {
            const ground = new Mesh(new CircleGeometry(100, 72), groundMaterial(theme.ground, theme.grid, 100))
            ground.rotation.x = -Math.PI / 2
            ground.renderOrder = -1
            extras.add(ground)
        }
        extras.add(buildSilhouettes(id, layout.center, terrain, theme.silhouette))

        //anchor label dari pose akhir (sebelum potongan diacak), digeser ke tepi kiri layar lapisan itu lewat halfW
        const box = new Box3()
        const anchorPos = LAYERS.map((l) => {
            const a = parsed.anchors[l]
            return a ? a.getWorldPosition(new Vector3()) : new Vector3(layout.center.x, 0, layout.center.z)
        })
        const halfW = LAYERS.map((_, i) => {
            box.makeEmpty()
            for (const pc of parsed.layers[i]) box.expandByObject(pc.node, true)
            return box.isEmpty() ? 6 : Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2
        })
        const mode = quality.reducedMotion || quality.tier === 'low' ? 'sweep' : 'fly'
        const build = createWorldBuild(parsed, mode)
        const life = createLife(parsed)
        const stopFacade = applyFacade(parsed, facade)
        const next: World = { outer, extras, root, build, life, anchorPos, halfW }
        setW(next)
        markMounted(id, true)
        return () => {
            markMounted(id, false)
            setW(null)
            build.dispose()
            stopFacade()
            disposeTree(extras)
            if (owned) disposeTree(root)
            if (labelAnchors.world === id) labelAnchors.world = null
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, terrain])

    const p = useMemo(() => new Vector3(), [])
    const right = useMemo(() => new Vector3(), [])
    useFrame(({ camera, size, clock }) => {
        if (!w) return
        //dunia yang jauh disembunyikan supaya grid tetangga tidak bocor di horizon
        const near = rig.pose.pos.distanceTo(layout.center) < 200
        w.outer.visible = near
        const st = journey.get()
        const active = st.segment === id
        if (!active && labelAnchors.world === id) labelAnchors.world = null
        if (!near) return
        w.build.update(localProgress(id, st.progress))
        if (!quality.reducedMotion) w.life.tick(clock.elapsedTime)

        if (!active) return
        labelAnchors.world = id
        right.setFromMatrixColumn(camera.matrixWorld, 0)
        right.y = 0
        right.normalize()
        for (let i = 0; i < LAYERS.length; i++) {
            const pt = labelAnchors.points[LAYERS[i]]
            const built = w.build.built[i]
            p.copy(w.anchorPos[i]).addScaledVector(right, -w.halfW[i] * 0.95).project(camera)
            pt.x = (p.x * 0.5 + 0.5) * size.width
            pt.y = (-p.y * 0.5 + 0.5) * size.height
            pt.built = built
            pt.visible = built > 0.02 && p.z > -1 && p.z < 1 && pt.x > -20 && pt.x < size.width + 20 && pt.y > -20 && pt.y < size.height + 20
        }
    })

    return w ? <primitive object={w.outer} /> : null
}
