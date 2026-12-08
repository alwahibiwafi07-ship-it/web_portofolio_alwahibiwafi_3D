import { BlendFunction, Effect } from 'postprocessing'
import { Color, Uniform, Vector2, type WebGLRenderer, type WebGLRenderTarget } from 'three'
import { portalFragment } from '../shaders/portal'
import { quality } from './quality'
import { vfxState } from './vfxState'

//efek portal (pixelate + piksel berhamburan + huruf kode + melebur) dan kilatan antar dunia
//nilai diambil dari vfxState tiap frame; tidak perlu props
export class PortalEffect extends Effect {
    private flashStr = ''
    private portalStr = ''

    constructor() {
        super('PortalEffect', portalFragment, {
            blendFunction: BlendFunction.NORMAL,
            uniforms: new Map<string, Uniform>([
                ['uPortal', new Uniform(0)],
                ['uFlash', new Uniform(0)],
                ['uTime', new Uniform(0)],
                ['uRes', new Uniform(new Vector2(1920, 1080))],
                ['uFlashColor', new Uniform(new Color('#ffffff'))],
                ['uPortalColor', new Uniform(new Color('#1b2a4a'))],
            ]),
        })
    }

    override setSize(width: number, height: number) {
        super.setSize(width, height)
        const v = this.uniforms.get('uRes')!.value as Vector2
        v.set(width, height)
    }

    override update(_renderer: WebGLRenderer, _inputBuffer: WebGLRenderTarget, deltaTime: number) {
        const u = this.uniforms
        //reduced motion: tanpa efek portal berhamburan, hanya kilatan lembut
        u.get('uPortal')!.value = quality.reducedMotion ? 0 : vfxState.portal
        u.get('uFlash')!.value = quality.reducedMotion ? vfxState.flash * 0.4 : vfxState.flash
        u.get('uTime')!.value += deltaTime
        if (this.flashStr !== vfxState.flashColor) {
            this.flashStr = vfxState.flashColor
            ;(u.get('uFlashColor')!.value as Color).set(this.flashStr)
        }
        if (this.portalStr !== vfxState.portalColor) {
            this.portalStr = vfxState.portalColor
            ;(u.get('uPortalColor')!.value as Color).set(this.portalStr)
        }
    }
}
