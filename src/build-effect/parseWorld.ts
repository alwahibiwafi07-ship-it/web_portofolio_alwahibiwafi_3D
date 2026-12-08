import { InstancedMesh, Mesh, type Material, type Object3D } from 'three'
import { LAYERS, type LayerId } from '../scene/journey'

//membaca model dunia (glb atau sintetis) menjadi daftar potongan per lapisan, anchor, layar, material emissive, foliage, kehidupan

export type Piece = {
    node: Object3D
    name: string
    layer: number //indeks di LAYERS
    order: number
    instanced: InstancedMesh | null
}

export type ParsedWorld = {
    root: Object3D
    layers: Piece[][] //per lapisan, urut build_order
    anchors: Partial<Record<LayerId, Object3D>>
    cams: Record<string, Object3D>
    screens: Mesh[] //Screen_FE_*
    emitMeshes: Mesh[] //mesh bermaterial Emit_* (di mana pun)
    foliage: Object3D[]
    birds: Object3D[]
    bikes: Object3D[]
    hasGround: boolean
}

const PIECE = /^L([1-5])_/
const LAYER_BY_PREFIX = ['ui', 'database', 'backend', 'frontend', 'deploy']

function layerOf(o: Object3D): number {
    const ud = o.userData as { layer?: unknown }
    if (typeof ud.layer === 'string') {
        const i = (LAYERS as readonly string[]).indexOf(ud.layer)
        if (i >= 0) return i
    }
    const m = PIECE.exec(o.name)
    return m ? Number(m[1]) - 1 : -1
}

export function layerIndexOfNode(o: Object3D): number {
    for (let n: Object3D | null = o; n; n = n.parent) {
        const i = layerOf(n)
        if (i >= 0) return i
    }
    return -1
}

export function parseWorld(root: Object3D): ParsedWorld {
    const out: ParsedWorld = { root, layers: LAYERS.map(() => []), anchors: {}, cams: {}, screens: [], emitMeshes: [], foliage: [], birds: [], bikes: [], hasGround: false }
    const hasInstanced = (o: Object3D) => {
        let r: InstancedMesh | null = null
        if (o instanceof InstancedMesh) r = o
        return r
    }
    //potongan = simpul terluar yang namanya L#_ atau punya userData.layer + build_order
    const walk = (o: Object3D, inPiece: boolean) => {
        const n = o.name
        const li = layerOf(o)
        let nowIn = inPiece
        if (!inPiece && li >= 0 && (PIECE.test(n) || (o.userData as { build_order?: unknown }).build_order !== undefined)) {
            const bo = (o.userData as { build_order?: unknown }).build_order
            out.layers[li].push({ node: o, name: n, layer: li, order: typeof bo === 'number' ? bo : 1e6, instanced: hasInstanced(o) })
            nowIn = true
        }
        if (n.startsWith('Anchor_')) {
            const id = n.slice(7) as LayerId
            if ((LAYERS as readonly string[]).includes(id)) out.anchors[id] = o
        } else if (n.startsWith('Cam_')) out.cams[n] = o
        else if (n.startsWith('Foliage_') && !(o instanceof InstancedMesh)) out.foliage.push(o)
        else if (n.startsWith('Life_Bird_')) out.birds.push(o)
        else if (n.startsWith('Life_Bike_')) out.bikes.push(o)
        else if (n.startsWith('Env_Ground')) out.hasGround = true
        if (o instanceof Mesh) {
            if (n.startsWith('Screen_FE_')) out.screens.push(o)
            const mats: Material[] = Array.isArray(o.material) ? o.material : [o.material]
            if (mats.some((m) => m.name.startsWith('Emit_'))) out.emitMeshes.push(o)
        }
        for (const c of o.children) walk(c, nowIn)
    }
    walk(root, false)
    for (const l of out.layers) l.sort((a, b) => a.order - b.order || (a.name < b.name ? -1 : 1))
    return out
}

export { LAYER_BY_PREFIX }
