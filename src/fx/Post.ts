import {
    BlendFunction,
    BloomEffect,
    DepthOfFieldEffect,
    Effect,
    EffectAttribute,
    EffectComposer,
    EffectPass,
    RenderPass,
    SMAAEffect,
} from 'postprocessing'
import { N8AOPostPass } from 'n8ao'
import {
    Color,
    HalfFloatType,
    LinearFilter,
    Mesh,
    OrthographicCamera,
    PlaneGeometry,
    Scene,
    ShaderMaterial,
    Uniform,
    Vector2,
    Vector3,
    WebGLRenderTarget,
    type PerspectiveCamera,
    type Texture,
    type WebGLRenderer,
} from 'three'
import { quality, reducedMotion } from '../engine/quality'
import { createLook, type Look } from '../engine/StageSet'

const VS = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`

//berkas cahaya: langit terang diburamkan memanjang dari arah matahari, terhalang benda di depannya
class Rays {
    readonly out: WebGLRenderTarget
    private tmp: WebGLRenderTarget
    private quad = new Mesh(new PlaneGeometry(2, 2))
    private scene = new Scene()
    private cam = new OrthographicCamera()
    private mask = new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { tIn: { value: null }, tDepth: { value: null }, uSun: { value: new Vector2() }, uAspect: { value: 1 } },
        vertexShader: VS,
        fragmentShader: /* glsl */ `
uniform sampler2D tIn; uniform sampler2D tDepth; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
void main() {
    float d = texture2D(tDepth, vUv).r;
    vec3 c = min(texture2D(tIn, vUv).rgb, vec3(6.));
    float l = dot(c, vec3(.3, .55, .15));
    vec2 q = (vUv - uSun) * vec2(uAspect, 1.);
    float dekat = exp(-dot(q, q) * 5.);
    gl_FragColor = vec4(c * smoothstep(.55, 1.8, l) * step(.99999, d) * dekat, 1.);
}`,
    })
    private blur = new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { tIn: { value: null }, uSun: { value: new Vector2() }, uLen: { value: 0.3 } },
        vertexShader: VS,
        fragmentShader: /* glsl */ `
uniform sampler2D tIn; uniform vec2 uSun; uniform float uLen; varying vec2 vUv;
void main() {
    vec2 dir = (uSun - vUv) * uLen / 12.;
    vec2 uv = vUv; vec3 s = vec3(0.); float w = 1., tw = 0.;
    for (int i = 0; i < 12; i++) { s += texture2D(tIn, uv).rgb * w; tw += w; w *= .93; uv += dir; }
    gl_FragColor = vec4(s / tw, 1.);
}`,
    })

    constructor() {
        const o = { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false }
        this.out = new WebGLRenderTarget(4, 4, o)
        this.tmp = new WebGLRenderTarget(4, 4, o)
        this.quad.frustumCulled = false
        this.scene.add(this.quad)
    }

    setSize(w: number, h: number) {
        this.out.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2))
        this.tmp.setSize(Math.max(4, w >> 2), Math.max(4, h >> 2))
    }

    render(gl: WebGLRenderer, input: Texture, depth: Texture, sun: Vector2, aspect: number) {
        const old = gl.getRenderTarget()
        const pass = (m: ShaderMaterial, to: WebGLRenderTarget) => {
            this.quad.material = m
            gl.setRenderTarget(to)
            gl.render(this.scene, this.cam)
        }
        this.mask.uniforms.tIn.value = input
        this.mask.uniforms.tDepth.value = depth
        this.mask.uniforms.uSun.value.copy(sun)
        this.mask.uniforms.uAspect.value = aspect
        pass(this.mask, this.tmp)
        this.blur.uniforms.uSun.value.copy(sun)
        this.blur.uniforms.tIn.value = this.tmp.texture
        this.blur.uniforms.uLen.value = 0.22
        pass(this.blur, this.out)
        this.blur.uniforms.tIn.value = this.out.texture
        this.blur.uniforms.uLen.value = 0.8
        pass(this.blur, this.tmp)
        this.blur.uniforms.tIn.value = this.tmp.texture
        this.blur.uniforms.uLen.value = 0.12
        pass(this.blur, this.out)
        gl.setRenderTarget(old)
    }
}

//tahap akhir seperti di laboratorium film: berkas cahaya, pencahayaan, tone mapping, warna, vinyet, butiran, tutupan
class FilmEffect extends Effect {
    readonly rays = quality.rays ? new Rays() : null
    readonly sun = new Vector2(0.5, 0.5)
    rayAmount = 0
    aspect = 1
    private depth: Texture | null = null

    constructor() {
        super(
            'Film',
            /* glsl */ `
uniform sampler2D tRays;
uniform float uRays;
uniform float uExposure;
uniform float uContrast;
uniform float uSaturation;
uniform vec3 uShadows;
uniform vec3 uHighlights;
uniform float uVignette;
uniform float uGrain;
uniform float uFade;
uniform vec3 uFadeColor;
uniform float uSeed;
uniform vec3 uGelap;

//kurva aces (hill): kontras & gulungan cahaya khas film
vec3 aces(vec3 c) {
    const mat3 A = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777);
    const mat3 B = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602);
    c = A * c;
    c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
    return clamp(B * c, 0., 1.);
}
float acak(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec3 c = inputColor.rgb;
    if (uRays > .001) c += texture2D(tRays, uv).rgb * uRays;
    c *= uExposure;
    //campuran dua kurva: per warna (kaya) + per terang (menjaga jingga tetap jingga, tidak menguning)
    float l0 = max(dot(c, vec3(.2126, .7152, .0722)), 1e-4);
    vec3 jaga = c * (aces(vec3(l0)).g / l0);
    jaga = mix(jaga, vec3(dot(jaga, vec3(.2126, .7152, .0722))), smoothstep(.75, 1.6, max(jaga.r, max(jaga.g, jaga.b))) * .75);
    c = mix(aces(c), min(jaga, vec3(1.)), .55);
    //warna diatur di ruang gamma supaya terasa seperti di editor foto
    vec3 g = pow(c, vec3(1. / 2.2));
    float l = dot(g, vec3(.2126, .7152, .0722));
    g = mix(vec3(l), g, uSaturation);
    g = (g - .5) * uContrast + .5;
    g += uShadows * (1. - l) * (1. - l);
    g *= mix(vec3(1.), uHighlights, smoothstep(.2, 1., l));
    //gelap lembut di belakang tulisan. dikalikan (bukan ditimpa), jadi warna langit tidak menjadi keruh
    float gl = uGelap.x * pow(smoothstep(.74, .0, uv.x), .8) + uGelap.y * pow(smoothstep(.26, 1., uv.x), .8) + uGelap.z * pow(smoothstep(.76, .06, uv.y), .9);
    gl = min(gl, 1.);
    g = mix(g, vec3(l) * vec3(.86, .97, 1.2), gl * .4);
    g = g * (1. - gl * .88) + vec3(.008, .018, .04) * gl;
    vec2 q = uv - .5;
    float v = smoothstep(.85, .2, length(q * vec2(1.05, 1.2)));
    g *= mix(1., v, uVignette);
    g = mix(g, uFadeColor, uFade);
    float n = acak(uv * vec2(1913.7, 1187.3) + uSeed) + acak(uv * vec2(1427.1, 1733.9) - uSeed) - 1.;
    g += n * uGrain * (.35 + .65 * (1. - l));
    outputColor = vec4(pow(max(g, 0.), vec3(2.2)), 1.);
}`,
            {
                blendFunction: BlendFunction.SRC,
                attributes: EffectAttribute.DEPTH,
                uniforms: new Map<string, Uniform>([
                    ['tRays', new Uniform(null)],
                    ['uRays', new Uniform(0)],
                    ['uExposure', new Uniform(1)],
                    ['uContrast', new Uniform(1)],
                    ['uSaturation', new Uniform(1)],
                    ['uShadows', new Uniform(new Color(0, 0, 0))],
                    ['uHighlights', new Uniform(new Color(1, 1, 1))],
                    ['uVignette', new Uniform(0.3)],
                    ['uGrain', new Uniform(0.03)],
                    ['uFade', new Uniform(0)],
                    ['uFadeColor', new Uniform(new Color(0, 0, 0))],
                    ['uSeed', new Uniform(0)],
                    ['uGelap', new Uniform(new Vector3())],
                ]),
            },
        )
        if (this.rays) this.uniforms.get('tRays')!.value = this.rays.out.texture
    }

    override setDepthTexture(t: Texture) {
        this.depth = t
    }

    override setSize(w: number, h: number) {
        this.rays?.setSize(w, h)
        this.aspect = w / Math.max(1, h)
    }

    override update(gl: WebGLRenderer, input: WebGLRenderTarget) {
        this.uniforms.get('uRays')!.value = this.rays && this.depth ? this.rayAmount : 0
        if (this.rays && this.depth && this.rayAmount > 0.001) this.rays.render(gl, input.texture, this.depth, this.sun, this.aspect)
    }

    apply(l: Look, seed: number, gelap: number[]) {
        const u = (k: string) => this.uniforms.get(k)!
        u('uExposure').value = l.exposure
        u('uContrast').value = l.contrast
        u('uSaturation').value = l.saturation
        u('uShadows').value.copy(l.shadows)
        u('uHighlights').value.copy(l.highlights)
        u('uVignette').value = l.vignette
        u('uGrain').value = l.grain
        u('uFade').value = l.fade
        u('uFadeColor').value.copy(l.fadeColor)
        u('uSeed').value = seed
        u('uGelap').value.fromArray(gelap)
    }
}

const v = new Vector3()

//satu titik yang terlalu terang tidak boleh melebar menjadi kilatan di efek buram & pendar
function jinakkan(...m: ShaderMaterial[]) {
    for (const x of m) {
        const f = x.fragmentShader.replace(/texture2D\(inputBuffer,\s*(vUv|uv)\)/g, 'clamp(texture2D(inputBuffer,$1),0.,64.)')
        if (f === x.fragmentShader) console.warn('jinakkan: naskah efek berubah')
        x.fragmentShader = f
        x.needsUpdate = true
    }
}

export class Post {
    readonly composer: EffectComposer
    gelap = [0, 0, 0]
    private renderPass: RenderPass
    private ao: N8AOPostPass | null = null
    private bloom: BloomEffect
    private dof: DepthOfFieldEffect | null = null
    private akhir: EffectPass
    private akhirBuram: EffectPass | null = null
    private film = new FilmEffect()
    private frame = 0
    private diam = reducedMotion()

    constructor(
        private gl: WebGLRenderer,
        private camera: PerspectiveCamera,
        scene: Scene,
    ) {
        this.composer = new EffectComposer(gl, { frameBufferType: HalfFloatType, multisampling: quality.msaa, stencilBuffer: false })
        this.renderPass = new RenderPass(scene, camera)
        this.composer.addPass(this.renderPass)
        if (quality.ao) {
            this.ao = new N8AOPostPass(scene, camera, 4, 4)
            Object.assign(this.ao.configuration, { gammaCorrection: false, halfRes: true, aoSamples: 12, denoiseSamples: 4, denoiseRadius: 8, distanceFalloff: 0.6 })
            this.composer.addPass(this.ao)
        }
        this.bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, mipmapBlur: true, intensity: 0.6, luminanceThreshold: 1, luminanceSmoothing: 0.4, radius: 0.78, levels: quality.small ? 5 : 7 })
        jinakkan(this.bloom.luminanceMaterial)
        //satu lintasan untuk semua efek akhir. ada dua susunan: dengan dan tanpa latar buram
        const last = quality.msaa ? [this.bloom, this.film] : [new SMAAEffect(), this.bloom, this.film]
        this.akhir = new EffectPass(camera, ...last)
        this.composer.addPass(this.akhir)
        if (quality.dof) {
            this.dof = new DepthOfFieldEffect(camera, { bokehScale: 3, resolutionScale: quality.tier === 'tinggi' ? 0.5 : 0.35 })
            const { maskPass, bokehNearBasePass } = this.dof as unknown as Record<'maskPass' | 'bokehNearBasePass', { fullscreenMaterial: ShaderMaterial }>
            jinakkan(maskPass.fullscreenMaterial, bokehNearBasePass.fullscreenMaterial)
            this.akhirBuram = new EffectPass(camera, this.dof, ...last)
            this.akhirBuram.renderToScreen = true
            this.composer.addPass(this.akhirBuram)
            this.akhir.renderToScreen = true
        }
        //hanya gambar utama yang perlu msaa, hasil efek tidak
        this.composer.outputBuffer.samples = 0
    }

    setSize(w: number, h: number) {
        this.composer.setSize(w, h, false)
    }

    render(scene: Scene, look: Look, sunDir: Vector3, focus: number, bokeh: number, dt: number) {
        this.renderPass.mainScene = scene
        if (this.ao) {
            this.ao.scene = scene
            this.ao.enabled = look.ao > 0.01
            this.ao.configuration.intensity = look.ao
            this.ao.configuration.aoRadius = look.aoRadius
        }
        if (this.dof && this.akhirBuram) {
            this.akhirBuram.enabled = bokeh > 0.05
            this.akhir.enabled = !this.akhirBuram.enabled
            this.dof.bokehScale = bokeh
            this.dof.cocMaterial.focusDistance = focus
            this.dof.cocMaterial.focusRange = focus * 0.55
        }
        this.bloom.intensity = look.bloom
        this.bloom.luminanceMaterial.threshold = look.bloomFrom
        //posisi matahari di layar, berkas cahaya hanya kalau matahari di depan kamera
        v.copy(sunDir).multiplyScalar(1000).add(this.camera.position).project(this.camera)
        const depan = sunDir.dot(this.camera.getWorldDirection(new Vector3()))
        this.film.sun.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5)
        this.film.rayAmount = look.rays * Math.max(0, Math.min(1, (depan - 0.35) * 2.5))
        if (!this.diam) this.frame++
        this.film.apply(look, (this.frame % 97) * 0.731, this.gelap)
        this.composer.render(dt)
    }

    //semua lintasan dijalankan sekali: berkas cahaya, dengan dan tanpa latar buram (untuk susun(), supaya shader-nya siap)
    coba() {
        const s = new Scene(), l = createLook({ rays: 1 }), arah = this.camera.getWorldDirection(new Vector3())
        for (const bokeh of [0, 1]) this.render(s, l, arah, 10, bokeh, 0)
    }

    dispose() {
        this.composer.dispose()
    }

    get renderer() {
        return this.gl
    }
}
