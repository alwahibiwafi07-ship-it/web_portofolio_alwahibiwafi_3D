import { LAYERS, type LayerId, type WorldId } from './journey'

//kontrak bersama (ditulis orkestrator): posisi label 5 lapisan menara di layar, untuk dunia yang aktif
//scene-engineer menulis tiap frame (tanpa render React); ui-content membaca lewat requestAnimationFrame
//boleh ditambah, nama & arti yang ada jangan diubah tanpa izin orkestrator

export type AnchorPoint = {
    x: number //piksel dari kiri viewport
    y: number //piksel dari atas viewport
    visible: boolean //false kalau di belakang kamera, di luar layar, atau lapisannya belum mulai dibangun
    built: number //0..1 seberapa jauh lapisan ini sudah dibangun
    side?: 'left' | 'right' //saran sisi label: titik berada di tepi KIRI lapisan di layar, jadi label ideal di sebelah kiri titik (ruang kosong antara kolom teks dan menara)
}

export const labelAnchors: { world: WorldId | null; points: Record<LayerId, AnchorPoint> } = {
    world: null,
    points: Object.fromEntries(LAYERS.map((l) => [l, { x: 0, y: 0, visible: false, built: 0, side: 'left' }])) as Record<LayerId, AnchorPoint>,
}
