import {
    BufferGeometry,
    Color,
    EdgesGeometry,
    LineSegments,
    Material,
    Mesh,
    MeshDepthMaterial,
    RGBADepthPacking,
    ShaderMaterial,
    UniformsLib,
    UniformsUtils,
    type WebGLProgramParametersWithUniforms,
} from 'three'

//efek perakitan: bidang potong naik dari bawah ke atas (ruang dunia), pita tepi menyala,
//campuran blueprint/wireframe -> padat, dan dissolve opsional. bayangan ikut terpotong lewat customDepthMaterial.
//semua dikendalikan lewat uniform bersama (satu RevealHandle bisa dipakai banyak material/mesh)
//
//cara pakai:
//  const h = createReveal({ yMin: 0, yMax: 30 })
//  applyBuildReveal(material, h)          // tambal MeshStandard/Physical (jangan tambal material yang sama dua kali)
//  applyRevealShadow(mesh, h)             // bayangan ikut terpotong
//  mesh.add(createBlueprintLines(mesh.geometry, h)) // garis blueprint dengan reveal yang sama
//  h.set({ reveal: 0.4, wire: 1, glow: 1 }) // dari timeline, tanpa render ulang React

export type RevealUniforms = {
    uReveal: { value: number } //0 = belum ada, 1 = selesai (bidang potong naik)
    uWire: { value: number } //1 = blueprint/wire, 0 = padat
    uGlow: { value: number } //kuat pita tepi & kilatan
    uDissolve: { value: number } //0..1 melebur (opsional)
    uYMin: { value: number } //rentang tinggi dunia yang dipotong
    uYMax: { value: number }
    uEdgeWidth: { value: number } //lebar pita tepi (m)
    uEdgeColor: { value: Color }
    uWireColor: { value: Color }
    uGrid: { value: number } //jarak garis grid blueprint (m)
    uGridWidth: { value: number } //tebal garis (piksel)
}

export type RevealOptions = {
    yMin?: number
    yMax?: number
    edgeWidth?: number
    edgeColor?: string
    wireColor?: string
    grid?: number
    gridWidth?: number
    reveal?: number
    wire?: number
    glow?: number
    dissolve?: number
}

export type RevealHandle = {
    uniforms: RevealUniforms
    set(v: { reveal?: number; wire?: number; glow?: number; dissolve?: number }): void
    setRange(yMin: number, yMax: number): void
    setColors(edge: string, wire?: string): void
    //material kedalaman untuk bayangan (dibuat sekali, dipakai semua mesh)
    readonly depthMaterial: MeshDepthMaterial
    dispose(): void
}

export function createReveal(o: RevealOptions = {}): RevealHandle {
    const uniforms: RevealUniforms = {
        uReveal: { value: o.reveal ?? 1 },
        uWire: { value: o.wire ?? 0 },
        uGlow: { value: o.glow ?? 1 },
        uDissolve: { value: o.dissolve ?? 0 },
        uYMin: { value: o.yMin ?? 0 },
        uYMax: { value: o.yMax ?? 30 },
        uEdgeWidth: { value: o.edgeWidth ?? 0.8 },
        uEdgeColor: { value: new Color(o.edgeColor ?? '#ffb86b') },
        uWireColor: { value: new Color(o.wireColor ?? '#6fd3ff') },
        uGrid: { value: o.grid ?? 1.5 },
        uGridWidth: { value: o.gridWidth ?? 1.2 },
    }
    let depth: MeshDepthMaterial | null = null
    const h: RevealHandle = {
        uniforms,
        set(v) {
            if (v.reveal !== undefined) uniforms.uReveal.value = v.reveal
            if (v.wire !== undefined) uniforms.uWire.value = v.wire
            if (v.glow !== undefined) uniforms.uGlow.value = v.glow
            if (v.dissolve !== undefined) uniforms.uDissolve.value = v.dissolve
        },
        setRange(yMin, yMax) {
            uniforms.uYMin.value = yMin
            uniforms.uYMax.value = yMax
        },
        setColors(edge, wire) {
            uniforms.uEdgeColor.value.set(edge)
            if (wire) uniforms.uWireColor.value.set(wire)
        },
        get depthMaterial() {
            if (!depth) depth = createDepthMaterial(h)
            return depth
        },
        dispose() {
            depth?.dispose()
            depth = null
        },
    }
    return h
}

//---- GLSL ----

const UNIFORM_DECL = /* glsl */ `
    uniform float uReveal;
    uniform float uWire;
    uniform float uGlow;
    uniform float uDissolve;
    uniform float uYMin;
    uniform float uYMax;
    uniform float uEdgeWidth;
    uniform vec3 uEdgeColor;
    uniform vec3 uWireColor;
    uniform float uGrid;
    uniform float uGridWidth;
`

const VERT_PARS = /* glsl */ `
    varying vec3 vRevealPos;
`

//posisi dunia vertex (memperhitungkan instancing)
const VERT_BODY = /* glsl */ `
    {
        vec4 rvP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
            rvP = instanceMatrix * rvP;
        #endif
        vRevealPos = (modelMatrix * rvP).xyz;
    }
`

const FRAG_PARS = /* glsl */ `
    ${UNIFORM_DECL}
    varying vec3 vRevealPos;

    float rvHash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
    }
    float rvNoise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = rvHash(i);
        float n100 = rvHash(i + vec3(1.0, 0.0, 0.0));
        float n010 = rvHash(i + vec3(0.0, 1.0, 0.0));
        float n110 = rvHash(i + vec3(1.0, 1.0, 0.0));
        float n001 = rvHash(i + vec3(0.0, 0.0, 1.0));
        float n101 = rvHash(i + vec3(1.0, 0.0, 1.0));
        float n011 = rvHash(i + vec3(0.0, 1.0, 1.0));
        float n111 = rvHash(i + vec3(1.0, 1.0, 1.0));
        return mix(mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y), mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y), f.z);
    }
    // garis grid blueprint pada permukaan: dua sumbu yang tegak lurus normal dominan
    float rvGrid(vec3 p) {
        vec3 n = abs(normalize(cross(dFdx(p), dFdy(p)) + vec3(1e-6)));
        vec3 q = p / uGrid;
        vec3 w = max(fwidth(q) * uGridWidth, vec3(1e-4));
        vec3 g = abs(fract(q - 0.5) - 0.5) / w;
        if (n.x > n.y && n.x > n.z) g.x = 1e3;
        else if (n.y > n.z) g.y = 1e3;
        else g.z = 1e3;
        return 1.0 - clamp(min(g.x, min(g.y, g.z)), 0.0, 1.0);
    }
`

//pembuangan fragmen: bidang potong, sel wireframe, dissolve. sama persis di pass warna dan pass bayangan
const FRAG_DISCARD = /* glsl */ `
    float rvCut = mix(uYMin - uEdgeWidth, uYMax + uEdgeWidth, uReveal);
    float rvD = vRevealPos.y - rvCut;
    if (rvD > 0.0) discard;
    float rvG = 0.0;
    if (uWire > 0.001) {
        rvG = rvGrid(vRevealPos);
        float rvCell = rvHash(floor(vRevealPos / (uGrid * 0.5)));
        if (rvG < 0.5 && rvCell < uWire) discard;
    }
    float rvN = 1.0;
    if (uDissolve > 0.001) {
        rvN = rvNoise(vRevealPos * 0.6);
        if (rvN < uDissolve) discard;
    }
`

//pita tepi menyala (ditambahkan ke emissive)
const FRAG_EMIT = /* glsl */ `
    {
        float rvBand = 1.0 - smoothstep(0.0, uEdgeWidth, -rvD);
        float rvDis = uDissolve > 0.001 ? 1.0 - smoothstep(0.0, 0.07, rvN - uDissolve) : 0.0;
        totalEmissiveRadiance += uEdgeColor * (rvBand + rvDis) * uGlow * 2.2;
    }
`

//warna blueprint + kilatan tepi saat wire -> padat
const FRAG_FINAL = /* glsl */ `
    if (uWire > 0.001) {
        vec3 rvBp = uWireColor * (0.16 + (1.1 + 0.8 * uGlow) * rvG);
        outgoingLight = mix(outgoingLight, rvBp, uWire);
        outgoingLight += uEdgeColor * rvG * (uWire * (1.0 - uWire) * 4.0) * uGlow * 1.6;
    }
`

//---- penambalan material ----

export function applyBuildReveal<T extends Material>(mat: T, handle: RevealHandle): T {
    const prev = mat.onBeforeCompile
    mat.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer) => {
        prev.call(mat, shader, renderer)
        Object.assign(shader.uniforms, handle.uniforms)
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
            .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_BODY}`)
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAG_DISCARD}`)
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_EMIT}`)
            .replace('#include <opaque_fragment>', `${FRAG_FINAL}\n#include <opaque_fragment>`)
    }
    //kunci cache harus beda dari material tanpa tambalan, dan sama untuk semua material bertambalan
    mat.customProgramCacheKey = () => 'buildReveal-v1'
    mat.needsUpdate = true
    return mat
}

function createDepthMaterial(handle: RevealHandle): MeshDepthMaterial {
    const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })
    m.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
        Object.assign(shader.uniforms, handle.uniforms)
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
            .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_BODY}`)
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FRAG_DISCARD}`)
    }
    m.customProgramCacheKey = () => 'buildRevealDepth-v1'
    return m
}

//bayangan ikut terpotong: pakai material kedalaman yang sama dengan reveal
export function applyRevealShadow<T extends Mesh>(mesh: T, handle: RevealHandle): T {
    mesh.customDepthMaterial = handle.depthMaterial
    return mesh
}

//---- garis blueprint ----

const LINE_VERT = /* glsl */ `
    varying vec3 vRevealPos;
    #include <fog_pars_vertex>
    void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vRevealPos = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }
`

const LINE_FRAG = /* glsl */ `
    uniform float uReveal;
    uniform float uWire;
    uniform float uGlow;
    uniform float uYMin;
    uniform float uYMax;
    uniform float uEdgeWidth;
    uniform vec3 uEdgeColor;
    uniform vec3 uLineColor;
    uniform float uLineOpacity;
    uniform float uLineKeep;
    varying vec3 vRevealPos;
    #include <fog_pars_fragment>
    void main() {
        float cut = mix(uYMin - uEdgeWidth, uYMax + uEdgeWidth, uReveal);
        float d = vRevealPos.y - cut;
        if (d > 0.0) discard;
        float band = 1.0 - smoothstep(0.0, uEdgeWidth, -d);
        // terlihat penuh saat blueprint, memudar saat padat, menyala sesaat di tengah peralihan
        float vis = clamp(uWire + uLineKeep, 0.0, 1.0);
        float flash = uWire * (1.0 - uWire) * 4.0;
        vec3 col = uLineColor * (0.8 + 0.8 * uGlow) * vis + uEdgeColor * (band * 1.5 + flash * 1.2) * uGlow;
        float a = clamp(vis * uLineOpacity + band * 0.9 + flash * 0.6, 0.0, 1.0);
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
    }
`

export type BlueprintOptions = {
    angle?: number //derajat; sudut minimal antar muka agar jadi garis
    color?: string
    opacity?: number
    keep?: number //garis tipis yang tetap tampak saat padat (0 = hilang)
}

//LineSegments garis tepi (EdgesGeometry) dengan reveal yang sama. tambahkan sebagai anak mesh sumber
export function createBlueprintLines(source: BufferGeometry, handle: RevealHandle, o: BlueprintOptions = {}): LineSegments {
    const geo = new EdgesGeometry(source, o.angle ?? 30)
    const uniforms = {
        ...UniformsUtils.clone(UniformsLib.fog),
        uReveal: handle.uniforms.uReveal,
        uWire: handle.uniforms.uWire,
        uGlow: handle.uniforms.uGlow,
        uYMin: handle.uniforms.uYMin,
        uYMax: handle.uniforms.uYMax,
        uEdgeWidth: handle.uniforms.uEdgeWidth,
        uEdgeColor: handle.uniforms.uEdgeColor,
        uLineColor: { value: new Color(o.color ?? '#7fe3ff') },
        uLineOpacity: { value: o.opacity ?? 0.9 },
        uLineKeep: { value: o.keep ?? 0 },
    }
    const mat = new ShaderMaterial({
        uniforms,
        vertexShader: LINE_VERT,
        fragmentShader: LINE_FRAG,
        transparent: true,
        depthWrite: false,
        fog: true,
        toneMapped: false,
    })
    const lines = new LineSegments(geo, mat)
    lines.renderOrder = 5
    lines.frustumCulled = false
    return lines
}

export function disposeBlueprintLines(l: LineSegments) {
    l.geometry.dispose()
    ;(l.material as ShaderMaterial).dispose()
}
