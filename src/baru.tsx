//halaman uji mesin baru (sementara)
import './ui/fonts'
import { Loader } from './engine/assets'
import { Director } from './engine/Director'
import { Plaza } from './sets/plaza/Plaza'
import { Room } from './sets/room/Room'
import { Tunnel } from './sets/tunnel/Tunnel'
import { Valley } from './sets/valley/Valley'

const canvas = document.createElement('canvas')
canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;display:block'
document.body.style.cssText = 'margin:0;background:#000'
document.body.append(canvas)

let p = 0
const d = new Director(canvas, () => p)
const l = new Loader()
const nama = new URLSearchParams(location.search).get('set')
const set = nama === 'plaza' ? new Plaza() : nama === 'lorong' ? new Tunnel() : nama === 'kamar' ? new Room() : new Valley()
const lembah = new Valley()
if (nama === 'masuk') {
    const k = new Room()
    k.world = lembah
    d.setCuts([
        { set: k, a: 0, b: 0.5, t0: 0, t1: 1 },
        { set: lembah, a: 0.5, b: 1, t0: 0, t1: 1 },
    ])
} else d.setCuts([{ set, a: 0, b: 1, t0: 0, t1: nama === 'kamar' ? 2 : 1 }])
const t0 = performance.now()
const ready = (nama === 'masuk' ? d.prepareAll(l) : d.prepare(set, l)).then(() => {
    d.resize()
    d.start()
    console.log('siap', Math.round(performance.now() - t0), 'ms')
})
Object.assign(window, {
    __film: {
        d,
        ready,
        set: (v: number) => {
            p = v
            d.jump()
        },
        pose: (o: Director['override']) => {
            d.override = o
        },
        info: () => ({ calls: d.gl.info.render.calls, tris: d.gl.info.render.triangles }),
    },
})
