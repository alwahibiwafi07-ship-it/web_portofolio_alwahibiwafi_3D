import { CanvasTexture, SRGBColorSpace } from 'three'
import { profile } from '../../data/profile'
import { MONO, SANS, loadFonts, screenScale } from './draw'

//layar monitor: editor kode gelap dengan potongan profile.ts dari profile.json
//pakai: const s = createMonitorScreen(); material.map = s.texture; di useFrame: s.update(t); lepas: s.dispose()

const W = 1024
const H = 580
const FPS = 6 //gambar ulang paling banyak 6x/detik, hanya kalau ada perubahan

const C = {
    bg: '#0d1117',
    bar: '#161b22',
    line: '#21262d',
    gutter: '#484f58',
    text: '#c9d1d9',
    key: '#79c0ff',
    str: '#a5d6ff',
    kw: '#ff7b72',
    fn: '#d2a8ff',
    punc: '#8b949e',
    accent: '#4ade80',
}

type Tok = [string, string] //[teks, warna]

const q = (s: string) => `'${s}'`

//baris kode dibuat dari data asli (bukan teks karangan)
function buildLines(): Tok[][] {
    const { identity, skills } = profile
    const stack = skills.mostUsed.slice(0, 5)
    const L: Tok[][] = [
        [
            ['const ', C.kw],
            ['developer ', C.fn],
            ['= {', C.punc],
        ],
        [
            ['  name', C.key],
            [': ', C.punc],
            [q(identity.name), C.str],
            [',', C.punc],
        ],
        [
            ['  role', C.key],
            [': ', C.punc],
            [q(identity.role), C.str],
            [',', C.punc],
        ],
        [
            ['  base', C.key],
            [': ', C.punc],
            [q(identity.location), C.str],
            [',', C.punc],
        ],
        [
            ['  stack', C.key],
            [': [', C.punc],
        ],
        ...stack.map((t, i): Tok[] => [
            ['    ', C.text],
            [q(t), C.str],
            [i < stack.length - 1 ? ',' : '', C.punc],
        ]),
        [['  ],', C.punc]],
        [
            ['  openTo', C.key],
            [': ', C.punc],
            [q('Junior Fullstack Developer'), C.str],
            [',', C.punc],
        ],
        [['}', C.punc]],
        [],
        [
            ['export default ', C.kw],
            ['developer', C.fn],
        ],
    ]
    return L
}

export type ScreenTexture = {
    texture: CanvasTexture
    update: (timeSec: number) => void
    dispose: () => void
}

export function createMonitorScreen(): ScreenTexture {
    const scale = screenScale()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(H * scale)
    const ctx = canvas.getContext('2d')!
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4

    const lines = buildLines()
    let ready = false
    let disposed = false
    let lastKey = ''
    let lastDraw = -1

    function draw(cursorOn: boolean) {
        ctx.setTransform(scale, 0, 0, scale, 0, 0)
        ctx.fillStyle = C.bg
        ctx.fillRect(0, 0, W, H)

        //bilah tab
        ctx.fillStyle = C.bar
        ctx.fillRect(0, 0, W, 46)
        ctx.fillStyle = C.bg
        ctx.fillRect(18, 8, 188, 38)
        ctx.fillStyle = C.accent
        ctx.fillRect(18, 8, 188, 2)
        ctx.textBaseline = 'middle'
        ctx.font = `500 19px ${MONO}`
        ctx.fillStyle = C.fn
        ctx.fillText('TS', 32, 28)
        ctx.fillStyle = C.text
        ctx.fillText('profile.ts', 66, 28)
        ctx.fillStyle = C.line
        ctx.fillRect(0, 46, W, 1)

        //kode
        const lh = 33
        const top = 70
        ctx.font = `500 22px ${MONO}`
        const cw = ctx.measureText('M').width
        lines.forEach((toks, i) => {
            const y = top + i * lh
            ctx.fillStyle = C.gutter
            ctx.textAlign = 'right'
            ctx.fillText(String(i + 1), 62, y)
            ctx.textAlign = 'left'
            let x = 88
            for (const [t, col] of toks) {
                ctx.fillStyle = col
                ctx.fillText(t, x, y)
                x += cw * t.length
            }
        })

        //kursor di akhir baris terakhir
        if (cursorOn) {
            const last = lines.length - 1
            const len = lines[last].reduce((n, t) => n + t[0].length, 0)
            ctx.fillStyle = C.accent
            ctx.fillRect(88 + cw * len + 3, top + last * lh - 14, 3, 28)
        }

        //bilah status
        ctx.fillStyle = C.accent
        ctx.fillRect(0, H - 30, W, 30)
        ctx.fillStyle = C.bg
        ctx.font = `600 15px ${SANS}`
        ctx.textBaseline = 'middle'
        ctx.fillText('TypeScript   UTF-8   Ln ' + lines.length, 18, H - 15)
        ctx.textAlign = 'right'
        ctx.fillText(profile.identity.name, W - 18, H - 15)
        ctx.textAlign = 'left'

        texture.needsUpdate = true
    }

    //font siap -> gambar penuh sekali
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
            const cursorOn = Math.floor(timeSec * 1.8) % 2 === 0
            const key = String(cursorOn)
            if (key === lastKey) return
            lastKey = key
            lastDraw = timeSec
            draw(cursorOn)
        },
        dispose() {
            disposed = true
            texture.dispose()
            canvas.width = canvas.height = 1
        },
    }
}
