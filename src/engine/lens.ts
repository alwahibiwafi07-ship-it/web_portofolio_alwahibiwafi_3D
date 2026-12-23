//layar tegak (HP): sudut pandang dilebarkan supaya isi gambar tetap muat. fov dalam derajat, tegak lurus
export const lens = (fov: number, aspect: number) => {
    const lebar = aspect < 1.25 ? Math.min(1.75, (1.25 / aspect) ** 0.6) : 1
    return (Math.atan(Math.tan((fov * Math.PI) / 360) * lebar) * 360) / Math.PI
}

//setengah lebar pandangan per meter jarak
export const lebarPandang = (fov: number, aspect: number) => Math.tan((lens(fov, aspect) * Math.PI) / 360) * aspect
