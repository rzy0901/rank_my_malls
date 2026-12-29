import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react'
import { Maximize, Minimize, Minus, Plus, Scan, Hand, Rotate3D } from 'lucide-react'
import { type Dimension, type PointMall, type Scores, limit, tiers, colors } from '../lib/model'
import { type Pt, clamp } from '../lib/layout'
import { initial, plane, measure, type Frame, type Space, type PlotBuilder } from './geometry'
import { Layer } from './Layer'
import type { Actions, View } from './Scene'
const Scene = lazy(() => import('./Scene'))
type Drag = {
  start: Pt
  frame: Frame
  mall?: PointMall
  origin?: Pt
  offset?: Pt
  lastScores?: Pt
  moved: boolean
  multi: boolean
}
export type BoardProps = {
  capture: React.RefObject<PlotBuilder | null>
  malls: PointMall[]
  dims: Dimension[]
  three: boolean
  active: string
  changed: Set<string>
  onSelect: (m: PointMall) => void
  onEdit: (m: PointMall, s: Scores) => void
  full: boolean
  toggleFull: () => void
}
function zoomFrame(f: Frame, k: number, p: Pt, s: Space): Frame {
  const factor = clamp(k, 0.55, 4) / f.k
  return {
    x: f.x * factor + (p.x - s.w / 2) * (1 - factor),
    y: f.y * factor + (p.y - s.h / 2) * (1 - factor),
    k: clamp(k, 0.55, 4),
  }
}
const distance = ([a, b]: Pt[]) => Math.hypot(a.x - b.x, a.y - b.y)
const middle = ([a, b]: Pt[]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
export function Board({
  capture,
  malls,
  dims,
  three,
  active,
  changed,
  onSelect,
  onEdit,
  full,
  toggleFull,
}: BoardProps) {
  const [surface, setSurface] = useState<HTMLDivElement | null>(null)
  const [space, setSpace] = useState<Space>({ w: 0, h: 0 })
  const [frame, setFrame] = useState(initial)
  const [zoom, setZoom] = useState(1)
  const [hover, onHover] = useState('')
  const [pin, pinTo] = useState('')
  const actions = useRef<Actions | null>(null)
  const gesture = useRef<Drag | null>(null)
  const touches = useRef(new Map<number, Pt>())
  const plot = useMemo(
    () => (!three && space.w > 100 && space.h > 100 ? plane(space, frame, dims, malls) : null),
    [space, three, frame, dims, malls],
  )
  useLayoutEffect(() => {
    if (!plot) return
    capture.current = (s) =>
      plane(s, { k: frame.k, x: (frame.x * s.w) / space.w, y: (frame.y * s.h) / space.h }, dims, malls)
    return () => {
      capture.current = null
    }
  }, [plot, space, frame, dims, malls, capture])
  useLayoutEffect(() => {
    if (!surface) return
    const resize = () => {
      const bounds = surface.getBoundingClientRect()
      const w = Math.floor(bounds.width),
        h = Math.floor(bounds.height)
      setSpace((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    resize()
    const ob = new ResizeObserver(resize)
    ob.observe(surface)
    return () => ob.disconnect()
  }, [surface, active, full, three])
  useEffect(() => {
    if (!surface || three) return
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const rect = surface!.getBoundingClientRect()
      const p = { x: e.clientX - rect.left, y: e.clientY - rect.top }
      setFrame((f) =>
        zoomFrame(
          f,
          f.k * Math.exp(-clamp(e.deltaY * (e.deltaMode === 1 ? 16 : 1), -120, 120) * 0.002),
          p,
          space,
        ),
      )
    }
    surface.addEventListener('wheel', wheel, { passive: false })
    return () => surface.removeEventListener('wheel', wheel)
  }, [surface, three, space])
  const point = (e: PointerEvent) => {
    const r = surface!.getBoundingClientRect()
    return { x: e.clientX - r.x, y: e.clientY - r.y }
  }
  const getId = (e: PointerEvent) => {
    const el = (e.target as Element).closest<SVGElement>('[data-mall],[data-hit]')
    if (!el?.hasAttribute('data-hit')) return el?.dataset.mall || ''
    // The invisible tap areas of two exposed dots can intersect in 3D.
    // Resolve by distance, independent of the order of the cards in the SVG.
    let id = el.dataset.hit || ''
    let best = Infinity
    const p = point(e)
    for (const dot of el.ownerSVGElement!.querySelectorAll<SVGCircleElement>('[data-hit]')) {
      const dx = dot.cx.baseVal.value - p.x,
        dy = dot.cy.baseVal.value - p.y
      const distance = dx * dx + dy * dy
      if (distance < best) {
        best = distance
        id = dot.dataset.hit!
      }
    }
    return id
  }
  function down(e: PointerEvent) {
    if (e.button !== 0) return
    if (e.pointerType === 'touch') e.preventDefault()
    const id = getId(e)
    onHover(id)
    if (!three) surface!.setPointerCapture(e.pointerId)
    const p = point(e)
    touches.current.set(e.pointerId, p)
    if (touches.current.size > 1) {
      onHover('')
      pinTo('')
      gesture.current = { start: p, frame, moved: true, multi: true }
      return
    }
    const mall = malls.find((m) => m.id === id)
    // Dots are tap targets too. Only dragging the actual card should change a score.
    const a = (e.target as Element).hasAttribute('data-hit')
      ? undefined
      : plot?.anchors.find((t) => t.mall.id === id)
    const rect = (e.target as Element)
      .closest('[data-mall]')
      ?.querySelector('[data-box]')
      ?.getBoundingClientRect()
    const offset =
      rect && a
        ? {
            x: p.x + rect.left + rect.width / 2 - e.clientX - a.x,
            y: p.y + rect.top + rect.height / 2 - e.clientY - a.y,
          }
        : undefined
    gesture.current = { start: p, frame, mall, moved: false, multi: false, origin: a, offset }
  }
  function move(e: PointerEvent) {
    const d = gesture.current,
      t = touches.current
    if (!d || !t.has(e.pointerId)) {
      if (e.pointerType !== 'touch' && !e.buttons) onHover(getId(e))
      return
    }
    const prev = [...t.values()],
      p = point(e)
    t.set(e.pointerId, p)
    if (d.multi) {
      if (!three && t.size === 2) {
        const now = [...t.values()],
          a = middle(prev),
          b = middle(now)
        setFrame((f) => {
          const z = zoomFrame(f, (f.k * distance(now)) / Math.max(1, distance(prev)), a, space)
          return { ...z, x: z.x + b.x - a.x, y: z.y + b.y - a.y }
        })
      }
      return
    }
    const dx = p.x - d.start.x,
      dy = p.y - d.start.y
    if (!d.moved && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 7 : 4)) return
    d.moved = true
    onHover('')
    if (three || !plot) return
    if (d.mall && d.origin) {
      const [x, y] = dims
      const start = { x: d.mall.score[x.id], y: d.mall.score[y.id] }
      const next = {
        x: limit(Math.round(start.x + dx / plot.scaleX)),
        y: limit(Math.round(start.y - dy / plot.scaleY)),
      }
      const previous = d.lastScores ?? start
      pinTo(d.mall.id)
      if (next.x === previous.x && next.y === previous.y) return
      d.lastScores = next
      onEdit(d.mall, { [x.id]: next.x, [y.id]: next.y })
    } else setFrame({ ...frame, x: d.frame.x + dx, y: d.frame.y + dy })
  }
  function end(e: PointerEvent) {
    const d = gesture.current
    touches.current.delete(e.pointerId)
    if (touches.current.size) return
    gesture.current = null
    onHover('')
    pinTo('')
    if (e.type === 'pointerup' && d && !d.moved && d.mall) onSelect(d.mall)
  }
  const focus = malls.find((m) => m.id === (pin || hover || active))
  const k = three ? zoom : frame.k
  function changeZoom(factor: number) {
    if (three) actions.current?.zoom(k * factor)
    else setFrame((f) => zoomFrame(f, f.k * factor, { x: space.w / 2, y: space.h / 2 }, space))
  }
  const layer = {
    space,
    dims,
    active,
    hover,
    pin,
    offset: gesture.current?.offset,
    three,
    changed,
    onSelect,
    onHover,
  }
  const labels = tiers[dims[2].id] || [dims[2].low, '适中', dims[2].high]
  return (
    <>
      <div
        ref={setSurface}
        className={'surface ' + (pin ? 'dragging' : '')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={(e) => {
          if (touches.current.has(e.pointerId)) end(e)
        }}
        onPointerLeave={() => onHover('')}
        onContextMenu={(e) => e.preventDefault()}
      >
        {plot && <Layer {...layer} plot={plot} />}
        {three && surface && space.w > 100 && space.h > 100 && (
          <Suspense fallback={<div className="loading">正在展开三维罗盘…</div>}>
            <Scene
              {...layer}
              capture={capture}
              surface={surface}
              actions={actions}
              onZoom={setZoom}
              malls={malls}
            />
          </Suspense>
        )}
      </div>
      <div className="boardfoot">
        {focus ? (
          <div className="legend live">
            {!measure(space).compact && <strong>{focus.name_zh}</strong>}
            {dims.map((d) => (
              <span key={d.id}>
                {d.name}
                <b>{focus.score[d.id]}</b>
              </span>
            ))}
          </div>
        ) : (
          <div className="legend">
            <strong>{dims[2].name}</strong>
            {labels.map((l, i) => (
              <span key={i}>
                <i style={{ background: colors[i] }} />
                {l}
              </span>
            ))}
          </div>
        )}
        {three ? (
          <div className="views">
            {[
              ['iso', '等轴测'],
              ['front', '正视'],
              ['top', '俯视'],
            ].map(([id, label]) => (
              <button key={id} onClick={() => actions.current?.look(id as View)}>
                {id === 'iso' && <Rotate3D size={15} />}
                {label}
              </button>
            ))}
          </div>
        ) : (
          !measure(space).compact && (
            <span className="hint">
              <Hand size={15} />
              悬停看真实位置，拖动改分，点击看详情
            </span>
          )
        )}
        <div className="zoom-tools">
          <div className="zoom">
            <button aria-label="缩小" disabled={k <= 0.551} onClick={() => changeZoom(1 / 1.2)}>
              <Minus />
            </button>
            <button className="percent" onClick={() => changeZoom(1 / k)}>
              {Math.round(k * 100)}%
            </button>
            <button aria-label="放大" disabled={k >= 3.99} onClick={() => changeZoom(1.2)}>
              <Plus />
            </button>
          </div>
          <button
            className="sq"
            aria-label="重置视图"
            title="重置视图"
            onClick={() => (three ? actions.current?.look('iso') : setFrame(initial))}
          >
            <Scan />
          </button>
          <button
            className="sq"
            aria-label={full ? '退出全屏' : '全屏'}
            title={full ? '退出全屏' : '全屏'}
            onClick={toggleFull}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </div>
    </>
  )
}
