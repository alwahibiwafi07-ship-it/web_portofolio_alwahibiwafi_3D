//layar tegak (HP): sudut pandang dilebarkan supaya isi gambar tetap muat. fov dalam derajat, tegak lurus
export const lens = (fov: number, aspect: number) => {
    const lebar = aspect < 1.25 ? Math.min(1.75, (1.25 / aspect) ** 0.6) : 1
    return (Math.atan(Math.tan((fov * Math.PI) / 360) * lebar) * 360) / Math.PI
}

//setengah lebar pandangan per meter jarak
export const lebarPandang = (fov: number, aspect: number) => Math.tan((lens(fov, aspect) * Math.PI) / 360) * aspect

//bagian layar yang boleh dipakai gambar: kiri, kanan, atas, bawah (0..1)
export type Zona = readonly [number, number, number, number]
//bidang datar di dalam dunia: pusat, ukuran (meter), arah hadap (radian, 0 = ke +z)
export type Bidang = { x: number; y: number; z: number; w: number; h: number; hadap?: number }

//kamera menghadap sebuah bidang (foto di dinding, layar proyektor), jaraknya dihitung supaya bidang itu pas di zona layar.
//turun & geser: kamera digeser sekian bagian dari jaraknya, supaya arahnya sedikit menyerong seperti bidikan orang
export function bidik({ x, y, z, w, h, hadap = 0 }: Bidang, [l, r, t, b]: Zona, fov: number, aspect: number, { turun = 0, geser = 0, dekat = 1 } = {}) {
    const lebar = Math.max(w / (r - l), (h / (b - t)) * aspect) / dekat, d = lebar / 2 / lebarPandang(fov, aspect)
    const c = Math.cos(hadap), s = Math.sin(hadap)
    const X = -((l + r) / 2 - 0.5) * lebar, Y = y + ((t + b) / 2 - 0.5) * (lebar / aspect)
    const pusat: [number, number, number] = [x + c * X, Y, z - s * X]
    const p: [number, number, number] = [pusat[0] + s * d + c * geser * d, Y - turun * d, pusat[2] + c * d - s * geser * d]
    return { p, l: pusat, fov }
}
