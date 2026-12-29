import { Canvas } from '@react-three/fiber'
import { Line } from '@react-three/drei/core/Line.js'
import type { OrthographicCamera } from 'three'

export default function Wireframe({
  camera,
  vertices,
  redraw,
  ready,
}: {
  camera: OrthographicCamera
  vertices: [number, number, number][]
  redraw: React.RefObject<() => void>
  ready: (v: boolean) => void
}) {
  return (
    <Canvas
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      camera={camera}
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
      onCreated={(state) => {
        redraw.current = state.invalidate
        const canvas = state.gl.domElement
        canvas.addEventListener('webglcontextlost', () => ready(false))
        canvas.addEventListener('webglcontextrestored', () => {
          state.invalidate()
          ready(true)
        })
        ready(true)
      }}
    >
      <Line
        points={vertices}
        segments
        color="#92a4c1"
        lineWidth={1}
        transparent
        opacity={0.44}
        depthWrite={false}
      />
    </Canvas>
  )
}
