import { BufferAttribute, CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three'
import { profile } from '../../data/profile'
import { loadFonts, SANS } from '../../ui/screens/draw'
import data from './data.json'

//semua foto di dinding digabung jadi satu gambar: sertifikat, foto profil, 5 polaroid + tulisannya
const W = 2048, H = 1284
const BASE = `${import.meta.env.BASE_URL}dunia/foto/`
const NAMA: Record<string, string> = { jam: 'Jam Gadang', ngarai: 'Ngarai Sianok', pagaruyung: 'Istana Pagaruyung', singkarak: 'Danau Singkarak', masjid: 'Masjid Agung Al-Muhsinin' }

type Kotak = [number, number, number, number]
const PETAK = new Map<number, Kotak>([
    [0, [0, 0, 1100, 781]],
    [2, [1108, 0, 560, 672]],
])
data.polaroid.forEach((_, i) => {
    PETAK.set(4 + 2 * i, [i * 408, 790, 400, 400])
    PETAK.set(14 + 2 * i, [i * 408, 1198, 400, 86])
})

export async function createPhotos(): Promise<CanvasTexture> {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d')!
    g.fillStyle = '#f1efe8'
    g.fillRect(0, 0, W, H)
    const muat = (n: string) => fetch(BASE + n + '.webp').then((r) => r.blob()).then(createImageBitmap)
    const tempel = async (n: string, k: Kotak) => {
        const b = await muat(n).catch(() => null)
        if (b) g.drawImage(b, ...k)
        b?.close()
    }
    await Promise.all([loadFonts(), tempel('sertifikat', PETAK.get(0)!), tempel('profil', PETAK.get(2)!), ...data.polaroid.map((n, i) => tempel(n, PETAK.get(4 + 2 * i)!))])
    g.fillStyle = '#26303f'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    data.polaroid.forEach((n, i) => {
        const [x, y, w, h] = PETAK.get(14 + 2 * i)!
        const teks = profile.origin.places.find((p) => p.name === NAMA[n])?.name ?? NAMA[n]
        let px = 40
        do g.font = `600 ${px}px ${SANS}`
        while (g.measureText(teks).width > w - 20 && px-- > 18)
        g.fillText(teks, x + w / 2, y + h / 2)
    })
    const t = new CanvasTexture(c)
    t.colorSpace = SRGBColorSpace
    t.flipY = false
    t.anisotropy = 8
    return t
}

//uv dari Blender: angka bulatnya = nomor gambar, pecahannya = letak di gambar itu
export function mapPhotos(g: BufferGeometry) {
    const u = g.getAttribute('uv'), idx = g.index!, out = new Float32Array(u.count * 2)
    for (let i = 0; i < idx.count; i += 3) {
        const v = [0, 1, 2].map((k) => idx.getX(i + k))
        const n = Math.round(Math.min(...v.map((k) => u.getX(k))))
        const [x, y, w, h] = PETAK.get(n) ?? [0, 0, 1, 1]
        for (const k of v) {
            out[k * 2] = (x + (u.getX(k) - n) * w) / W
            out[k * 2 + 1] = (y + u.getY(k) * h) / H
        }
    }
    g.setAttribute('uv', new BufferAttribute(out, 2))
}
