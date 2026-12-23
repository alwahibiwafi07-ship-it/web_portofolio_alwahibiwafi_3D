//monogram AW dari logo milik pengguna, sama dengan website profesional
export const JALUR =
    'M322 33L543 475L759.5 42L824.5 42L543 605L322 163L101 605L36 605Z' +
    'M555 42L771.5 475L988 42L1053 42L771.5 605L490 42Z' +
    'M146.1 384.8L378 384.8L398.1 442L117.5 442Z'

export function Logo({ className }: { className?: string }) {
    return (
        <svg viewBox="36 33 1017 572" width="1017" height="572" aria-hidden="true" fill="currentColor" className={className}>
            <path d={JALUR} />
        </svg>
    )
}
