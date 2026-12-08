// npm run model  -> jalankan Blender, kompres glb, cek nama objek penting
import { spawnSync } from 'node:child_process'
import { statSync, mkdirSync } from 'node:fs'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

const blender = process.env.BLENDER || 'D:\\blender.exe'
const raw = 'scripts/.out/desk-raw.glb'
const out = 'public/models/desk.glb'
const preview = process.argv[2]

function run(cmd, args) {
    const r = spawnSync(cmd, args, { stdio: 'inherit' })
    if (r.status !== 0) {
        console.error(`\nGAGAL: ${cmd} ${args.join(' ')}`)
        process.exit(1)
    }
}

mkdirSync('scripts/.out', { recursive: true })
mkdirSync('public/models', { recursive: true })

console.log('1) bikin model di Blender...')
run(blender, ['-b', '--factory-startup', '--python', 'scripts/blender/build_desk.py', '--', raw, ...(preview ? [preview] : [])])

console.log('2) kompres pakai meshopt...')
run(process.execPath, ['node_modules/@gltf-transform/cli/bin/cli.js', 'meshopt', raw, out])

//pastikan nama-nama yang dipakai kode website masih ada
await MeshoptDecoder.ready
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(out)
const names = new Set(doc.getRoot().listNodes().map((n) => n.getName()))
const wajib = [
    'Desk', 'Monitor', 'Monitor_Screen', 'Keyboard', 'Mug', 'Lamp', 'Plant', 'CorkBoard', 'Phone', 'Phone_Screen',
    'SumatraMap', 'Certificate_Surface', 'Lamp_LightPos', 'Lamp_LightTarget', 'Mug_SteamPos',
    ...['Hero', 'About', 'Origin', 'Skills', 'Projects', 'Contact'].flatMap((c) => [`Cam_${c}`, `Cam_${c}_Target`]),
    //sosok programmer (dipakai jalur kamera & animasi nanti) + kursinya
    'Programmer', 'Programmer_Torso', 'Programmer_Head', 'Programmer_HeadTarget', 'Programmer_Legs',
    ...['L', 'R'].flatMap((s) => [`Programmer_Arm${s}_Upper`, `Programmer_Arm${s}_Lower`, `Programmer_Hand${s}`]),
    'Chair',
]
const hilang = wajib.filter((n) => !names.has(n))
const keys = [...names].filter((n) => n.startsWith('Key_'))

//hitung segitiga: seluruh scene dan sosok programmer
const nodes = doc.getRoot().listNodes()
const tri = (n) => (n.getMesh()?.listPrimitives() ?? []).reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)
const subtree = (n) => [n, ...n.listChildren().flatMap(subtree)]
const prog = nodes.find((n) => n.getName() === 'Programmer')

const kb = (f) => (statSync(f).size / 1024).toFixed(0) + ' KB'
console.log(`\nmentah: ${kb(raw)}  ->  kompres: ${kb(out)}`)
console.log(`objek: ${names.size}, tombol skill: ${keys.length} (${keys.map((k) => k.slice(4)).join(', ')})`)
console.log(`segitiga: ${nodes.reduce((s, n) => s + tri(n), 0)} total, sosok programmer: ${prog ? subtree(prog).reduce((s, n) => s + tri(n), 0) : 0}`)
if (hilang.length) {
    console.error('NAMA HILANG:', hilang.join(', '))
    process.exit(1)
}
console.log('semua nama penting ada.')
