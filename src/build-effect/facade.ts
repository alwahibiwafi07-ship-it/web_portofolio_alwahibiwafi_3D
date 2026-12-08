import { Color, FrontSide, Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader, type Texture } from 'three'
import type { ParsedWorld } from './parseWorld'

//pasang gambar fasad ke Screen_FE_01/02 sebagai emissive map. UV glTF = origin kiri-atas, jadi flipY=false
//kembalikan fungsi pembuang
export function applyFacade(world: ParsedWorld, srcs: string[], intensity = 1.1): () => void {
    const loaded: Texture[] = []
    let dead = false
    const loader = new TextureLoader()
    const base = import.meta.env.BASE_URL
    world.screens
        .slice()
        .sort((a, b) => (a.name < b.name ? -1 : 1))
        .forEach((mesh, i) => {
            const src = srcs[i % Math.max(1, srcs.length)]
            if (!src) return
            loader.load(
                `${base}${src}`,
                (tex) => {
                    if (dead) return tex.dispose()
                    tex.colorSpace = SRGBColorSpace
                    tex.flipY = false
                    tex.anisotropy = 8
                    loaded.push(tex)
                    apply(mesh, tex, intensity)
                },
                undefined,
                () => undefined,
            )
        })
    return () => {
        dead = true
        for (const t of loaded) t.dispose()
    }
}

function apply(mesh: Mesh, tex: Texture, intensity: number) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const m of mats) {
        const s = m as MeshStandardMaterial
        if (!s.isMeshStandardMaterial) continue
        s.color = new Color('#050608')
        s.map = null
        s.side = FrontSide
        s.emissive = new Color('#ffffff')
        s.emissiveMap = tex
        s.emissiveIntensity = intensity
        s.needsUpdate = true
    }
}
