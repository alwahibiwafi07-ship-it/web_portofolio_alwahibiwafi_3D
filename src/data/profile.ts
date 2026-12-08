import data from './profile.json'
import { LAYERS, WORLDS, type LayerId, type WorldId } from '../scene/journey'

//satu-satunya sumber teks website. isi json hanya dari profil.md bagian 1-5,
//tabel "data tiap lapisan" di PROGRESS.md, dan assets/sumatra/SUMBER-FOTO.md
//data yang belum ada = null (jangan dikarang)

//satu lapisan menara stack: teknologi/isi utama + keterangan tambahan
export type LayerInfo = {
    text: string
    detail: string | null
}

export type ProjectLinks = {
    demo: string | null
    github: string | null
}

//gambar fasad lapisan frontend (public/textures/facade). illustration = bukan tangkapan layar asli
export type FacadeImage = {
    src: string //relatif terhadap BASE_URL
    alt: string
    kind: 'screenshot' | 'illustration'
}

//dipakai 3 dunia proyek dan kartu bot wa
export type Project = {
    title: string
    description: string | null
    period: string | null
    context: string | null
    problem: string
    solution: string
    solutionPoints: string[]
    result: string
    tech: string[]
    links: ProjectLinks
    live: boolean
    layers: Record<LayerId, LayerInfo>
    facade: FacadeImage[]
}

export type Contact = {
    id: string
    label: string
    text: string
    href: string
}

export type SkillGroup = {
    id: string
    label: string
    items: string[]
}

export type Experience = {
    id: string
    role: string
    org: string
    place: string | null
    period: string
    short: string | null
    points: string[]
}

export type Education = {
    id: string
    kind: string //bootcamp | sekolah
    name: string
    org: string | null
    place: string | null
    period: string | null
    detail: string | null
    short: string | null
}

//file null = belum ada, tampil "segera hadir"
export type Certificate = {
    title: string
    file: string | null
}

export type PhotoCredit = {
    file: string
    source: string
    url: string
    author: string
    license: string
}

export type Place = {
    name: string
    area: string
    photo: PhotoCredit
}

export type LayerMeta = {
    cmd: string
    name: string
    stage: string
}

//teks antarmuka (label, tombol), bukan data pribadi
export type UiText = {
    hero: { prompt: string; originPrefix: string; scrollHint: string }
    loader: { status: string }
    world: {
        buildLog: string
        problem: string
        solution: string
        result: string
        tech: string
        demo: string
        github: string
        live: string
        notLive: string
    }
    layers: Record<LayerId, LayerMeta>
    skills: { label: string; title: string; mostUsed: string }
    ai: { label: string }
    about: {
        label: string
        title: string
        experience: string
        education: string
        certificates: string
        languages: string
        soon: string
    }
    origin: { label: string; title: string; places: string; timeline: string }
    contact: { label: string; title: string; location: string }
    newTab: string
}

export type Profile = {
    identity: {
        name: string
        role: string
        headline: string
        summary: string
        summaryExample: string
        tagline: string
        coreStack: string
        location: string
        origin: string
        status: string
        openTo: string
        languages: { name: string; level: string }[]
    }
    seo: { title: string; description: string }
    contacts: Contact[]
    cv: string | null
    skills: {
        mostUsed: string[]
        featured: string[]
        groups: SkillGroup[]
    }
    worlds: Record<WorldId, Project>
    botWa: Project
    experience: Experience[]
    education: Education[]
    selfTaught: string
    certificates: Certificate[]
    origin: {
        hometown: string
        region: string
        places: Place[]
        timeline: string[]
    }
    ui: UiText
}

//anotasi tipe = json dicek saat tsc (kolom wajib hilang/salah tipe langsung error)
export const profile: Profile = data as Profile

export function getWorld(id: WorldId): Project {
    return profile.worlds[id]
}

//nomor dunia dua digit sesuai urutan perjalanan: 01, 02, 03
export function worldNumber(id: WorldId): string {
    return String(WORLDS.indexOf(id) + 1).padStart(2, '0')
}

export type LayerRow = LayerInfo & { id: LayerId; meta: LayerMeta }

//5 lapisan urut pembangunan (bawah ke atas), lengkap dengan label antarmuka
export function layerRows(p: Project): LayerRow[] {
    return LAYERS.map((id) => ({ id, ...p.layers[id], meta: profile.ui.layers[id] }))
}

export function contactById(id: string): Contact | null {
    return profile.contacts.find((c) => c.id === id) ?? null
}

export type TimelineItem = {
    id: string
    title: string
    place: string | null
    period: string | null
}

//timeline asal: id di origin.timeline dicari di pendidikan & pengalaman
export function timeline(): TimelineItem[] {
    const items: TimelineItem[] = []
    for (const id of profile.origin.timeline) {
        const edu = profile.education.find((e) => e.id === id)
        const job = profile.experience.find((e) => e.id === id)
        if (edu) items.push({ id, title: edu.short ?? edu.name, place: edu.place, period: edu.period })
        else if (job) items.push({ id, title: job.short ?? job.role, place: job.place, period: job.period })
        else if (import.meta.env.DEV) console.warn(`profile: id timeline "${id}" tidak ditemukan`)
    }
    return items
}

//kredit foto sumatra (wajib tampil di website, rencananya footer /cv)
export function photoCredits(): (PhotoCredit & { place: string })[] {
    return profile.origin.places.map((p) => ({ place: p.name, ...p.photo }))
}
