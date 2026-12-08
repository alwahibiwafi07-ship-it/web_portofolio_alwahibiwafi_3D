import { Color, Euler, Object3D, ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three'
import { INSIDE_PIECE } from '../../camera/path'

//acak dengan seed (hasil sama tiap kali dimuat)
export function rng(seed: number) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6d2b79f5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export function seedOf(s: string) {
    let h = 2166136261
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
    return h >>> 0
}

//titik-titik jalur kamera di dalam layar, buat menjauhkan benda dari jalur
let samples: Vector3[] | null = null
export function pathSamples() {
    if (samples) return samples
    samples = []
    const e = new Euler()
    const { p0, p1 } = INSIDE_PIECE
    for (let i = 0; i <= 600; i++) {
        const v = new Vector3()
        INSIDE_PIECE.evaluate(p0 + ((p1 - p0) * i) / 600, v, e)
        samples.push(v)
    }
    return samples
}

export function distToPath(x: number, z: number) {
    let best = Infinity
    for (const s of pathSamples()) {
        const d = (s.x - x) ** 2 + (s.z - z) ** 2
        if (d < best) best = d
    }
    return Math.sqrt(best)
}

//tanah: grid halus yang memudar ke tepi, ikut kabut
export function groundMaterial(base: string, line: string, radius: number) {
    return new ShaderMaterial({
        uniforms: UniformsUtils.merge([
            UniformsLib.fog,
            { uBase: { value: new Color(base) }, uLine: { value: new Color(line) }, uRadius: { value: radius } },
        ]),
        vertexShader: /* glsl */ `
            #include <fog_pars_vertex>
            varying vec2 vLocal;
            varying vec2 vWorld;
            void main() {
                vLocal = position.xy;
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vWorld = wp.xz;
                vec4 mvPosition = viewMatrix * wp;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }
        `,
        fragmentShader: /* glsl */ `
            uniform vec3 uBase;
            uniform vec3 uLine;
            uniform float uRadius;
            varying vec2 vLocal;
            varying vec2 vWorld;
            #include <fog_pars_fragment>
            float grid(vec2 p, float size) {
                vec2 q = p / size;
                vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
                return 1.0 - min(min(g.x, g.y), 1.0);
            }
            void main() {
                float d = length(vLocal);
                float edge = 1.0 - smoothstep(uRadius * 0.55, uRadius, d);
                float l = max(grid(vWorld, 4.0) * 0.3, grid(vWorld, 20.0) * 0.85);
                gl_FragColor = vec4(mix(uBase, uLine, l * 0.75), edge);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                #include <fog_fragment>
            }
        `,
        fog: true,
        transparent: true,
        depthWrite: false,
    })
}

//buang geometri & material saat dilepas
export function disposeTree(root: Object3D) {
    root.traverse((o) => {
        const m = o as Object3D & { geometry?: { dispose(): void }; material?: { dispose(): void; map?: { dispose(): void } | null } | { dispose(): void }[] }
        m.geometry?.dispose()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        for (const mat of mats) {
            const withMap = mat as { map?: { dispose(): void } | null; emissiveMap?: { dispose(): void } | null }
            withMap.map?.dispose()
            withMap.emissiveMap?.dispose()
            mat.dispose()
        }
    })
}
