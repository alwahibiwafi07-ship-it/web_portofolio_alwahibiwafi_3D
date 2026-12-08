import { CanvasTexture, SRGBColorSpace } from 'three'
import { profile } from '../../data/profile'
import { MONO, SANS, loadFonts, roundRect, screenScale } from './draw'
import type { ScreenTexture } from './monitorScreen'

//layar hp: kartu kontak sederhana (inisial, nama, ajakan, tombol teks Email/LinkedIn/GitHub)
//pakai sama seperti createMonitorScreen

const W = 512
const H = 1024
const FPS = 4

const C = {
    bg: '#0a1120',
    card: '#131c30',
    line: '#26324a',
    text: '#e8e4da',
    muted: '#aab5c9',
    lamp: '#ffc47a',
    accent: '#4ade80',
}

export function createPhoneScreen(): ScreenTexture {
    const scale = screenScale()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(H * scale)
    const ctx = canvas.getContext('2d')!
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4

    const { identity, contacts } = profile
    const ids = ['email', 'linkedin', 'github']
    const buttons = ids.map((id) => contacts.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c)
    const initials = identity.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()

    let ready = false
    let disposed = false
    let lastKey = ''
    let lastDraw = -1

    function draw(blink: boolean) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0)
        ctx.fillStyle = C.bg
        ctx.fillRect(0, 0, W, H)
        ctx.textBaseline = 'alphabetic'
        ctx.textAlign = 'center'

        //jam kecil gaya status bar tanpa angka jam (tidak mengarang waktu)
        ctx.fillStyle = C.muted
        ctx.font = `500 20px ${MONO}`
        ctx.fillText('// kontak', W / 2, 70)

        //avatar inisial
        ctx.fillStyle = C.card
        ctx.beginPath()
        ctx.arc(W / 2, 200, 76, 0, Math.PI * 2)
        ctx.fill()
        ctx.lineWidth = 3
        ctx.strokeStyle = C.lamp
        ctx.stroke()
        ctx.fillStyle = C.lamp
        ctx.font = `700 58px ${SANS}`
        ctx.fillText(initials, W / 2, 221)

        //nama + peran
        ctx.fillStyle = C.text
        ctx.font = `700 40px ${SANS}`
        ctx.fillText(identity.name, W / 2, 346)
        ctx.fillStyle = C.accent
        ctx.font = `500 22px ${MONO}`
        ctx.fillText(identity.role, W / 2, 386)

        //ajakan
        ctx.fillStyle = C.text
        ctx.font = `650 34px ${SANS}`
        ctx.fillText('Mari bekerja sama', W / 2, 470)
        ctx.fillStyle = C.muted
        ctx.font = `500 20px ${MONO}`
        ctx.fillText(`${blink ? '>' : ' '} terbuka untuk kolaborasi`, W / 2, 506)

        //tombol teks
        buttons.forEach((b, i) => {
            const y = 560 + i * 118
            ctx.fillStyle = C.card
            roundRect(ctx, 40, y, W - 80, 92, 18)
            ctx.fill()
            ctx.lineWidth = 2
            ctx.strokeStyle = C.line
            ctx.stroke()
            ctx.textAlign = 'left'
            ctx.fillStyle = C.lamp
            ctx.font = `600 26px ${SANS}`
            ctx.fillText(b.label, 68, y + 40)
            ctx.fillStyle = C.muted
            ctx.font = `500 17px ${MONO}`
            //teks panjang dipotong supaya muat
            let t = b.text
            while (ctx.measureText(t).width > W - 150 && t.length > 4) t = t.slice(0, -2)
            ctx.fillText(t === b.text ? t : t + '…', 68, y + 70)
            ctx.textAlign = 'right'
            ctx.fillStyle = C.accent
            ctx.font = `600 28px ${SANS}`
            ctx.fillText('↗', W - 68, y + 56)
            ctx.textAlign = 'center'
        })

        ctx.fillStyle = C.muted
        ctx.font = `500 17px ${MONO}`
        ctx.fillText(identity.location + ' · ' + identity.origin.split(',')[0], W / 2, H - 56)

        texture.needsUpdate = true
    }

    loadFonts().then(() => {
        if (disposed) return
        ready = true
        lastKey = ''
    })
    draw(true)

    return {
        texture,
        update(timeSec) {
            if (!ready || disposed) return
            if (lastDraw >= 0 && timeSec - lastDraw < 1 / FPS) return
            const blink = Math.floor(timeSec * 1.2) % 2 === 0
            const key = String(blink)
            if (key === lastKey) return
            lastKey = key
            lastDraw = timeSec
            draw(blink)
        },
        dispose() {
            disposed = true
            texture.dispose()
            canvas.width = canvas.height = 1
        },
    }
}
