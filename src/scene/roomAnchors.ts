import { Box3, Mesh, Object3D, Quaternion, Vector3 } from 'three'

//titik penting kamar, diambil dari node desk.glb berdasarkan nama
//angka cadangan dipakai kalau node belum ada (misalnya model sedang dibuat ulang)
export type RoomAnchors = {
    camHero: Vector3
    heroTarget: Vector3
    screen: Vector3 //pusat Monitor_Screen
    screenNormal: Vector3 //arah hadap layar (ke penonton)
    screenSize: { w: number; h: number }
    head: Vector3 //kepala programmer
    cork: Vector3
    map: Vector3
    phone: Vector3
    camAbout: Vector3
    aboutTarget: Vector3
    camOrigin: Vector3
    originTarget: Vector3
    camContact: Vector3
    contactTarget: Vector3
    found: string[]
    missing: string[]
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export function fallbackAnchors(): RoomAnchors {
    return {
        camHero: v(-0.3, 1.8, 3.1),
        heroTarget: v(-0.3, 1.2, -0.3),
        screen: v(0, 1.114, -0.2869),
        screenNormal: v(0, 0, 1),
        screenSize: { w: 0.6, h: 0.34 },
        head: v(0, 1.2, 0.64),
        cork: v(-0.2, 1.65, -0.55),
        map: v(-1.6, 1.5, -0.55),
        phone: v(-0.37, 0.76, 0.15),
        camAbout: v(-0.2, 1.6, 0.42),
        aboutTarget: v(-0.2, 1.65, -0.55),
        camOrigin: v(-1.38, 1.42, 0.75),
        originTarget: v(-1.38, 1.42, -0.55),
        camContact: v(-0.37, 1.014, 0.35),
        contactTarget: v(-0.37, 0.754, 0.14),
        found: [],
        missing: [],
    }
}

export function readRoomAnchors(root: Object3D): RoomAnchors {
    root.updateMatrixWorld(true)
    const a = fallbackAnchors()
    const box = new Box3()

    //posisi node (empty atau mesh)
    const pos = (names: string[], into: Vector3) => {
        for (const n of names) {
            const o = root.getObjectByName(n)
            if (!o) continue
            o.getWorldPosition(into)
            a.found.push(n)
            return true
        }
        a.missing.push(names[0])
        return false
    }
    //pusat kotak pembungkus grup (grup empty glb ada di titik nol, jadi pakai isinya)
    const center = (names: string[], into: Vector3) => {
        for (const n of names) {
            const o = root.getObjectByName(n)
            if (!o) continue
            box.setFromObject(o)
            if (box.isEmpty()) continue
            box.getCenter(into)
            a.found.push(n)
            return true
        }
        a.missing.push(names[0])
        return false
    }

    pos(['Cam_Hero'], a.camHero)
    pos(['Cam_Hero_Target'], a.heroTarget)
    pos(['Cam_About'], a.camAbout)
    pos(['Cam_About_Target'], a.aboutTarget)
    pos(['Cam_Origin'], a.camOrigin)
    pos(['Cam_Origin_Target'], a.originTarget)
    pos(['Cam_Contact'], a.camContact)
    pos(['Cam_Contact_Target'], a.contactTarget)
    if (!pos(['Programmer_HeadTarget'], a.head)) center(['Programmer_Head'], a.head)
    center(['CorkBoard'], a.cork)
    center(['SumatraMap'], a.map)
    center(['Phone_Screen', 'Phone'], a.phone)

    //Monitor_Screen: mesh tanpa anak dengan skala != 1, jadi pakai matriks dunianya
    const screen = root.getObjectByName('Monitor_Screen')
    if (screen) {
        const ext = new Vector3(0.6, 0.34, 0)
        const mid = new Vector3()
        if (screen instanceof Mesh) {
            const g = screen.geometry
            if (!g.boundingBox) g.computeBoundingBox()
            if (g.boundingBox) {
                g.boundingBox.getSize(ext)
                g.boundingBox.getCenter(mid)
            }
        } else ext.set(1, 1, 0)
        screen.localToWorld(a.screen.copy(mid))
        const q = screen.getWorldQuaternion(new Quaternion())
        const sc = screen.getWorldScale(new Vector3())
        ext.set(Math.abs(ext.x * sc.x), Math.abs(ext.y * sc.y), Math.abs(ext.z * sc.z))
        const axes = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].map((d) => d.applyQuaternion(q))
        //sumbu paling tipis = arah hadap, sisanya lebar (paling searah x dunia) dan tinggi
        const order = [0, 1, 2].sort((i, j) => ext.getComponent(i) - ext.getComponent(j))
        const nrm = axes[order[0]]
        a.screenNormal.copy(nrm.z < 0 ? nrm.negate() : nrm)
        const wi = Math.abs(axes[order[1]].x) > Math.abs(axes[order[2]].x) ? order[1] : order[2]
        const hi = wi === order[1] ? order[2] : order[1]
        a.screenSize = { w: Math.max(ext.getComponent(wi), 0.05), h: Math.max(ext.getComponent(hi), 0.05) }
        a.found.push('Monitor_Screen')
    } else a.missing.push('Monitor_Screen')

    return a
}
