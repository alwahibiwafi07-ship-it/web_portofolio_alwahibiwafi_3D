import { AdditiveBlending, Color, ShaderMaterial, Vector3 } from 'three'

//partikel GPU: 1 draw call per sistem. posisi dihitung di vertex shader, dibungkus (mod) di kotak yang mengikuti kamera
//jadi medan partikel tidak pernah habis dan tidak ada popping

export const particleVertex = /* glsl */ `
    attribute vec4 aSeed;
    uniform float uTime;
    uniform vec3 uBox;
    uniform vec3 uCenter;
    uniform vec3 uVel;
    uniform float uWobble;
    uniform float uSize;
    uniform float uPx;
    uniform float uBlink;
    uniform float uOpacity;
    varying vec4 vSeed;
    varying float vAlpha;

    void main() {
        vec3 hb = uBox * 0.5;
        float t = uTime;
        // ayunan acak per partikel
        vec3 sway = vec3(
            sin(t * (0.3 + aSeed.w * 0.5) + aSeed.x * 40.0),
            sin(t * (0.25 + aSeed.x * 0.5) + aSeed.y * 40.0),
            sin(t * (0.35 + aSeed.y * 0.5) + aSeed.z * 40.0)
        ) * uWobble;
        vec3 p = aSeed.xyz * uBox + uVel * t + sway;
        vec3 rel = mod(p - uCenter + hb, uBox) - hb;
        vec3 world = uCenter + rel;

        vec4 mv = viewMatrix * vec4(world, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(-mv.z, 0.001);
        gl_PointSize = clamp(uSize * (0.6 + aSeed.w * 0.8) * uPx / dist, 1.5, 56.0);

        // pudar di tepi kotak, dekat kamera, dan berkedip
        vec3 e = abs(rel) / hb;
        float edge = 1.0 - smoothstep(0.7, 1.0, max(e.x, max(e.y, e.z)));
        float near = smoothstep(0.6, 5.0, dist);
        float blink = mix(1.0, 0.5 + 0.5 * sin(t * (1.0 + aSeed.x * 3.0) + aSeed.w * 80.0), uBlink);
        vAlpha = edge * near * blink * uOpacity;
        vSeed = aSeed;
    }
`

export const particleFragment = /* glsl */ `
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uGlow;
    uniform float uShape; // 0 = bulat lembut, 1 = kotak piksel
    varying vec4 vSeed;
    varying float vAlpha;

    void main() {
        if (vAlpha < 0.003) discard;
        vec2 c = gl_PointCoord - 0.5;
        float a;
        if (uShape > 0.5) {
            // kotak dengan lubang kecil di tengah, kesan huruf/bit
            vec2 q = abs(c);
            a = step(max(q.x, q.y), 0.42) * (0.55 + 0.45 * step(0.12, max(q.x, q.y)));
        } else {
            float d = length(c) * 2.0;
            a = pow(max(1.0 - d, 0.0), 1.6);
        }
        vec3 col = mix(uColorA, uColorB, vSeed.w) * uGlow;
        gl_FragColor = vec4(col, a * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`

export type ParticleUniforms = {
    uTime: { value: number }
    uBox: { value: Vector3 }
    uCenter: { value: Vector3 }
    uVel: { value: Vector3 }
    uWobble: { value: number }
    uSize: { value: number }
    uPx: { value: number }
    uBlink: { value: number }
    uOpacity: { value: number }
    uColorA: { value: Color }
    uColorB: { value: Color }
    uGlow: { value: number }
    uShape: { value: number }
}

export function createParticleMaterial(): ShaderMaterial & { uniforms: ParticleUniforms } {
    const uniforms: ParticleUniforms = {
        uTime: { value: 0 },
        uBox: { value: new Vector3(100, 60, 100) },
        uCenter: { value: new Vector3() },
        uVel: { value: new Vector3() },
        uWobble: { value: 1 },
        uSize: { value: 0.15 },
        uPx: { value: 800 },
        uBlink: { value: 0 },
        uOpacity: { value: 1 },
        uColorA: { value: new Color('#ffffff') },
        uColorB: { value: new Color('#ffffff') },
        uGlow: { value: 1 },
        uShape: { value: 0 },
    }
    const mat = new ShaderMaterial({
        uniforms: uniforms as unknown as Record<string, { value: unknown }>,
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        fog: false,
        toneMapped: false,
    })
    return mat as ShaderMaterial & { uniforms: ParticleUniforms }
}
