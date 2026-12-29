//tampilan asli kedua proyek untuk layar di dalam dunia 3d, sumbernya sama dengan situs profesional
//-k = tekstur ringan untuk HP, -hd = ukuran penuh, dipakai HP saat gambarnya dibuka selebar layar
//pakai: node scripts/dunia/layar.mjs
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { AKAR, PUBLIK } from './alat.mjs'

const A = path.join(AKAR, '../Website Profesional Alwahibi wafi/assets/proyek'), O = path.join(PUBLIK, 'dunia/layar')
fs.mkdirSync(O, { recursive: true })
const tulis = async (s, nama, quality) => console.log(nama, ((await s.webp({ quality, smartSubsample: true, effort: 6 }).toFile(path.join(O, nama + '.webp'))).size / 1024).toFixed(0) + ' KB')

await Promise.all([
    //kasir: aslinya 2880 x 1800
    ...['02', '04', '07', '10'].flatMap((n) => [
        tulis(sharp(path.join(A, `awak-${n}.jpg`)).resize(2048, 1280, { kernel: 'lanczos3' }).sharpen({ sigma: 0.5, m1: 0.6, m2: 1.2 }), `awak-${n}`, 86),
        tulis(sharp(path.join(A, `awak-${n}.jpg`)).resize(1280, 800, { kernel: 'lanczos3' }).sharpen({ sigma: 0.5, m1: 0.6, m2: 1.2 }), `awak-${n}-k`, 82),
        tulis(sharp(path.join(A, `awak-${n}.jpg`)), `awak-${n}-hd`, 84),
    ]),
    //routinely: aslinya hanya 520 x 970, dibesarkan pelan-pelan supaya huruf tetap tegas saat didekati
    ...['02', '03', '04'].flatMap((n) => [
        tulis(sharp(path.join(A, `routinely-${n}.jpg`)).resize(1040, 1940, { kernel: 'lanczos3' }).sharpen({ sigma: 1, m1: 0.8, m2: 2 }), `routinely-${n}`, 82),
        tulis(sharp(path.join(A, `routinely-${n}.jpg`)).resize(780, 1455, { kernel: 'lanczos3' }).sharpen({ sigma: 0.8, m1: 0.8, m2: 1.8 }), `routinely-${n}-k`, 80),
    ]),
])
