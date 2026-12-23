import type { WebGLRenderer } from 'three'

//menyusun shader adalah pekerjaan terlama saat membuka halaman.
//di sini gambar() dijalankan tanpa benar-benar menggambar: semua shader yang dipakainya mulai disusun bersamaan,
//jadi kartu grafis mengerjakannya paralel dan halaman tidak tertahan
export async function susun(gl: WebGLRenderer, gambar: () => void) {
    const asli = gl.render
    gl.render = (s, c) => void gl.compile(s, c)
    try {
        gambar()
    } finally {
        gl.render = asli
    }
    const belum = () => gl.info.programs?.some((p) => !(p as unknown as { isReady(): boolean }).isReady())
    while (belum()) await new Promise((r) => setTimeout(r, 12))
}
