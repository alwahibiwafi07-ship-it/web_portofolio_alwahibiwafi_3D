import { Canvas } from '@react-three/fiber'
import ScrollDriver from './camera/ScrollDriver'
import Experience from './scene/Experience'
import CanvasBoundary from './scene/CanvasBoundary'
import Lights from './vfx/Lights'
import { Captions, Loader } from './ui'

export default function App() {
    return (
        <>
            <ScrollDriver />
            <CanvasBoundary>
                <Canvas
                    className="stage"
                    shadows="percentage"
                    dpr={[1, 2]}
                    camera={{ fov: 40, near: 0.01, far: 50, position: [-0.3, 1.8, 3.1] }}
                    onCreated={({ gl }) => {
                        gl.toneMappingExposure = 1.15
                    }}
                >
                    <color attach="background" args={['#0a1120']} />
                    <Experience room={<Lights />} />
                </Canvas>
            </CanvasBoundary>
            <Captions />
            <Loader />
        </>
    )
}
