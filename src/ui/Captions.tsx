import { useCallback, type ReactNode } from 'react'
import {
    journey,
    useJourney,
    phaseAt,
    layerRange,
    LAYERS,
    WORLDS,
    WORLD_PHASES,
    type SegmentId,
    type WorldId,
} from '../scene/journey'
import { getWorld, layerRows, profile, timeline, worldNumber, type Project } from '../data/profile'
import { useReducedMotion } from './useReducedMotion'
import './fonts'
import './ui.css'

const { identity, ui } = profile
const TIMELINE = timeline()

//batas tiap lapisan dalam progres lokal dunia, dihitung sekali
const LAYER_RANGES = LAYERS.map((_, i) => layerRange(i))

//fase info dibagi dua supaya panel muat di layar laptop (tinggi ±768px):
//info1 = masalah + solusi, info2 = hasil + tech + tombol demo/github
const INFO_SPLIT = (WORLD_PHASES.info.start + WORLD_PHASES.info.end) / 2
const INFO2_MID = (INFO_SPLIT + WORLD_PHASES.info.end) / 2

//kartu bot wa tampil di paruh kedua lorong (bagian ai). samakan dengan scene kalau berubah
const TUNNEL_AI_FROM = 0.5

type WorldStep = 'arrive' | 'build' | 'info1' | 'info2' | 'depart'

function worldStep(local: number): WorldStep {
    const phase = phaseAt(local)
    if (phase !== 'info') return phase
    return local < INFO_SPLIT ? 'info1' : 'info2'
}

//jumlah lapisan yang sudah mulai / sudah selesai dibangun
const countStarted = (local: number) => LAYER_RANGES.reduce((n, r) => n + (local >= r.start ? 1 : 0), 0)
const countDone = (local: number) => LAYER_RANGES.reduce((n, r) => n + (local >= r.end ? 1 : 0), 0)

const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ')

//teks dengan `kode` → <code>
function Inline({ text }: { text: string }) {
    const parts = text.split('`')
    return <>{parts.map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>
}

//keyboard fokus ke tautan di panel yang sedang tersembunyi → bawa perjalanan ke panel itu
function useJump(id: SegmentId, local: number) {
    const reduced = useReducedMotion()
    return useCallback(() => journey.scrollToSegment(id, local, { immediate: reduced }), [id, local, reduced])
}

type CardProps = {
    on: boolean
    className?: string
    onHiddenFocus?: () => void
    children: ReactNode
}

//panel teks. semua panel selalu ada di DOM (seo + pembaca layar), yang tidak aktif cukup transparan
function Card({ on, className, onHiddenFocus, children }: CardProps) {
    return (
        <div className={cx('ui-card', className, on && 'is-on')} onFocus={on ? undefined : onHiddenFocus}>
            {children}
        </div>
    )
}

//label kecil gaya komentar kode, mis. "// 01 · Awak Punyo". hiasan, judul aslinya ada di heading
function Label({ children }: { children: ReactNode }) {
    return (
        <p className="ui-label" aria-hidden="true">
            <span className="ui-tok">{'//'}</span> {children}
        </p>
    )
}

//baris kecil mono: "Nov–Des 2026 · Dibuat di Dumbways ..." (nilai null dilewati)
function Meta({ items }: { items: (string | null)[] }) {
    const list = items.filter((t): t is string => !!t)
    if (!list.length) return null
    return (
        <p className="ui-meta">
            {list.map((t, i) => (
                <span key={t}>
                    {i > 0 && (
                        <span className="ui-tok" aria-hidden="true">
                            {' · '}
                        </span>
                    )}
                    {i > 0 && <span className="ui-sr">, </span>}
                    {t}
                </span>
            ))}
        </p>
    )
}

type Level = 3 | 4

function InfoBlock({ level, title, text, points = [] }: { level: Level; title: string; text: string; points?: string[] }) {
    const H = level === 3 ? 'h3' : 'h4'
    return (
        <div className="ui-block">
            <H className="ui-kicker">{title}</H>
            <p>
                <Inline text={text} />
            </p>
            {points.length > 0 && (
                <ul className="ui-points">
                    {points.map((t) => (
                        <li key={t}>
                            <Inline text={t} />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    )
}

function TechList({ level, title, items }: { level: Level; title: string; items: string[] }) {
    const H = level === 3 ? 'h3' : 'h4'
    return (
        <div className="ui-block">
            <H className="ui-kicker">{title}</H>
            <ul className="ui-chips">
                {items.map((t) => (
                    <li key={t}>{t}</li>
                ))}
            </ul>
        </div>
    )
}

//log pembangunan 5 lapisan. still = semua tampil ringkas tanpa animasi (kartu bot wa)
function BuildLog(props: { project: Project; started: number; done: number; level: Level; still?: boolean }) {
    const { project, started, done, level, still = false } = props
    const H = level === 3 ? 'h3' : 'h4'
    const rows = layerRows(project)
    return (
        <div className="ui-block">
            <div className="ui-log-head">
                <H className="ui-kicker">{ui.world.buildLog}</H>
                {!still && (
                    <span className="ui-count" aria-hidden="true">
                        {done}/{rows.length}
                    </span>
                )}
            </div>
            <ol className={cx('ui-layers', still && 'is-still')}>
                {rows.map((row, i) => (
                    <li
                        key={row.id}
                        className={cx('ui-layer', still || i < done ? 'is-done' : i < started ? 'is-building' : null)}
                    >
                        <p className="ui-layer-head">
                            <span className="ui-layer-cmd" aria-hidden="true">
                                <span className="ui-tok">&gt;</span> {row.meta.cmd}
                            </span>
                            <span className="ui-sr">{row.meta.name}: </span>
                            <span className="ui-layer-stage" aria-hidden="true">
                                {row.meta.stage}
                            </span>
                            {!still && <span className="ui-layer-mark" aria-hidden="true" />}
                        </p>
                        <p className="ui-layer-text">
                            <Inline text={row.text} />
                        </p>
                        {row.detail && <p className="ui-layer-detail">{row.detail}</p>}
                    </li>
                ))}
            </ol>
        </div>
    )
}

function ExtLink({ href, label, context, className }: { href: string; label: string; context: string; className: string }) {
    return (
        <a className={className} href={href} target="_blank" rel="noopener noreferrer">
            {label}
            <span className="ui-sr">
                {' '}
                {context} {ui.newTab}
            </span>
            <span className="ui-btn-arrow" aria-hidden="true" />
        </a>
    )
}

//status deploy + tombol, tombol hanya kalau tautannya ada
function Actions({ project: p }: { project: Project }) {
    return (
        <div className="ui-actions">
            <span className={cx('ui-status', p.live && 'is-live')}>{p.live ? ui.world.live : ui.world.notLive}</span>
            {p.links.demo && <ExtLink className="ui-btn is-primary" href={p.links.demo} label={ui.world.demo} context={p.title} />}
            {p.links.github && <ExtLink className="ui-btn" href={p.links.github} label={ui.world.github} context={p.title} />}
        </div>
    )
}

function Hero() {
    const on = useJourney((s) => s.segment === 'hero')
    return (
        <section id="cap-hero" className="ui-sec ui-hero" aria-labelledby="cap-hero-title">
            <Card on={on}>
                <p className="ui-label" aria-hidden="true">
                    {ui.hero.prompt}
                </p>
                <h1 id="cap-hero-title" className="ui-name">
                    {identity.name}
                </h1>
                <p className="ui-role">{identity.role}</p>
                <Meta items={[identity.location, `${ui.hero.originPrefix} ${identity.origin}`]} />
                <p className="ui-lead">{identity.summary}</p>
                <p className="ui-hint">
                    {ui.hero.scrollHint}
                    <span className="ui-hint-arrow" aria-hidden="true" />
                </p>
            </Card>
        </section>
    )
}

//satu dunia: kepala terminal (arrive/build/info), log lapisan (build), info 1 & 2 (info)
function World({ id }: { id: WorldId }) {
    const p = getWorld(id)
    const step = useJourney((s) => (s.segment === id ? worldStep(s.local) : null))
    const started = useJourney((s) => (s.segment === id ? countStarted(s.local) : 0))
    const done = useJourney((s) => (s.segment === id ? countDone(s.local) : 0))
    const jumpInfo = useJump(id, INFO2_MID)
    const on = step !== null && step !== 'depart'
    const titleId = `cap-${id}-title`
    return (
        <section id={`cap-${id}`} className="ui-sec ui-world" aria-labelledby={titleId}>
            <Card on={on} className="ui-head">
                <Label>
                    {worldNumber(id)} <span className="ui-tok">·</span> {p.title}
                </Label>
                <h2 id={titleId} className="ui-title">
                    {p.title}
                </h2>
                {p.description && <p className="ui-desc">{p.description}</p>}
                <Meta items={[p.period, p.context]} />
            </Card>
            <div className="ui-stage">
                <Card on={step === 'build'} className="ui-part">
                    <BuildLog project={p} started={started} done={done} level={3} />
                </Card>
                <Card on={step === 'info1'} className="ui-part">
                    <InfoBlock level={3} title={ui.world.problem} text={p.problem} />
                    <InfoBlock level={3} title={ui.world.solution} text={p.solution} points={p.solutionPoints} />
                </Card>
                <Card on={step === 'info2'} className="ui-part" onHiddenFocus={jumpInfo}>
                    <InfoBlock level={3} title={ui.world.result} text={p.result} />
                    <TechList level={3} title={ui.world.tech} items={p.tech} />
                    <Actions project={p} />
                </Card>
            </div>
        </section>
    )
}

//lorong: paruh pertama daftar skill, paruh kedua kartu bot wa (bagian ai)
function Tunnel() {
    const part = useJourney((s) => (s.segment === 'tunnel' ? (s.local < TUNNEL_AI_FROM ? 'skills' : 'ai') : null))
    const bot = profile.botWa
    return (
        <section id="cap-tunnel" className="ui-sec" aria-labelledby="cap-tunnel-title">
            <div className="ui-stage">
                <Card on={part === 'skills'} className="ui-part">
                    <Label>{ui.skills.label}</Label>
                    <h2 id="cap-tunnel-title" className="ui-title">
                        {ui.skills.title}
                    </h2>
                    <div className="ui-block">
                        <h3 className="ui-kicker">{ui.skills.mostUsed}</h3>
                        <ul className="ui-chips is-lg">
                            {profile.skills.mostUsed.map((t) => (
                                <li key={t}>{t}</li>
                            ))}
                        </ul>
                    </div>
                    <dl className="ui-groups">
                        {profile.skills.groups.map((g) => (
                            <div key={g.id} className="ui-group">
                                <dt>{g.label}</dt>
                                <dd>
                                    <ul className="ui-inline">
                                        {g.items.map((t) => (
                                            <li key={t}>{t}</li>
                                        ))}
                                    </ul>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </Card>
                <Card on={part === 'ai'} className="ui-part">
                    <Label>{ui.ai.label}</Label>
                    <h3 className="ui-title is-sm">{bot.title}</h3>
                    <div className="ui-blocks">
                        <InfoBlock level={4} title={ui.world.problem} text={bot.problem} />
                        <InfoBlock level={4} title={ui.world.solution} text={bot.solution} points={bot.solutionPoints} />
                        <InfoBlock level={4} title={ui.world.result} text={bot.result} />
                        <BuildLog project={bot} started={LAYERS.length} done={LAYERS.length} level={4} still />
                    </div>
                </Card>
            </div>
        </section>
    )
}

function About() {
    const on = useJourney((s) => s.segment === 'about')
    const jump = useJump('about', 0.5)
    //sekolah tampil di timeline asal, di sini cukup bootcamp
    const courses = profile.education.filter((e) => e.kind !== 'sekolah')
    return (
        <section id="cap-about" className="ui-sec" aria-labelledby="cap-about-title">
            <Card on={on} onHiddenFocus={jump}>
                <Label>{ui.about.label}</Label>
                <h2 id="cap-about-title" className="ui-title">
                    {ui.about.title}
                </h2>
                <p className="ui-lead">{identity.status}</p>
                <div className="ui-blocks">
                    <div className="ui-block">
                        <h3 className="ui-kicker">{ui.about.experience}</h3>
                        {profile.experience.map((e) => (
                            <div key={e.id} className="ui-entry">
                                <p className="ui-entry-title">{e.role}</p>
                                <Meta items={[e.org, e.place, e.period]} />
                                <ul className="ui-points">
                                    {e.points.map((t) => (
                                        <li key={t}>{t}</li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <div className="ui-block">
                        <h3 className="ui-kicker">{ui.about.education}</h3>
                        {courses.map((e) => (
                            <div key={e.id} className="ui-entry">
                                <p className="ui-entry-title">{e.name}</p>
                                <Meta items={[e.org, e.place, e.period]} />
                                {e.detail && <p className="ui-entry-text">{e.detail}</p>}
                            </div>
                        ))}
                        <p className="ui-entry-text">{profile.selfTaught}</p>
                    </div>
                    <div className="ui-block">
                        <h3 className="ui-kicker">{ui.about.certificates}</h3>
                        <ul className="ui-certs">
                            {profile.certificates.map((c) => (
                                <li key={c.title}>
                                    {c.file ? (
                                        <a className="ui-cert-link" href={`${import.meta.env.BASE_URL}certificates/${c.file}`} target="_blank" rel="noopener noreferrer">
                                            {c.title}
                                            <span className="ui-sr"> {ui.newTab}</span>
                                        </a>
                                    ) : (
                                        <>
                                            {c.title}
                                            <span className="ui-soon">{ui.about.soon}</span>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="ui-block">
                        <h3 className="ui-kicker">{ui.about.languages}</h3>
                        <ul className="ui-inline">
                            {identity.languages.map((l) => (
                                <li key={l.name}>
                                    {l.name} <span className="ui-muted">({l.level})</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </Card>
        </section>
    )
}

function Origin() {
    const on = useJourney((s) => s.segment === 'origin')
    return (
        <section id="cap-origin" className="ui-sec" aria-labelledby="cap-origin-title">
            <Card on={on}>
                <Label>{ui.origin.label}</Label>
                <h2 id="cap-origin-title" className="ui-title">
                    {ui.origin.title}
                </h2>
                <p className="ui-lead">{identity.headline}</p>
                <div className="ui-blocks">
                    <div className="ui-block">
                        <h3 className="ui-kicker">
                            {ui.origin.places} {profile.origin.region}
                        </h3>
                        <ul className="ui-places">
                            {profile.origin.places.map((pl) => (
                                <li key={pl.name}>
                                    {pl.name} <span className="ui-muted">{pl.area}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="ui-block">
                        <h3 className="ui-kicker">{ui.origin.timeline}</h3>
                        <ol className="ui-timeline">
                            {TIMELINE.map((t) => (
                                <li key={t.id}>
                                    <p className="ui-entry-title">{t.title}</p>
                                    <Meta items={[t.place, t.period]} />
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>
            </Card>
        </section>
    )
}

function Contact() {
    const on = useJourney((s) => s.segment === 'contact')
    const jump = useJump('contact', 0.5)
    return (
        <section id="cap-contact" className="ui-sec ui-low" aria-labelledby="cap-contact-title">
            <Card on={on} onHiddenFocus={jump}>
                <Label>{ui.contact.label}</Label>
                <h2 id="cap-contact-title" className="ui-title">
                    {ui.contact.title}
                </h2>
                <p className="ui-lead">{identity.openTo}</p>
                <ul className="ui-links">
                    {profile.contacts.map((c) => {
                        const external = !c.href.startsWith('mailto:')
                        return (
                            <li key={c.id}>
                                <a
                                    className="ui-link"
                                    href={c.href}
                                    target={external ? '_blank' : undefined}
                                    rel={external ? 'noopener noreferrer' : undefined}
                                >
                                    <span className="ui-link-key">{c.label}</span>{' '}
                                    <span className="ui-link-val">{c.text}</span>
                                    {external && <span className="ui-sr"> {ui.newTab}</span>}
                                </a>
                            </li>
                        )
                    })}
                </ul>
                <Meta items={[`${ui.contact.location}: ${identity.location}`]} />
            </Card>
        </section>
    )
}

//overlay teks perjalanan. position fixed + pointer-events none (scroll roda tetap jalan),
//hanya tautan di panel aktif yang bisa diklik
export default function Captions() {
    return (
        <main id="isi" className="ui-captions">
            <Hero />
            {WORLDS.map((id) => (
                <World key={id} id={id} />
            ))}
            <Tunnel />
            <About />
            <Origin />
            <Contact />
        </main>
    )
}
