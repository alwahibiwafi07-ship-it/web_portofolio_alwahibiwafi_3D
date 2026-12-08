//keadaan efek yang bisa diisi dari luar (timeline GSAP, CameraRig, dll). dibaca PortalEffect tiap frame

export const vfxState = {
    portal: 0, //0..1 layar membesar, piksel & huruf kode berhamburan
    flash: 0, //0..1 kilatan putih/warna
    flashColor: '#ffffff',
    portalColor: '#1b2a4a', //warna layar monitor tempat piksel melebur
}

//kilatan otomatis: naik cepat lalu turun halus (dipanggil tickVfx tiap frame oleh PostFX)
const auto = { t0: -1, dur: 0.6, peak: 1 }

export function triggerFlash(color = '#ffffff', dur = 0.6, peak = 1) {
    vfxState.flashColor = color
    auto.t0 = performance.now() / 1000
    auto.dur = dur
    auto.peak = peak
}

export function tickVfx() {
    if (auto.t0 < 0) return
    const k = (performance.now() / 1000 - auto.t0) / auto.dur
    if (k >= 1) {
        auto.t0 = -1
        vfxState.flash = 0
        return
    }
    //naik 15% pertama, lalu turun
    const v = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85
    vfxState.flash = auto.peak * v * v * (3 - 2 * v)
}
