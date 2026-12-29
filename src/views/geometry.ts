import { pack, clamp, type Label, type Pt, type Box } from '../lib/layout'
import { type Dimension, type PointMall } from '../lib/model'
export type Space = { w: number; h: number; density?: number }
export type PlotBuilder = (s: Space) => Plot
export type Frame = Pt & { k: number }
export type End = Label & { word: string }
export type Anchor = Pt & { mall: PointMall; raw?: Pt; foot?: Pt; guides?: Pt[] }
export type Plot = {
  ends: End[]
  anchors: Anchor[]
  axis: [Pt, Pt][]
  grid: [Pt, Pt][]
  scaleX: number
  scaleY: number
}
export const initial = { x: 0, y: 0, k: 1 }
export function measure(s: Space) {
  const { w, h } = s
  const available = (w * h) / Math.max(1, s.density ?? 1)
  const compact = w < 760 || h < 395 || available < 10100
  const small = w < 510 || h < 325 || available < 5600
  const micro = available < 3450
  return {
    compact,
    small,
    micro,
    marginX: small ? 42 : compact ? 67 : Math.min(w * 0.085, 128),
    marginY: small ? 31 : compact ? 32 : Math.min(h * 0.082, 65),
  }
}
export function wordSize(word: string, font: number) {
  return [...word].reduce(
    (t, c) =>
      t + font * (c.charCodeAt(0) > 255 ? 1 : /[mwMW]/.test(c) ? 0.83 : /[iIl]/.test(c) ? 0.3 : 0.57),
    0,
  )
}
export function plane(s: Space, f: Frame, dims: Dimension[], malls: PointMall[]): Plot {
  const { w, h } = s,
    { small, compact, marginX, marginY } = measure(s)
  const scaleX = ((w - 2 * marginX) * f.k) / 100,
    scaleY = ((h - 2 * marginY) * f.k) / 100
  const cx = w / 2 + f.x,
    cy = h / 2 + f.y
  const x = (v: number) => cx + (v - 50) * scaleX,
    y = (v: number) => cy - (v - 50) * scaleY
  const anchors = malls.map((mall) => ({
    mall,
    x: x(mall.score[dims[0].id]),
    y: y(mall.score[dims[1].id]),
  }))
  const grid: [Pt, Pt][] = []
  for (const [size, center, unit, horizontal] of [
    [w, cx, scaleX, 0],
    [h, cy, scaleY, 1],
  ]) {
    const step = unit * (unit > 14 ? 2.5 : unit > 7 ? 5 : unit > 3 ? 10 : 20)
    for (let i = Math.ceil(-center / step); center + i * step < size; i++) {
      const t = center + i * step
      grid.push(
        horizontal
          ? [
              { x: 0, y: t },
              { x: w, y: t },
            ]
          : [
              { x: t, y: 0 },
              { x: t, y: h },
            ],
      )
    }
  }
  const font = small ? 18 : compact ? 23 : clamp(h * 0.056, 28, 38)
  const ends = [dims[0].low, dims[0].high, dims[1].high, dims[1].low].map((word, i) => {
    // WebKit's heavy Latin font metrics extend past the usual 1.2em line box.
    const width = Math.min(wordSize(word, font) * 1.1 + 6, w * (small ? 0.23 : 0.2)),
      height = font * 1.58
    const x = i < 2 ? (i === 0 ? width / 2 + 5 : w - width / 2 - 5) : cx
    const y = i < 2 ? cy : i === 2 ? height / 2 + 1 : h - height / 2 - 1
    return { word, id: 'axis' + i, x, y, w: width, h: height }
  })
  const axis: [Pt, Pt][] = [
    [
      { x: ends[0].w + 12, y: cy },
      { x: w - ends[1].w - 12, y: cy },
    ],
    [
      { x: cx, y: ends[2].h + 8 },
      { x: cx, y: h - ends[3].h - 8 },
    ],
  ]
  return { anchors, grid, ends, axis, scaleX, scaleY }
}
export function cardSize(m: PointMall, s: Space) {
  const { compact, small, micro } = measure(s)
  const duplicate = m.name_zh.toLowerCase() === m.name_en.toLowerCase()
  const title = wordSize(m.name_zh, compact ? 11.5 : 13)
  const sub = wordSize(m.name_en, 9.5)
  if (micro) return { w: clamp(19 + wordSize(m.name_zh, 10), 43, 76), h: 21 }
  const w = small
    ? Math.min(92, Math.max(59, 22 + title))
    : compact
      ? clamp(title + 39, 75, 112)
      : clamp(Math.max(title, duplicate ? 0 : sub) + 61, 102, 146)
  return { w: Math.round(w), h: small ? 30 : compact ? 36 : 46 }
}
export function position(plot: Plot, s: Space, pin?: string, offset?: Pt, active?: string) {
  const { w, h } = s
  const byId = new Map(plot.anchors.map((a) => [a.mall.id, a]))
  const labels = plot.anchors
    .filter((a) => a.mall.id === pin || (a.x >= 0 && a.x <= w && a.y >= 0 && a.y <= h))
    .map((a) => {
      const delta = a.mall.id === pin && offset ? offset : { x: 0, y: 0 }
      const size = cardSize(a.mall, s)
      let x = a.x + delta.x,
        y = a.y + delta.y
      if (a.raw) {
        // Use the extra room along the longer edge to keep the cube visible.
        const dx = x - w / 2,
          dy = y - h / 2,
          short = Math.min(w, h)
        const spread = (v: number, extent: number) =>
          v + Math.tanh(v / (short * 0.25)) * ((extent - short) * 0.34 + short * 0.079)
        x = w / 2 + spread(dx, w)
        y = h / 2 + spread(dy, h)
      }
      return { id: a.mall.id, ...size, x, y }
    })
  const guards: Box[] = plot.ends.filter((e) => e.x >= 0 && e.x <= w && e.y >= 0 && e.y <= h)
  const tip = measure(s).small ? 10 : 16
  for (const line of plot.axis) {
    for (const p of line) guards.push({ ...p, w: tip, h: tip })
  }
  const center =
    plot.axis.length === 3 ? { x: w / 2, y: h / 2 } : { x: plot.axis[1][0].x, y: plot.axis[0][0].y }
  if (w * h > 90000) guards.push({ ...center, w: tip * 1.6, h: tip * 1.6 })
  // Leave room for the SVG outline and shadow, including on fractional CSS pixels.
  const inset = <T extends Pt>(p: T) => ({ ...p, x: p.x - 2, y: p.y - 2 })
  const items = labels.map(inset)
  const protectedArea = guards.map(inset)
  const selected = active ? byId.get(active) : undefined
  if (selected && !pin) {
    const p = selected.raw ?? selected
    protectedArea.push(inset({ x: p.x, y: p.y, w: 24, h: 24 }))
  }
  // Keep the selected name legible when opening the drawer leaves very little room.
  const index = items.findIndex((l) => l.id === active)
  const focus: Label[] = []
  if (!pin && index !== -1 && measure(s).micro) {
    const [a] = items.splice(index, 1)
    const scale = Math.min(1.32, (w - 12) / a.w)
    const [b] = pack([{ ...a, w: a.w * scale, h: a.h * scale }], w - 4, h - 4, protectedArea, undefined, 3)
    protectedArea.push(b)
    focus.push(b)
  }
  const packed = pack(
    items,
    w - 4,
    h - 4,
    protectedArea,
    pin,
    measure(s).micro ? 2.5 : measure(s).small ? 3 : 6,
  )
    .concat(focus)
    .map((p) => ({ ...p, x: p.x + 2, y: p.y + 2 }))
  return packed.map((label) => ({ label, anchor: byId.get(label.id)! }))
}
