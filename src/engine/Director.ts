import { Color, NoToneMapping, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type WebGLRenderTarget, type Material, type Mesh, type Texture } from 'three'
import { applyMood, U } from '../fx/uniforms'
import { Post } from '../fx/Post'
import type { Loader } from './assets'
import { lens } from './lens'
import { quality, reducedMotion } from './quality'
import type { Frame, StageSet } from './StageSet'
import { createPose } from './Track'

//potongan film: progres halaman a..b memakai set ini, waktu jalur kamera t0..t1
export type Cut = { set: StageSet; a: number; b: number; t0: number; t1: number }

const right = new Vector3(), up = new Vector3(), fwd = new Vector3(), UP = new Vector3(0, 1, 0)
const qr = new Quaternion()

//sutradara: memilih set yang tampil, menggerakkan kamera, lalu menggambar
export class Director {
    readonly gl: WebGLRenderer
    readonly camera = new PerspectiveCamera(38, 1, 0.1, 6000)
    readonly pose = createPose()
    private peek = new PerspectiveCamera()
    private peekPose = createPose()
    private post: Post
    private cuts: Cut[] = []
    private raf = 0
    private last = 0
    private time = 0
    private shown = 0 //progres yang sedang diperlihatkan (diperhalus)
    private mouse = { tx: 0, ty: 0, x: 0, y: 0 }
    private still = reducedMotion()
    private slow = 0 //penghitung bingkai lambat
    private count = 0
    private scale = 1 //penurun resolusi otomatis
    private size = { w: 1, h: 1 }
    private off: (() => void)[] = []
    current: Cut | null = null
    //dipakai alat pemeriksa: kamera bebas & waktu beku
    override: { p: number[]; l: number[]; fov?: number; b?: number; f?: number } | null = null
    frozen: number | null = null
    //sebelum & sesudah tiap bingkai (lenis, label, dll.)
    before: ((time: number) => void) | null = null
    after: ((d: Director) => void) | null = null

    constructor(
        private canvas: HTMLCanvasElement,
        private progress: () => number,
    ) {
        this.gl = new WebGLRenderer({ canvas, antialias: false, stencil: false, depth: false, powerPreference: 'high-performance' })
        this.gl.outputColorSpace = SRGBColorSpace
        this.gl.toneMapping = NoToneMapping
        this.gl.shadowMap.enabled = true
        this.gl.shadowMap.type = PCFShadowMap
        this.gl.info.autoReset = false
        this.camera.layers.enable(1)
        this.peek.layers.enable(1)
        this.post = new Post(this.gl, this.camera, new Scene())
        this.resize()

        const move = (e: PointerEvent) => {
            if (e.pointerType === 'touch' || this.still) return
            this.mouse.tx = (e.clientX / window.innerWidth) * 2 - 1
            this.mouse.ty = 1 - (e.clientY / window.innerHeight) * 2
        }
        const leave = () => {
            this.mouse.tx = this.mouse.ty = 0
        }
        const size = () => this.resize()
        window.addEventListener('pointermove', move, { passive: true })
        document.documentElement.addEventListener('pointerleave', leave)
        window.addEventListener('resize', size)
        this.off.push(
            () => window.removeEventListener('pointermove', move),
            () => document.documentElement.removeEventListener('pointerleave', leave),
            () => window.removeEventListener('resize', size),
        )
    }

    setCuts(c: Cut[]) {
        this.cuts = c
        this.shown = this.progress()
    }

    //muat satu set lalu siapkan shader & teksturnya di kartu grafis, sedikit demi sedikit supaya layar tidak tersendat
    async prepare(set: StageSet, l: Loader) {
        await set.load(l, this.gl)
        const { x, y } = U.uRes.value
        set.setSize(x, y)
        await this.gl.compileAsync(set.scene, this.camera)
        const seen = new Set<Texture>()
        set.scene.traverse((o) => {
            const m = (o as Mesh).material as (Material & Record<string, unknown>) | undefined
            if (!m || Array.isArray(m)) return
            for (const v of Object.values(m)) if ((v as Texture)?.isTexture) seen.add(v as Texture)
            const u = (m as { uniforms?: Record<string, { value: unknown }> }).uniforms
            if (u) for (const v of Object.values(u)) if ((v?.value as Texture)?.isTexture && (v.value as Texture).image) seen.add(v.value as Texture)
        })
        for (const t of seen) {
            if (t.isRenderTargetTexture) continue
            this.gl.initTexture(t)
            await new Promise((r) => setTimeout(r))
        }
        set.warm = true
    }

    async prepareAll(l: Loader) {
        for (const set of new Set(this.cuts.map((c) => c.set))) await this.prepare(set, l)
    }

    resize() {
        const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight
        this.size = { w, h }
        this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.dpr) * this.scale)
        this.gl.setSize(w, h, false)
        this.post.setSize(w, h)
        const pr = this.gl.getPixelRatio()
        U.uRes.value.set(Math.floor(w * pr), Math.floor(h * pr))
        for (const c of this.cuts) c.set.setSize(U.uRes.value.x, U.uRes.value.y)
        this.camera.aspect = w / h
    }

    start() {
        const loop = (ms: number) => {
            this.raf = requestAnimationFrame(loop)
            this.before?.(ms)
            const dt = Math.min(0.1, (ms - this.last) / 1000 || 0.016)
            this.last = ms
            this.frame(dt)
            this.adapt(dt)
        }
        this.raf = requestAnimationFrame(loop)
    }

    //laptop yang tidak kuat: turunkan resolusi pelan-pelan sampai lancar
    private adapt(dt: number) {
        if (this.frozen !== null || document.hidden) return
        this.count++
        if (dt > 0.024) this.slow++
        if (this.count < 90) return
        if (this.slow > 55 && this.scale > 0.55) {
            this.scale *= 0.85
            this.resize()
        }
        this.count = this.slow = 0
    }

    jump() {
        this.shown = this.progress()
        this.mouse.x = this.mouse.y = 0
    }

    frame(dt: number) {
        const goal = this.progress()
        this.shown += (goal - this.shown) * (this.still ? 1 : 1 - Math.exp(-dt * 9))
        if (Math.abs(goal - this.shown) < 1e-5) this.shown = goal
        const p = this.shown
        const cut = this.cuts.find((c) => p <= c.b) ?? this.cuts[this.cuts.length - 1]
        if (!cut || !cut.set.ready) return
        this.current = cut
        this.time = this.frozen ?? this.time + dt
        const t = cut.t0 + (cut.t1 - cut.t0) * Math.min(1, Math.max(0, (p - cut.a) / (cut.b - cut.a)))
        this.draw(cut.set, t, dt)
        this.after?.(this)
    }

    //kamera untuk set & waktu tertentu
    aim(set: StageSet, t: number, dt: number) {
        const cam = this.camera, o = this.pose
        set.trackAt(t).sample(t, o)
        if (this.override) {
            o.pos.fromArray(this.override.p)
            o.look.fromArray(this.override.l)
            o.fov = this.override.fov ?? 38
            o.bokeh = this.override.b ?? 0
            o.focus = this.override.f ?? 10
            o.roll = 0
        }
        const a = this.size.w / this.size.h
        set.reframe?.(o, a, t)
        cam.fov = lens(o.fov, a)
        cam.near = set.near
        cam.far = set.far
        cam.up.copy(UP)
        cam.position.copy(o.pos)
        cam.lookAt(o.look)

        const m = this.mouse
        const k = 1 - Math.exp(-dt * 3)
        m.x += (m.tx - m.x) * k
        m.y += (m.ty - m.y) * k
        const diam = this.override ? 1 : set.calm(t)
        const amp = set.parallax * diam
        right.set(1, 0, 0).applyQuaternion(cam.quaternion)
        up.set(0, 1, 0).applyQuaternion(cam.quaternion)
        cam.position.addScaledVector(right, m.x * amp).addScaledVector(up, m.y * amp * 0.6)
        cam.lookAt(o.look)
        //napas kamera genggam: sangat halus
        if (!this.still && !this.override) {
            const s = this.time, g = set.handheld * diam
            qr.setFromAxisAngle(UP, (Math.sin(s * 0.43) + 0.6 * Math.sin(s * 0.97 + 1.3)) * 0.0011 * g)
            cam.quaternion.multiply(qr)
            qr.setFromAxisAngle(right.set(1, 0, 0), (Math.sin(s * 0.57 + 2) + 0.5 * Math.sin(s * 1.21)) * 0.0009 * g)
            cam.quaternion.multiply(qr)
        }
        if (o.roll) cam.quaternion.multiply(qr.setFromAxisAngle(fwd.set(0, 0, 1), o.roll))
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
    }

    //gambar satu set ke tekstur dari kamera diam (dipakai layar monitor di kamar)
    snapshot(set: StageSet, t: number, to: WebGLRenderTarget, fov: number, aspect: number) {
        const cam = this.peek, o = this.peekPose
        set.trackAt(t).sample(t, o)
        set.reframe?.(o, this.size.w / this.size.h, t)
        Object.assign(cam, { fov, aspect, near: set.near, far: set.far })
        cam.up.copy(UP)
        cam.position.copy(o.pos)
        cam.lookAt(o.look)
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        set.update({ t, dt: 0, time: this.time, camera: cam, still: this.still, director: this })
        applyMood(set.mood)
        set.mirror?.render(this.gl, set.scene, cam)
        const old = this.gl.getRenderTarget()
        this.gl.setRenderTarget(to)
        this.gl.clear()
        this.gl.render(set.scene, cam)
        this.gl.setRenderTarget(old)
    }

    private draw(set: StageSet, t: number, dt: number) {
        this.gl.info.reset()
        U.uTime.value = this.time
        this.aim(set, t, dt)
        const f: Frame = { t, dt, time: this.time, camera: this.camera, still: this.still, director: this }
        set.update(f)
        applyMood(set.mood)
        set.mirror?.render(this.gl, set.scene, this.camera)
        this.post.render(set.scene, set.look, set.mood.sunDir, this.pose.focus, this.pose.bokeh, dt)
    }

    dispose() {
        cancelAnimationFrame(this.raf)
        for (const f of this.off) f()
        this.post.dispose()
        this.gl.dispose()
    }
}

export const BLACK = new Color(0, 0, 0)
