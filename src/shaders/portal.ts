//shader efek portal + kilatan untuk postprocessing (Effect). uniform diisi PortalEffect dari vfxState

export const portalFragment = /* glsl */ `
    uniform float uPortal;
    uniform float uFlash;
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec3 uFlashColor;
    uniform vec3 uPortalColor;

    float pHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
    }

    float pBlock(float p) {
        // ukuran blok piksel (px layar): 1 = normal, membesar saat portal naik
        return mix(1.0, 56.0, smoothstep(0.0, 0.8, p));
    }

    void mainUv(inout vec2 uv) {
        if (uPortal < 0.001) return;
        float p = uPortal;
        float blk = pBlock(p);
        vec2 cell = floor(uv * uRes / blk);
        vec2 cuv = (cell + 0.5) * blk / uRes;
        float h = pHash(cell + 17.0);
        // piksel berhamburan keluar dari pusat: ambil warna dari arah pusat, jadi isi terlihat terlempar keluar
        vec2 dir = normalize(cuv - 0.5 + vec2(1e-4));
        float sc = smoothstep(0.3, 1.0, p);
        vec2 off = dir * sc * sc * (0.04 + 0.45 * h) * vec2(uRes.y / uRes.x, 1.0);
        cuv = clamp(cuv - off, vec2(0.001), vec2(0.999));
        uv = mix(uv, cuv, smoothstep(0.0, 0.12, p));
    }

    void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb;
        float p = uPortal;
        if (p > 0.001) {
            float blk = pBlock(p);
            vec2 frag = gl_FragCoord.xy;
            vec2 cell = floor(frag / blk);
            vec2 f = fract(frag / blk);
            float h = pHash(cell + 3.1);

            // huruf kode: bitmap 3x5 acak per sel, berkedip
            vec2 g = floor(f * vec2(3.0, 5.0));
            float bit = step(0.5, pHash(cell * 1.7 + g + floor(uTime * 7.0 * (0.4 + h))));
            float box = step(0.12, f.x) * step(f.x, 0.88) * step(0.08, f.y) * step(f.y, 0.92);
            float glyph = bit * box * smoothstep(0.12, 0.5, p) * step(7.0, blk);
            vec3 code = mix(vec3(0.25, 1.0, 0.75), vec3(0.35, 0.8, 1.0), h);
            float lum = dot(c, vec3(0.299, 0.587, 0.114));
            c = mix(c, code * (0.9 + lum * 2.0), glyph * 0.9 * (1.0 - smoothstep(0.82, 1.0, p)));

            // melebur ke warna layar monitor
            float n = pHash(cell + 91.7);
            float dis = smoothstep(0.5, 1.0, p);
            c = mix(c, uPortalColor, smoothstep(n - 0.12, n + 0.12, dis * 1.25 - 0.12));
        }
        if (uFlash > 0.001) {
            c = mix(c, uFlashColor, uFlash * 0.55) + uFlashColor * uFlash * 1.8;
        }
        outputColor = vec4(c, inputColor.a);
    }
`
