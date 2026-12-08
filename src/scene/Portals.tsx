import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import {
    CanvasTexture,
    Color,
    DirectionalLight,
    Fog,
    HalfFloatType,
    HemisphereLight,
    LinearFilter,
    LinearSRGBColorSpace,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    SRGBColorSpace,
    Vector3,
    WebGLRenderTarget,
    type Group,
    type Object3D,
    type Scene,
    type ShaderMaterial,
    type WebGLRenderer,
} from 'three'
import { rig } from '../camera/rig'
import { INSIDE_KEYS, WORLD_LAYOUT } from '../camera/inside'
import { gp } from '../camera/path'
import { createMoodState, moodAt, ROOM_BG } from '../vfx/moods'
import { quality } from '../vfx/quality'
import { triggerFlash, vfxState } from '../vfx/vfxState'
import { journey, isWorld, type SegmentId } from './journey'
import { portalLinks } from './portalLinks'

//portal masuk: monitor jadi "jendela" ke dunia Awak (render-to-texture kecil)
//portal keluar: bidang gerbang keluar jadi jendela ke kamar dari sisi monitor
//efek piksel (vfxState.portal) dan kilatan antar dunia juga digerakkan dari sini

const RT_W = 640
const RT_H = 360
const BOX = 60
const SUN_DIST = 110

const FLASH: Partial<Record<SegmentId, string>> = { worldAwak: '#ffb36b', worldPostNow: '#ff5fe0', worldRoutinely: '#ffffff' }

const smooth = (a: number, b: number, x: number) => {
    const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a)
    return t * t * (3 - 2 * t)
}

//suasana Awak yang tetap, dipakai jendela masuk
const awak = createMoodState()
let awakReady = false
function awakMood() {
    if (!awakReady) {
        awakReady = true
        moodAt(gp('worldAwak', 0.5), awak)
    }
    return awak
}

//nilai efek portal 0..1 menurut progres: naik ke titik tembus, turun sesudahnya
function portalAt(p: number) {
    const [c1, c2] = rig.path.cuts
    const a1 = gp('portalIn', 0.8)
    const b1 = gp('worldAwak', 0.045)
    const a2 = gp('portalOut', 0.36)
    const b2 = gp('portalOut', 0.62)
    if (p < c1) return smooth(a1, c1, p)
    if (p < c2) return Math.max(1 - smooth(c1, b1, p), smooth(a2, c2, p))
    return 1 - smooth(c2, b2, p)
}

//uv mesh layar monitor terbalik vertikal
function flipV(t: { repeat: { set(x: number, y: number): void }; offset: { set(x: number, y: number): void } }) {
    t.repeat.set(1, -1)
    t.offset.set(0, 1)
}

function makeRT(flip = false) {
    const rt = new WebGLRenderTarget(RT_W, RT_H, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: true })
    rt.texture.colorSpace = LinearSRGBColorSpace
    if (flip) flipV(rt.texture)
    return rt
}

type Parts = { hemi: HemisphereLight | null; sun: DirectionalLight | null; sky: ShaderMaterial | null }

function findParts(root: Object3D): Parts {
    const o: Parts = { hemi: null, sun: null, sky: null }
    root.traverse((n) => {
        if ((n as HemisphereLight).isHemisphereLight) o.hemi = n as HemisphereLight
        else if ((n as DirectionalLight).isDirectionalLight) o.sun = n as DirectionalLight
        else if ((n as Mesh).isMesh) {
            const m = (n as Mesh).material as ShaderMaterial
            if (m && m.uniforms && m.uniforms.uZenith) o.sky = m
        }
    })
    return o
}

const tmp = new Vector3()
const ctr = new Vector3()

export default function Portals({ roomRef, insideRef }: { roomRef: RefObject<Group | null>; insideRef: RefObject<Group | null> }) {
    const s = useMemo(() => {
        const g = document.createElement('canvas')
        g.width = 4
        g.height = 128
        const ctx = g.getContext('2d')!
        const m = awakMood()
        const grad = ctx.createLinearGradient(0, 0, 0, 128)
        grad.addColorStop(0, '#' + m.zenith.getHexString())
        grad.addColorStop(0.7, '#' + m.horizon.getHexString())
        grad.addColorStop(1, '#' + m.ground.getHexString())
        ctx.fillStyle = grad
        ctx.fillRect(0, 0, 4, 128)
        const fallback = new CanvasTexture(g)
        fallback.colorSpace = SRGBColorSpace
        flipV(fallback)
        const g0 = INSIDE_KEYS[0]
        return {
            rtIn: null as WebGLRenderTarget | null,
            rtOut: null as WebGLRenderTarget | null,
            fallback,
            cam: new PerspectiveCamera(45, RT_W / RT_H, 0.1, 2000),
            roomCam: new PerspectiveCamera(40, RT_W / RT_H, 0.01, 50),
            bgAwak: new Color().copy(m.fog),
            fogAwak: new Fog(m.fog, m.fogNear, m.fogFar),
            bgRoom: new Color(ROOM_BG),
            overlay: null as Mesh | null,
            overlayMat: new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false }),
            parts: null as Parts | null,
            fade: null as Object3D | null,
            g0: g0.pos.clone(),
            g0look: g0.look.clone(),
            prevSeg: journey.get().segment as SegmentId,
            prevSpace: rig.pose.space,
        }
    }, [])

    const prevMonitor = useRef<Mesh | null>(null)

    useEffect(
        () => () => {
            s.rtIn?.dispose()
            s.rtOut?.dispose()
            s.fallback.dispose()
            s.overlayMat.dispose()
            if (s.overlay) s.overlay.removeFromParent()
        },
        [s],
    )

    const pass = (gl: WebGLRenderer, scene: Scene, cam: PerspectiveCamera, target: WebGLRenderTarget, mode: 'in' | 'out') => {
        const room = roomRef.current
        const inside = insideRef.current
        if (!room || !inside) return
        const prev = { bg: scene.background, fog: scene.fog, room: room.visible, inside: inside.visible, ov: s.overlay?.visible ?? false }
        if (!s.fade) s.fade = scene.getObjectByName('PortalFade') ?? null
        const fadeVis = s.fade?.visible ?? false

        if (mode === 'in') {
            room.visible = false
            inside.visible = true
            scene.background = s.bgAwak
            scene.fog = s.fogAwak
            if (!s.parts) s.parts = findParts(inside)
            const m = awakMood()
            const { hemi, sun, sky } = s.parts
            if (hemi) {
                hemi.color.copy(m.hemiSky)
                hemi.groundColor.copy(m.hemiGround)
                hemi.intensity = m.hemiI
            }
            if (sun) {
                sun.color.copy(m.lightColor)
                sun.intensity = m.lightI
                ctr.copy(WORLD_LAYOUT[0].center)
                tmp.set(-m.lightDir.x, 0, -m.lightDir.z).normalize().multiplyScalar(BOX * 0.35)
                ctr.add(tmp)
                sun.target.position.copy(ctr)
                sun.position.copy(ctr).addScaledVector(m.lightDir, SUN_DIST)
                sun.target.updateMatrixWorld()
            }
            if (sky) {
                const u = sky.uniforms
                u.uZenith.value.copy(m.zenith)
                u.uHorizon.value.copy(m.horizon)
                u.uGround.value.copy(m.ground)
                u.uFog.value.copy(m.fog)
                u.uSunColor.value.copy(m.sunColor)
                u.uSunDir.value.copy(m.lightDir)
                u.uCloudColor.value.copy(m.cloudColor)
                u.uSunSize.value = m.sunSize
                u.uGlow.value = m.glow
                u.uStars.value = m.stars
                u.uCloud.value = m.cloud
            }
        } else {
            room.visible = true
            inside.visible = false
            scene.background = s.bgRoom
            scene.fog = null
        }
        if (s.fade) s.fade.visible = false
        if (s.overlay) s.overlay.visible = false

        const prevTarget = gl.getRenderTarget()
        gl.setRenderTarget(target)
        gl.render(scene, cam)
        gl.setRenderTarget(prevTarget)

        scene.background = prev.bg
        scene.fog = prev.fog
        room.visible = prev.room
        inside.visible = prev.inside
        if (s.fade) s.fade.visible = fadeVis
        if (s.overlay) s.overlay.visible = prev.ov
    }

    useFrame(({ gl, scene }) => {
        const j = journey.get()
        const p = j.progress
        const [c1, c2] = rig.path.cuts
        const low = quality.tier === 'low'

        //efek piksel + kilatan
        vfxState.portal = portalAt(p)
        if (!rig.snap) {
            if (rig.pose.space !== s.prevSpace) {
                triggerFlash(rig.pose.space === 'inside' ? '#ffb36b' : '#cfe0ff', 0.7, 0.9)
            } else if (j.segment !== s.prevSeg && isWorld(j.segment)) {
                triggerFlash(FLASH[j.segment] ?? '#ffffff', 0.7, 0.8)
            }
        }
        s.prevSeg = j.segment
        s.prevSpace = rig.pose.space

        //jendela masuk di layar monitor
        const mon = portalLinks.monitor
        if (mon && mon !== prevMonitor.current) {
            prevMonitor.current = mon
            if (s.overlay) s.overlay.removeFromParent()
            s.overlay = new Mesh(mon.geometry, s.overlayMat)
            s.overlay.name = 'PortalWindow'
            s.overlay.renderOrder = 5
            s.overlay.visible = false
            mon.add(s.overlay)
        }
        const inStart = gp('portalIn', 0.42)
        const wantIn = !!s.overlay && p >= inStart && p < c1
        if (s.overlay) s.overlay.visible = wantIn
        if (wantIn) {
            s.overlayMat.opacity = smooth(inStart, gp('portalIn', 0.66), p)
            if (low) {
                s.overlayMat.map = s.fallback
            } else {
                if (!s.rtIn) s.rtIn = makeRT(true)
                s.overlayMat.map = s.rtIn.texture
                //kamera virtual maju dari agak di belakang gerbang sampai tepat di gerbang
                const k = smooth(inStart, c1, p)
                s.cam.position.copy(s.g0)
                s.cam.position.z += 6 * (1 - k)
                //sedikit menunduk supaya tanah dan menara ikut terlihat
                s.cam.lookAt(s.g0.x, s.g0.y - 30, s.g0.z - 100)
                s.cam.updateMatrixWorld()
                pass(gl, scene, s.cam, s.rtIn, 'in')
            }
            s.overlayMat.needsUpdate = true
        }

        //jendela keluar di bidang gerbang
        const mat = portalLinks.exitMat
        const outStart = gp('tunnel', 0.6)
        if (mat && !low && p >= outStart && p < c2 && rig.pose.space === 'inside') {
            if (!s.rtOut) s.rtOut = makeRT()
            if (mat.map !== s.rtOut.texture) {
                mat.map = s.rtOut.texture
                mat.color.set('#ffffff')
                mat.needsUpdate = true
            }
            const a = rig.anchors
            s.roomCam.position.copy(a.screen).addScaledVector(a.screenNormal, 0.03)
            s.roomCam.lookAt(tmp.copy(a.screen).addScaledVector(a.screenNormal, 1.03))
            s.roomCam.updateMatrixWorld()
            pass(gl, scene, s.roomCam, s.rtOut, 'out')
        }
    }, -0.5)

    return null
}
