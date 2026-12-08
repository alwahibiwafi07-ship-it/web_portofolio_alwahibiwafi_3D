import { BackSide, Color, ShaderMaterial, Vector3 } from 'three'

//kubah langit prosedural: gradasi, matahari + glow, bintang berkelip, awan murah. tanpa tekstur
//vertex memakai matriks view tanpa translasi, jadi kubah selalu di tak hingga dan tidak bergantung far kamera

export const skyVertex = /* glsl */ `
    varying vec3 vDir;
    void main() {
        vDir = position;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
    }
`

export const skyFragment = /* glsl */ `
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uGround;
    uniform vec3 uFog;
    uniform vec3 uSunColor;
    uniform vec3 uSunDir;
    uniform vec3 uCloudColor;
    uniform float uSunSize;
    uniform float uGlow;
    uniform float uStars;
    uniform float uCloud;
    uniform float uClouds; // 1 = awan aktif (tier high)
    uniform float uTime;
    varying vec3 vDir;

    float hash13(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
    }
    float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
    }
    float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash12(i);
        float b = hash12(i + vec2(1.0, 0.0));
        float c = hash12(i + vec2(0.0, 1.0));
        float d = hash12(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm(vec2 p) {
        float s = 0.0;
        float a = 0.55;
        for (int i = 0; i < 3; i++) {
            s += a * vnoise(p);
            p = p * 2.03 + 11.7;
            a *= 0.5;
        }
        return s;
    }

    // satu lapis bintang di grid 3D pada bola
    vec3 starLayer(vec3 d, float scale, float density, float sizeMax) {
        vec3 p = d * scale;
        vec3 id = floor(p);
        vec3 f = fract(p) - 0.5;
        float h = hash13(id);
        if (h > density) return vec3(0.0);
        vec3 off = (vec3(hash13(id + 1.7), hash13(id + 5.3), hash13(id + 9.1)) - 0.5) * 0.6;
        float size = mix(0.05, sizeMax, hash13(id + 3.3));
        float s = smoothstep(size, 0.0, length(f - off));
        float tw = 0.6 + 0.4 * sin(uTime * (1.0 + h * 40.0) + h * 600.0);
        vec3 tint = mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.72, 0.95), hash13(id + 7.7));
        return tint * s * tw * (1.2 + 2.5 * hash13(id + 2.1));
    }

    void main() {
        vec3 d = normalize(vDir);
        float h = d.y;

        // gradasi langit; di garis cakrawala menyatu dengan warna kabut
        vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, smoothstep(0.0, 1.0, pow(h, 0.5)))
            : mix(uHorizon, uGround, smoothstep(0.0, 0.35, -h));
        col = mix(col, uFog, exp(-abs(h) * 7.0) * 0.75);

        float sd = max(dot(d, normalize(uSunDir)), 0.0);

        // bintang
        if (uStars > 0.01 && h > 0.0) {
            vec3 st = starLayer(d, 90.0, 0.09, 0.2) + starLayer(d, 170.0, 0.07, 0.16) * 0.8;
            float vis = smoothstep(0.02, 0.35, h) * uStars * (1.0 - min(1.0, pow(sd, 6.0) * 1.5));
            col += st * vis;
        }

        // awan murah (fbm di bidang proyeksi)
        if (uClouds > 0.5 && uCloud > 0.01 && h > 0.015) {
            vec2 cuv = d.xz / (h + 0.17) * 0.85 + vec2(uTime * 0.012, uTime * 0.004);
            float n = fbm(cuv * 1.35);
            float cov = smoothstep(0.52 - uCloud * 0.22, 0.82, n);
            float fade = smoothstep(0.015, 0.22, h);
            vec3 lit = uCloudColor * (0.45 + 0.55 * n) + uSunColor * pow(sd, 4.0) * 0.55;
            col = mix(col, lit, cov * fade * 0.8 * uCloud);
        }

        // matahari + glow
        float cs = cos(uSunSize);
        float disk = smoothstep(cos(uSunSize * 1.12), cs, sd) * step(0.0001, uSunSize);
        float glow = uGlow * (pow(sd, 56.0) * 0.9 + pow(sd, 9.0) * 0.28 + pow(sd, 2.0) * 0.07);
        col += uSunColor * (disk * 4.0 + glow);

        // dither tipis supaya tidak banding
        col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`

export type SkyUniforms = {
    uZenith: { value: Color }
    uHorizon: { value: Color }
    uGround: { value: Color }
    uFog: { value: Color }
    uSunColor: { value: Color }
    uSunDir: { value: Vector3 }
    uCloudColor: { value: Color }
    uSunSize: { value: number }
    uGlow: { value: number }
    uStars: { value: number }
    uCloud: { value: number }
    uClouds: { value: number }
    uTime: { value: number }
}

export function createSkyMaterial(): ShaderMaterial & { uniforms: SkyUniforms } {
    const uniforms: SkyUniforms = {
        uZenith: { value: new Color() },
        uHorizon: { value: new Color() },
        uGround: { value: new Color() },
        uFog: { value: new Color() },
        uSunColor: { value: new Color() },
        uSunDir: { value: new Vector3(0, 1, 0) },
        uCloudColor: { value: new Color() },
        uSunSize: { value: 0.03 },
        uGlow: { value: 0 },
        uStars: { value: 0 },
        uCloud: { value: 0 },
        uClouds: { value: 1 },
        uTime: { value: 0 },
    }
    const mat = new ShaderMaterial({
        uniforms: uniforms as unknown as Record<string, { value: unknown }>,
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        side: BackSide,
        depthTest: false,
        depthWrite: false,
        fog: false,
        toneMapped: false,
    })
    return mat as ShaderMaterial & { uniforms: SkyUniforms }
}
