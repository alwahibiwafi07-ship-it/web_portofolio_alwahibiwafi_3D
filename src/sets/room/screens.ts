import { CanvasTexture, SRGBColorSpace } from 'three'
import { profile } from '../../data/profile'
import { loadFonts, MONO, roundRect, SANS } from '../../ui/screens/draw'

export type Screen = { texture: CanvasTexture; update: (time: number) => void }

const C = { bg: '#0a1222', bar: '#0e1a30', side: '#0c1628', line: '#1c2c4a', gutter: '#3d5073', text: '#c9d6ea', key: '#8fc1ff', str: '#a8e0c8', kw: '#ff9e8f', fn: '#cdb4ff', punc: '#8296b8', accent: '#4f8cff' }
const LOGO = 'M322 33L543 475L759.5 42L824.5 42L543 605L322 163L101 605L36 605ZM555 42L771.5 475L988 42L1053 42L771.5 605L490 42ZM146.1 384.8L378 384.8L398.1 442L117.5 442Z'

const canvas = (w: number, h: number) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const texture = new CanvasTexture(c)
    texture.colorSpace = SRGBColorSpace
    texture.flipY = false
    texture.anisotropy = 8
    return { g: c.getContext('2d')!, texture }
}

//layar monitor: editor kode. isinya diambil dari data asli di profile.json
export function createMonitor(): Screen {
    const W = 1600, H = 900, { g, texture } = canvas(W, H)
    const { identity, skills } = profile
    const q = (s: string) => `'${s}'`
    type Tok = [string, string]
    const isi = (k: string, v: string): Tok[] => [['    ' + k, C.key], [': ', C.punc], [q(v), C.str], [',', C.punc]]
    const daftar = (k: string, v: string[]): Tok[] => [['    ' + k, C.key], [': [', C.punc], ...v.flatMap((s, i): Tok[] => [[q(s), C.str], [i < v.length - 1 ? ', ' : '', C.punc]]), ['],', C.punc]]
    const baris: Tok[][] = [
        [['//portofolio ini dibuat dari nol', C.gutter]],
        [['const ', C.kw], ['developer', C.fn], [' = {', C.punc]],
        isi('nama', identity.name),
        isi('peran', identity.role),
        isi('asal', identity.origin),
        isi('domisili', identity.location),
        daftar('stack', skills.mostUsed.slice(0, 3)),
        daftar('proyek', ['Awak Punyo', 'Routinely']),
        [['}', C.punc]],
        [],
        [['export default ', C.kw], ['developer', C.fn]],
    ]
    const pohon = ['src', '  proyek', '    awak-punyo', '    routinely', '  skill', '  tentang', '    profil.ts', 'package.json', 'README.md']
    let siap = false, nyala: boolean | null = null

    const gambar = (kursor: boolean) => {
        g.fillStyle = C.bg
        g.fillRect(0, 0, W, H)
        //bilah atas
        g.fillStyle = C.bar
        g.fillRect(0, 0, W, 64)
        ;['#ff6b5e', '#f6be4f', '#5fcf6a'].forEach((c, i) => {
            g.fillStyle = c
            g.beginPath()
            g.arc(36 + i * 28, 32, 8, 0, 7)
            g.fill()
        })
        //daftar berkas
        g.fillStyle = C.side
        g.fillRect(0, 64, 330, H - 64 - 40)
        g.fillStyle = C.line
        g.fillRect(330, 64, 2, H - 104)
        g.textBaseline = 'middle'
        g.textAlign = 'left'
        pohon.forEach((t, i) => {
            const n = t.length - t.trimStart().length, y = 118 + i * 46
            if (t.includes('profil.ts')) {
                g.fillStyle = '#16294a'
                g.fillRect(0, y - 22, 330, 44)
            }
            g.fillStyle = t.includes('profil.ts') ? '#ffffff' : C.punc
            g.font = `500 24px ${SANS}`
            g.fillText((t.includes('.') ? '   ' : '▾ ') + t.trim(), 28 + n * 12, y)
        })
        //tab
        g.fillStyle = C.bg
        g.fillRect(332, 64, 230, 56)
        g.fillStyle = C.accent
        g.fillRect(332, 64, 230, 3)
        g.fillStyle = C.text
        g.font = `600 24px ${SANS}`
        g.fillText('profil.ts', 372, 94)
        g.fillStyle = C.bar
        g.fillRect(562, 64, W - 562, 56)
        //kode
        const lh = 58, atas = 172
        g.font = `500 33px ${MONO}`
        const cw = g.measureText('M').width
        g.fillStyle = '#101d36'
        g.fillRect(334, atas + 10 * lh - 29, W, lh)
        baris.forEach((t, i) => {
            const y = atas + i * lh
            g.fillStyle = C.gutter
            g.textAlign = 'right'
            g.fillText(String(i + 1), 400, y)
            g.textAlign = 'left'
            let x = 432
            for (const [s, c] of t) {
                g.fillStyle = c
                g.fillText(s, x, y)
                x += cw * s.length
            }
        })
        if (kursor) {
            const n = baris[baris.length - 1].reduce((a, t) => a + t[0].length, 0)
            g.fillStyle = '#ffffff'
            g.fillRect(432 + cw * n + 4, atas + 10 * lh - 20, 4, 40)
        }
        //bilah bawah
        g.fillStyle = '#1d4fc4'
        g.fillRect(0, H - 40, W, 40)
        g.fillStyle = '#ffffff'
        g.font = `600 20px ${SANS}`
        g.fillText('main', 28, H - 19)
        g.textAlign = 'right'
        g.fillText('TypeScript', W - 28, H - 19)
        g.textAlign = 'left'
        texture.needsUpdate = true
    }
    gambar(true)
    void loadFonts().then(() => {
        siap = true
        nyala = null
    })
    return {
        texture,
        update(t) {
            const k = t % 1.1 < 0.6
            if (!siap || k === nyala) return
            nyala = k
            gambar(k)
        },
    }
}

//layar HP: kartu kontak
export function createPhone(): Screen {
    const W = 560, H = 1194, { g, texture } = canvas(W, H)
    const { identity, contacts } = profile
    const gambar = () => {
        const l = g.createLinearGradient(0, 0, 0, H)
        l.addColorStop(0, '#12306b')
        l.addColorStop(0.55, '#0b1730')
        l.addColorStop(1, '#070d1a')
        g.fillStyle = l
        g.fillRect(0, 0, W, H)
        g.save()
        g.translate(W / 2 - 1089 * 0.17 / 2, 150)
        g.scale(0.17, 0.17)
        g.fillStyle = '#ffffff'
        g.fill(new Path2D(LOGO))
        g.restore()
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#ffffff'
        g.font = `700 46px ${SANS}`
        g.fillText(identity.name, W / 2, 330)
        g.fillStyle = '#9cc0ff'
        g.font = `500 27px ${SANS}`
        g.fillText(identity.role, W / 2, 380)
        contacts.slice(0, 5).forEach((c, i) => {
            const y = 470 + i * 124
            roundRect(g, 36, y, W - 72, 104, 26)
            g.fillStyle = 'rgba(255,255,255,.09)'
            g.fill()
            g.textAlign = 'left'
            g.fillStyle = '#ffffff'
            g.font = `650 31px ${SANS}`
            g.fillText(c.label, 68, y + 36)
            g.fillStyle = '#a9bbd8'
            let px = 24
            do g.font = `500 ${px}px ${SANS}`
            while (g.measureText(c.text).width > W - 140 && px-- > 15)
            g.fillText(c.text, 68, y + 74)
        })
        texture.needsUpdate = true
    }
    gambar()
    void loadFonts().then(gambar)
    return { texture, update: () => undefined }
}
