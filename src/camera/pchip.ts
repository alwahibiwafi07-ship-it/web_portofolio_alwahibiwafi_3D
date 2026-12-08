//interpolasi kubik monoton (fritsch-carlson / pchip)
//hasilnya mulus (turunan pertama menyambung) dan tidak pernah melewati nilai data,
//jadi tidak ada kamera "kebablasan" lalu balik lagi

function endSlope(h0: number, h1: number, d0: number, d1: number) {
    //rumus ujung tiga titik yang menjaga bentuk
    let m = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1)
    if (Math.sign(m) !== Math.sign(d0)) m = 0
    else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(m) > Math.abs(3 * d0)) m = 3 * d0
    return m
}

export class Pchip {
    readonly xs: Float64Array
    readonly ys: Float64Array
    readonly ms: Float64Array

    constructor(xs: readonly number[], ys: readonly number[]) {
        const n = xs.length
        this.xs = Float64Array.from(xs)
        this.ys = Float64Array.from(ys)
        this.ms = new Float64Array(n)
        if (n < 2) return
        const h: number[] = []
        const d: number[] = []
        for (let i = 0; i < n - 1; i++) {
            h.push(xs[i + 1] - xs[i])
            d.push((ys[i + 1] - ys[i]) / h[i])
        }
        if (n === 2) {
            this.ms[0] = this.ms[1] = d[0]
            return
        }
        for (let i = 1; i < n - 1; i++) {
            if (d[i - 1] * d[i] <= 0) this.ms[i] = 0
            else {
                const w1 = 2 * h[i] + h[i - 1]
                const w2 = h[i] + 2 * h[i - 1]
                this.ms[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
            }
        }
        this.ms[0] = endSlope(h[0], h[1], d[0], d[1])
        this.ms[n - 1] = endSlope(h[n - 2], h[n - 3], d[n - 2], d[n - 3])
    }

    at(x: number): number {
        const { xs, ys, ms } = this
        const n = xs.length
        if (n === 1) return ys[0]
        if (x <= xs[0]) return ys[0]
        if (x >= xs[n - 1]) return ys[n - 1]
        //cari segmen (biner)
        let lo = 0
        let hi = n - 1
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1
            if (xs[mid] <= x) lo = mid
            else hi = mid
        }
        const h = xs[hi] - xs[lo]
        const t = (x - xs[lo]) / h
        const t2 = t * t
        const t3 = t2 * t
        return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * h * ms[lo] + (-2 * t3 + 3 * t2) * ys[hi] + (t3 - t2) * h * ms[hi]
    }
}
