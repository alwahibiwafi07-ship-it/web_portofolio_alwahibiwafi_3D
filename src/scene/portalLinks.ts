import type { Mesh, MeshBasicMaterial } from 'three'

//tautan antar komponen untuk efek jendela portal (diisi Desk dan Gates, dibaca Portals)
export const portalLinks = {
    monitor: null as Mesh | null, //mesh Monitor_Screen di kamar
    exitMat: null as MeshBasicMaterial | null, //material bidang gerbang keluar di dalam layar
}
