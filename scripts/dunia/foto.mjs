//foto untuk dinding kamar: sertifikat, foto profil (sama dengan situs profesional), dan 5 tempat ikonik (lisensi di assets/sumatra/SUMBER-FOTO.md)
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { AKAR, PUBLIK } from './alat.mjs'

const O = path.join(PUBLIK, 'dunia/foto'), A = path.join(AKAR, 'assets/sumatra')
fs.mkdirSync(O, { recursive: true })
const tulis = async (s, nama) => console.log(nama, ((await s.webp({ quality: 80 }).toFile(path.join(O, nama + '.webp'))).size / 1024).toFixed(0) + ' KB')
await Promise.all([
    tulis(sharp(path.join(PUBLIK, 'certificates/sertifikat-bootcamp-dumbways.jpg')).resize(1100), 'sertifikat'),
    tulis(sharp(path.join(AKAR, '../Website Profesional Alwahibi wafi/public/images/foto-profil-880.webp')).resize(560), 'profil'),
    ...Object.entries({ jam: 'jam-gadang', ngarai: 'ngarai-sianok', pagaruyung: 'istana-pagaruyung', singkarak: 'danau-singkarak', masjid: 'masjid-agung-solok' }).map(([n, f]) => tulis(sharp(path.join(A, f + '.jpg')).resize(480, 480, { fit: 'cover', position: 'attention' }), n)),
])
