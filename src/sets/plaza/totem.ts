import { CanvasTexture, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, ShaderMaterial, Shape, ShapeGeometry, SRGBColorSpace, type Texture } from 'three'
import { pena } from '../../engine/draw'
import type { Loader } from '../../engine/assets'
import { patch } from '../../fx/patch'
import { GLSL_ASLI, GLSL_COMMON, GLSL_TAJAM, shared } from '../../fx/uniforms'

//gambar rancangan tiap layar, kotaknya pas dengan tampilan aslinya (ukuran asli 520 x 970)
function wireframe(k: number) {
    const c = document.createElement('canvas')
    c.width = 1040
    c.height = 1940
    const x = pena(c)
    x.scale(2, 2)
    x.fillStyle = '#061736'
    x.fillRect(0, 0, 520, 970)
    x.strokeStyle = 'rgba(120,170,255,.13)'
    x.lineWidth = 1
    for (let i = 0; i <= 520; i += 26) (x.beginPath(), x.moveTo(i, 0), x.lineTo(i, 970), x.stroke())
    for (let i = 0; i <= 970; i += 26) (x.beginPath(), x.moveTo(0, i), x.lineTo(520, i), x.stroke())
    x.strokeStyle = '#a5c8ff'
    x.lineWidth = 3
    const kotak = (a: number, b: number, w: number, h: number, r = 12, isi = false) => {
        x.beginPath()
        x.roundRect(a, b, w, h, r)
        x.fillStyle = 'rgba(140,185,255,.17)'
        if (isi) x.fill()
        x.stroke()
    }
    const bulat = (a: number, b: number, r: number, isi = false) => {
        x.beginPath()
        x.arc(a, b, r, 0, 7)
        x.fillStyle = 'rgba(140,185,255,.3)'
        if (isi) x.fill()
        x.stroke()
    }
    const baris = (a: number, b: number, w: number, h = 9) => {
        x.fillStyle = 'rgba(165,200,255,.62)'
        x.fillRect(a, b, w, h)
    }
    if (k === 0) {
        kotak(45, 38, 70, 70, 16, true)
        baris(130, 52, 140, 22)
        baris(130, 88, 226, 10)
        kotak(45, 139, 430, 316, 24)
        baris(70, 180, 226, 13)
        bulat(427, 186, 22, true)
        for (const y of [257, 329, 401]) {
            kotak(70, y - 28, 380, 56, 14)
            bulat(97, y, 6, true)
            baris(118, y - 6, 122)
            baris(350, y - 6, 78)
        }
        baris(116, 556, 290, 30)
        baris(48, 610, 424)
        baris(138, 642, 244)
        kotak(45, 684, 430, 70, 20, true)
        baris(172, 713, 214, 14)
        baris(46, 778, 428)
        kotak(45, 825, 24, 24, 6, true)
        baris(85, 830, 350)
    } else if (k === 1) {
        baris(46, 46, 184)
        baris(46, 72, 118, 28)
        bulat(450, 64, 26)
        kotak(20, 122, 480, 860, 30)
        baris(236, 138, 50, 5)
        baris(80, 164, 184, 22)
        kotak(312, 172, 108, 30, 15)
        bulat(451, 187, 21)
        kotak(45, 216, 348, 172, 20)
        for (let i = 0; i < 7; i++) baris(66, 230 + i * 21, [276, 290, 262, 250, 300, 280, 200][i])
        kotak(172, 404, 284, 50, 18, true)
        baris(192, 424, 244, 12)
        kotak(45, 469, 348, 204, 20)
        for (let i = 0; i < 6; i++) baris(66, 492 + i * 29, [282, 270, 262, 236, 288, 240][i])
        kotak(45, 690, 412, 54, 18, true)
        baris(64, 706, 360)
        baris(64, 724, 260)
        baris(45, 770, 90)
        kotak(45, 789, 258, 38, 19)
        kotak(315, 789, 180, 38, 19)
        kotak(45, 864, 432, 66, 18)
        kotak(416, 874, 48, 48, 14, true)
    } else {
        baris(70, 48, 136, 12)
        baris(36, 78, 164, 30)
        kotak(388, 78, 78, 38, 19)
        kotak(36, 139, 430, 426, 26)
        for (let i = 0; i < 7; i++) baris(70 + i * 55.4, 176, 28, 8)
        for (let j = 0; j < 5; j++)
            for (let i = 0; i < 7; i++) {
                if (!j && !i) bulat(84, 228, 23, true)
                else baris(78 + i * 55.4, 222 + j * 70, 13, 13)
            }
        baris(36, 598, 164, 13)
        kotak(383, 590, 84, 32, 16)
        kotak(36, 636, 430, 96, 22)
        bulat(62, 673, 6, true)
        baris(82, 662, 128, 18)
        baris(82, 694, 192, 12)
        kotak(336, 654, 64, 34, 12)
        baris(108, 752, 284, 8)
        kotak(10, 944, 482, 40, 8)
        for (const a of [84, 252, 420]) kotak(a, 950, 24, 18, 4)
    }
    const t = new CanvasTexture(c)
    t.flipY = false
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 8
    return t
}

const bulatan = (w: number, h: number, r: number) => {
    const s = new Shape(), a = w / 2, b = h / 2
    s.moveTo(-a + r, -b)
    s.lineTo(a - r, -b)
    s.absarc(a - r, -b + r, r, -Math.PI / 2, 0, false)
    s.lineTo(a, b - r)
    s.absarc(a - r, b - r, r, 0, Math.PI / 2, false)
    s.lineTo(-a + r, b)
    s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI, false)
    s.lineTo(-a, -b + r)
    s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5, false)
    return s
}

export const PHONE = { w: 1.5, h: 2.8 }
const MUKA = 0.02 //letak kacanya, sedikit di depan badannya

//letak layar satu ponsel, untuk dibidik kamera dari depan
export const layarPonsel = ({ x, z, r }: { x: number; z: number; r: number }) => ({ x: x + Math.sin(r) * MUKA, y: 0.36 + PHONE.h / 2, z: z + Math.cos(r) * MUKA, ...PHONE, hadap: r })

//papan LED setinggi orang berbentuk ponsel: rancangan bercahaya, lalu menjadi layar Routinely yang asli
export async function createTotems(l: Loader, at: { x: number; z: number; r: number }[]) {
    const group = new Group()
    const { w: W, h: H } = PHONE
    const asli = await Promise.all(['02', '03', '04'].map((n) => l.tex(`layar/routinely-${n}.webp`, { repeat: false, utuh: n !== '02' })))
    const badan = new ExtrudeGeometry(bulatan(W + 0.13, H + 0.13, 0.2), { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 12 })
    const logam = patch(new MeshStandardMaterial({ color: '#1b1f27', roughness: 0.28, metalness: 0.85 }), { key: 'badan-ponsel' })
    const layarG = new ShapeGeometry(bulatan(W, H, 0.15), 12)
    const uv = layarG.getAttribute('uv'), ps = layarG.getAttribute('position')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / W + 0.5, 0.5 - ps.getY(i) / H)
    const alas = new ExtrudeGeometry(bulatan(W + 0.5, 0.62, 0.12), { depth: 0.24, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 })
    const batu = patch(new MeshStandardMaterial({ color: '#4a4f57', roughness: 0.45 }), { key: 'alas-ponsel' })
    const u = at.map((_, i) => ({
        ...shared(),
        tRancang: { value: wireframe(i) },
        tAsli: { value: asli[i] as Texture },
        uTarik: { value: 0 },
        uNyata: { value: 0 },
        uTerang: { value: 1 },
    }))
    const pertama: Mesh[] = []
    at.forEach((o, i) => {
        const g = new Group()
        g.position.set(o.x, 0, o.z)
        g.rotation.y = o.r
        const y = 0.36 + H / 2
        const b = new Mesh(badan, logam)
        b.position.set(0, y, -0.12)
        const a = new Mesh(alas, batu)
        a.rotation.x = -Math.PI / 2
        a.position.set(0, 0, -0.05)
        const s = new Mesh(
            layarG,
            new ShaderMaterial({
                uniforms: u[i],
                vertexShader: /* glsl */ `varying vec2 vU; varying vec3 vW; varying vec3 vN; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
                fragmentShader: /* glsl */ `
${GLSL_COMMON}
${GLSL_TAJAM}
${GLSL_ASLI}
uniform sampler2D tRancang; uniform sampler2D tAsli; uniform float uTarik; uniform float uNyata; uniform float uTerang;
varying vec2 vU; varying vec3 vW; varying vec3 vN;
void main() {
    vec3 rd = normalize(vW - cameraPosition), N = normalize(vN);
    float s = vU.y * .8 + vU.x * .2;
    vec3 r = texture2D(tRancang, vU).rgb;
    float gores = smoothstep(uTarik * 1.12, uTarik * 1.12 - .04, s);
    r = r * gores + vec3(.3, .6, 1.4) * exp(-pow((s - uTarik * 1.12) * 60., 2.)) * step(uTarik, .985) * step(.01, uTarik);
    float batas = uNyata * 1.2 - .1;
    float n = smoothstep(batas + .012, batas - .012, vU.y);
    vec3 c = mix(r * 2., asli(tajam(tAsli, vU)), n) + vec3(.8, 1.4, 3.2) * exp(-pow((vU.y - batas) * 80., 2.)) * step(.001, uNyata) * step(uNyata, .999);
    c *= uTerang;
    //kaca depan memantulkan langit
    float fr = .035 + .5 * pow(1. - max(dot(-rd, N), 0.), 5.);
    vec3 rr = reflect(rd, N);
    c += (mix(uFogA, uAmbUp, clamp(rr.y * 2., 0., 1.)) * .55 + uSunCol * pow(max(dot(rr, uSunDir), 0.), 120.) * 2.) * fr;
    gl_FragColor = vec4(applyFog(c, cameraPosition, vW), 1.);
}`,
            }),
        )
        s.position.set(0, y, MUKA)
        for (const m of [b, a]) m.castShadow = m.receiveShadow = true
        g.add(b, a, s)
        if (!i) pertama.push(b, s)
        group.add(g)
    })
    return {
        group,
        //terang tiap ponsel (1 = warna asli tampilannya), turun 0..1: ponsel pertama masuk ke alasnya.
        //satu = HP tegak: hanya ponsel tengah yang berdiri, isinya gambar ke berapa
        set(tarik: number, nyata: number, terang: readonly number[], turun: number, satu: number | null) {
            group.children.forEach((g, i) => (g.visible = satu === null || i === 1))
            u[1].tAsli.value = asli[satu ?? 1] as Texture
            for (const m of pertama) m.position.y = 0.36 + H / 2 - turun * (H + 0.6)
            u.forEach((q, i) => {
                const mulai = i * 0.14
                q.uTarik.value = Math.min(1, Math.max(0, (tarik - mulai) / (1 - 0.28)))
                q.uNyata.value = Math.min(1, Math.max(0, (nyata - mulai) / (1 - 0.28)))
                q.uTerang.value = terang[i]
            })
        },
    }
}
