import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three'
import { rig } from '../camera/rig'
import { SCREEN_COLOR } from './themes'

//tutupan layar penuh warna monitor saat kamera menembus layar (shader portal datang di CP3)
//segitiga besar langsung di ruang layar, jadi selalu menutup penuh apa pun kameranya
export default function Fade() {
    const mesh = useMemo(() => {
        const geo = new BufferGeometry()
        geo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
        const mat = new ShaderMaterial({
            uniforms: { uColor: { value: new Color(SCREEN_COLOR) }, uOpacity: { value: 0 } },
            vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
            fragmentShader: `
                uniform vec3 uColor;
                uniform float uOpacity;
                void main() {
                    gl_FragColor = vec4(uColor, uOpacity);
                    #include <colorspace_fragment>
                }
            `,
            transparent: true,
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
        })
        const m = new Mesh(geo, mat)
        m.frustumCulled = false
        m.renderOrder = 9999
        m.name = 'PortalFade'
        m.visible = false
        return { m, geo, mat }
    }, [])

    useEffect(
        () => () => {
            mesh.geo.dispose()
            mesh.mat.dispose()
        },
        [mesh],
    )

    useFrame(() => {
        const f = rig.pose.fade
        mesh.m.visible = f > 0.002
        mesh.mat.uniforms.uOpacity.value = f
    }, -1)

    return <primitive object={mesh.m} />
}
