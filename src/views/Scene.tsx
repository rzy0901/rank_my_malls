import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Matrix4, OrthographicCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { clamp, pack, separate3D, type Pt, type XYZ } from '../lib/layout'
import { type Dimension, type PointMall } from '../lib/model'
import { measure, type Plot, type Space, type PlotBuilder, wordSize } from './geometry'
import { Layer, type LayerProps } from './Layer'

type Segment = [XYZ, XYZ]
const point = (x: number, y: number, z: number) => ({ x, y, z })
const wire: Segment[] = []
for (let i = -50; i <= 50; i += 10) {
  wire.push(
    [point(i, -50, -50), point(i, -50, 50)],
    [point(-50, -50, i), point(50, -50, i)],
    [point(-50, i, -50), point(50, i, -50)],
    [point(i, -50, -50), point(i, 50, -50)],
    [point(-50, i, -50), point(-50, i, 50)],
    [point(-50, -50, i), point(-50, 50, i)],
  )
}
wire.push(
  [point(50, 50, 50), point(50, -50, 50)],
  [point(50, 50, 50), point(-50, 50, 50)],
  [point(50, 50, 50), point(50, 50, -50)],
)
const vertices = wire.flat(1).map((p): [number, number, number] => [p.x, p.y, p.z])
const axis: Segment[] = [
  [point(-60, 0, 0), point(60, 0, 0)],
  [point(0, -60, 0), point(0, 60, 0)],
  [point(0, 0, -60), point(0, 0, 60)],
]
const directions = { iso: [1, 0.78, 1.25], top: [0, 1, 0.0001], front: [0, 0, 1] }
export type View = keyof typeof directions
export type Actions = { look: (v: View) => void; zoom: (k: number) => void }
const scale = ({ w, h }: Space) => Math.min(w / 166, h / 175)
function cameraMatrix(camera: OrthographicCamera) {
  camera.updateMatrixWorld()
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
}
function spacePoints(malls: PointMall[], dims: Dimension[]) {
  const truth = malls.map((m) =>
    point(m.score[dims[0].id] - 50, m.score[dims[1].id] - 50, m.score[dims[2].id] - 50),
  )
  return { truth, positions: separate3D(truth) }
}
function project(
  matrix: Matrix4,
  s: Space,
  malls: PointMall[],
  dims: Dimension[],
  webgl: boolean,
  { truth, positions }: ReturnType<typeof spacePoints>,
): Plot {
  const { w, h } = s
  const toScreen = (p: XYZ) => {
    const t = new Vector3(p.x, p.y, p.z).applyMatrix4(matrix)
    return { x: ((t.x + 1) * w) / 2, y: ((1 - t.y) * h) / 2 }
  }
  const projectLine = ([a, b]: Segment): [Pt, Pt] => [toScreen(a), toScreen(b)]
  const anchors = malls.map((mall, i) => {
    const p = truth[i]
    return {
      mall,
      ...toScreen(positions[i]),
      raw: toScreen(p),
      foot: toScreen({ ...p, y: -50 }),
      guides: [
        { ...p, x: -50 },
        { ...p, y: -50 },
        { ...p, z: -50 },
      ].map(toScreen),
    }
  })
  const font = measure(s).small ? 15 : 21
  const words = dims.flatMap((d) => [d.low, d.high])
  const projected = axis.map(projectLine)
  const ends = pack(
    projected.flat(1).map(({ x, y }, i) => {
      const dx = x - w / 2,
        dy = y - h / 2,
        len = Math.hypot(dx, dy)
      const offset = font * 0.75 + (Math.abs(dx / Math.max(len, 1)) * wordSize(words[i], font)) / 2
      return {
        id: String(i),
        w: Math.min(w * 0.23, wordSize(words[i], font) * 1.1 + 6),
        h: font * 1.58,
        x: x + (dx * offset) / Math.max(len, 1),
        y: y + (dy * offset) / Math.max(len, 1),
      }
    }),
    w,
    h,
    [],
    undefined,
    3,
  ).map((e) => ({ ...e, word: words[Number(e.id)] }))
  return { anchors, grid: webgl ? [] : wire.map(projectLine), ends, axis: projected, scaleX: 1, scaleY: 1 }
}
function supportsWebGL() {
  try {
    const context = document.createElement('canvas').getContext('webgl2')
    if (!context) return false
    context.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}
export default function Scene(
  props: Omit<LayerProps, 'plot'> & {
    malls: PointMall[]
    surface: HTMLElement
    actions: React.RefObject<Actions | null>
    capture: React.RefObject<PlotBuilder | null>
    onZoom: (zoom: number) => void
  },
) {
  const { space: s, surface, actions, onZoom, malls, dims } = props
  const [webgl, ready] = useState(false)
  const [Wireframe, setWireframe] = useState<typeof import('./Wireframe').default>()
  useEffect(() => {
    let live = true
    if (supportsWebGL()) {
      // Keep the three-dimensional SVG projection fully usable on slow networks.
      import('./Wireframe')
        .then((mod) => {
          if (live) setWireframe(() => mod.default)
        })
        .catch(() => ready(false))
    }
    return () => {
      live = false
    }
  }, [])
  const [cam] = useState(() => {
    const c = new OrthographicCamera(-s.w / 2, s.w / 2, s.h / 2, -s.h / 2, 0.1, 2000)
    c.position.set(...(directions.iso as [number, number, number])).setLength(320)
    c.lookAt(0, 0, 0)
    c.zoom = scale(s)
    c.updateProjectionMatrix()
    return Object.assign(c, { manual: true })
  })
  const [matrix, setMatrix] = useState(() => cameraMatrix(cam))
  const redraw = useRef<() => void>(() => {})
  const update = useCallback(() => {
    setMatrix(cameraMatrix(cam))
    onZoom(cam.zoom / scale(s))
    redraw.current()
  }, [cam, s, onZoom])
  useLayoutEffect(() => {
    const k = cam.zoom / scale({ w: cam.right * 2, h: cam.top * 2 })
    cam.left = -s.w / 2
    cam.right = s.w / 2
    cam.top = s.h / 2
    cam.bottom = -s.h / 2
    cam.zoom = scale(s) * k
    cam.updateProjectionMatrix()
    actions.current = {
      look(v) {
        cam.position.set(...(directions[v] as [number, number, number])).setLength(320)
        cam.lookAt(0, 0, 0)
        cam.zoom = scale(s)
        cam.updateProjectionMatrix()
        update()
      },
      zoom(k) {
        cam.zoom = scale(s) * clamp(k, 0.55, 4)
        cam.updateProjectionMatrix()
        update()
      },
    }
    update()
    return () => {
      actions.current = null
    }
  }, [cam, s, actions, update])
  useLayoutEffect(() => {
    const controls = new OrbitControls(cam, surface)
    controls.enablePan = false
    controls.minZoom = scale(s) * 0.55
    controls.maxZoom = scale(s) * 4
    controls.addEventListener('change', update)
    return () => {
      controls.dispose()
    }
  }, [cam, surface, s, update])
  const points = useMemo(() => spacePoints(malls, dims), [malls, dims])
  const plot = useMemo(
    () => project(matrix, s, malls, dims, webgl, points),
    [matrix, s, malls, dims, webgl, points],
  )
  useLayoutEffect(() => {
    const { capture } = props
    capture.current = (out) => {
      const ratio = scale(out) / scale(s)
      const next = new Matrix4().makeScale((ratio * s.w) / out.w, (ratio * s.h) / out.h, 1).multiply(matrix)
      return project(next, out, malls, dims, false, points)
    }
    return () => {
      capture.current = null
    }
  }, [props.capture, matrix, s, malls, dims, points])
  return (
    <>
      {Wireframe && <Wireframe camera={cam} vertices={vertices} redraw={redraw} ready={ready} />}
      <Layer {...props} plot={plot} />
    </>
  )
}
