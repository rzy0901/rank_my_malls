export type Pt = { x: number; y: number }
export type XYZ = Pt & { z: number }
export type Box = Pt & { w: number; h: number }
export type Label = Box & { id: string }
export const clamp = (a: number, min: number, max: number) => Math.max(min, Math.min(a, max))
export const overlap = (a: Box, b: Box, gap = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap - 1e-5 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap - 1e-5
function bounded<T extends Box>(p: T, width: number, height: number) {
  p.x = clamp(p.x, p.w / 2, width - p.w / 2)
  p.y = clamp(p.y, p.h / 2, height - p.h / 2)
  return p
}

// Find the closest free point on the boundary of the union of expanded obstacles.
function nearest(p: Label, occupied: Box[], width: number, height: number, gap: number) {
  const q = bounded({ ...p }, width, height)
  if (!occupied.some((b) => overlap(q, b, gap))) return q
  let best = Infinity,
    answer: Label | undefined
  const ys = [q.y]
  const blocks = occupied
    .map((b) => {
      const dx = (p.w + b.w) / 2 + gap,
        dy = (p.h + b.h) / 2 + gap
      ys.push(b.y - dy, b.y + dy)
      return { l: b.x - dx, r: b.x + dx, t: b.y - dy, b: b.y + dy }
    })
    .sort((a, b) => a.l - b.l)
  const lo = p.w / 2,
    hi = width - lo
  for (const y of ys) {
    const base = (y - p.y) ** 2
    if (base >= best || y < p.h / 2 || y > height - p.h / 2) continue
    let left = lo
    function check(right: number) {
      if (left > right) return
      const x = clamp(p.x, left, right),
        cost = base + (x - p.x) ** 2
      if (cost < best) {
        best = cost
        answer = { ...p, x, y }
      }
    }
    for (const b of blocks) {
      if (y <= b.t + 1e-5 || y >= b.b - 1e-5) continue
      check(Math.min(hi, b.l))
      left = Math.max(left, b.r)
      if (left > hi) break
    }
    check(hi)
  }
  return answer
}

export function pack(
  labels: Label[],
  width: number,
  height: number,
  guards: Box[] = [],
  pin?: string,
  gap = 6,
  retries = 2,
): Label[] {
  if (!labels.length) return []
  // Start near a feasible scale on very small screens instead of repeatedly
  // solving an impossible packing and jumping straight to a coarse grid.
  const demand = labels.reduce((n, l) => n + (l.w + gap) * (l.h + gap), 0)
  const freeArea = width * height - guards.reduce((n, g) => n + g.w * g.h, 0)
  if (retries === 2 && labels.length > 8 && demand > freeArea * 0.79) {
    const scale = Math.sqrt(Math.max(0.02, (freeArea * 0.72) / demand))
    labels = labels.map((l) => (l.id === pin ? l : { ...l, w: l.w * scale, h: l.h * scale }))
    gap = Math.max(1.6, gap * scale)
  }
  const targets = labels.map((p) => bounded({ ...p }, width, height))
  const pinned = targets.find((p) => p.id === pin)
  // A spring pass distributes the correction over both cards and leaves the dragged one fixed.
  for (let it = 0; it < 14; it++) {
    let touched = false
    for (let i = 0; i < targets.length; i++) {
      const a = targets[i]
      if (a !== pinned && it < 9) {
        a.x += (labels[i].x - a.x) * 0.12
        a.y += (labels[i].y - a.y) * 0.12
      }
      for (let j = i + 1; j < targets.length + guards.length; j++) {
        const b = j < targets.length ? targets[j] : guards[j - targets.length]
        const dx = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x),
          dy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y)
        if (dx <= 0 || dy <= 0) continue
        const fixed = j >= targets.length || b === pinned
        if (fixed && a === pinned) continue
        const axis = dx < dy ? 'x' : 'y',
          amt = (axis === 'x' ? dx : dy) * (a[axis] < b[axis] ? -1 : 1)
        if (a !== pinned) a[axis] += amt * (fixed ? 1 : 0.5)
        if (!fixed) b[axis] -= amt * (a === pinned ? 1 : 0.5)
        touched = true
      }
      bounded(a, width, height)
    }
    if (!touched) break
  }
  const occupied: Box[] = [...guards],
    out: Label[] = []
  if (pinned) {
    out.push(pinned)
    occupied.push(pinned)
  }
  for (const t of targets) {
    if (t === pinned) continue
    const free = nearest(t, occupied, width, height, gap)
    if (!free) {
      if (retries && labels.length <= 160)
        return pack(
          labels.map((l) => (l.id === pin ? l : { ...l, w: l.w * 0.93, h: l.h * 0.93 })),
          width,
          height,
          guards,
          pin,
          Math.max(2, gap - 1),
          retries - 1,
        )
      return improve(grid(labels, width, height, guards, pin), labels, width, height, guards, pin, gap)
    }
    occupied.push(free)
    out.push(free)
  }
  return improve(out, labels, width, height, guards, pin, gap)
}
// A greedy final placement can send the last few labels far from their anchors.
// Trade places only when it shortens both leaders in aggregate and remains collision-free.
function improve(
  out: Label[],
  labels: Label[],
  width: number,
  height: number,
  guards: Box[],
  pin: string | undefined,
  gap: number,
) {
  const byId = new Map(labels.map((l) => [l.id, l]))
  const refs = out.map((l) => byId.get(l.id)!)
  const fits = (p: Label, other: Label) => {
    if (p.w > other.w && (other.x < p.w / 2 || other.x > width - p.w / 2)) return false
    if (p.h > other.h && (other.y < p.h / 2 || other.y > height - p.h / 2)) return false
    if (p.w <= other.w && p.h <= other.h) return true
    const b = { ...p, x: other.x, y: other.y }
    return (
      !guards.some((g) => overlap(g, b, 1.5)) &&
      !out.some((v) => v !== p && v !== other && overlap(v, b, Math.min(gap, 2.5)))
    )
  }
  for (let pass = 0; pass < 3; pass++) {
    let changed = false
    for (let i = 0; i < out.length; i++) {
      const a = out[i],
        p = refs[i]
      if (a.id === pin) continue
      for (let j = i + 1; j < out.length; j++) {
        const b = out[j],
          q = refs[j]
        const saving = (a.x - b.x) * (q.x - p.x) + (a.y - b.y) * (q.y - p.y)
        if (saving < 4 || b.id === pin || !fits(a, b) || !fits(b, a)) continue
        const { x, y } = a
        a.x = b.x
        a.y = b.y
        b.x = x
        b.y = y
        changed = true
      }
    }
    if (!changed) break
  }
  return out
}
// At very high density reserve unique grid cells; shrink uniformly only if necessary.
function grid(labels: Label[], width: number, height: number, guards: Box[], pin?: string) {
  const mw = Math.max(...labels.map((l) => l.w)),
    mh = Math.max(...labels.map((l) => l.h))
  const focus = labels.find((l) => l.id === pin)
  const pinned = focus && bounded({ ...focus }, width, height)
  const order = labels.filter((l) => l !== focus).sort((a, b) => a.y - b.y)
  for (let i = 0; i < 80; i++) {
    const scale = 0.94 ** i,
      w = (mw + 4) * scale,
      h = (mh + 4) * scale
    const cols = Math.floor(width / w),
      rows = Math.floor(height / h),
      slots: Box[] = []
    if (cols * rows < labels.length) continue
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < cols; col++) {
        const pt = { x: ((col + 0.5) * width) / cols, y: ((row + 0.5) * height) / rows, w, h }
        if ((!pinned || !overlap(pt, pinned)) && !guards.some((g) => overlap(pt, g))) slots.push(pt)
      }
    if (slots.length < order.length) continue
    const out = order.map((l) => {
      let index = 0,
        best = Infinity
      slots.forEach((s, j) => {
        const d = (l.x - s.x) ** 2 + (l.y - s.y) ** 2
        if (d < best) {
          index = j
          best = d
        }
      })
      const s = slots.splice(index, 1)[0]
      return { ...l, x: s.x, y: s.y, w: l.w * scale, h: l.h * scale }
    })
    if (pinned) out.unshift(pinned)
    return out
  }
  throw new Error('Invalid chart size')
}

export function separate3D(points: XYZ[], distance = 12) {
  const out = points.map((p) => ({ ...p }))
  for (let iter = 0; iter < 90; iter++) {
    let moved = false
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i],
          b = out[j]
        let x = b.x - a.x,
          y = b.y - a.y,
          z = b.z - a.z
        let d = Math.hypot(x, y, z)
        if (d >= distance) continue
        if (d < 1e-7) {
          const seed = (i * 893 + j) * 2.39996
          x = Math.cos(seed)
          y = Math.sin(seed)
          z = Math.sin(seed * 3)
          d = Math.hypot(x, y, z)
        }
        const factor = (distance + 0.02 - Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)) / (2 * d)
        for (const k of ['x', 'y', 'z'] as const) {
          const delta = { x, y, z }[k] * factor
          a[k] = clamp(a[k] - delta, -50, 50)
          b[k] = clamp(b[k] + delta, -50, 50)
        }
        moved = true
      }
    if (!moved) break
  }
  // Boundary and identical-point clusters can converge slowly. A finite lattice
  // provides a deterministic last pass with a strict pairwise separation check.
  const placed: XYZ[] = []
  for (const p of out) {
    const clear = (q: XYZ) =>
      placed.every((b) => (q.x - b.x) ** 2 + (q.y - b.y) ** 2 + (q.z - b.z) ** 2 >= distance ** 2 - 1e-6)
    if (!clear(p)) {
      let best = Infinity,
        choice: XYZ | undefined
      for (let x = -50; x <= 50; x += distance)
        for (let y = -50; y <= 50; y += distance)
          for (let z = -50; z <= 50; z += distance) {
            const cost = (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2
            if (cost < best && clear({ x, y, z })) {
              choice = { x, y, z }
              best = cost
            }
          }
      if (!choice) return separate3D(points, distance * 0.8)
      Object.assign(p, choice)
    }
    placed.push(p)
  }
  return placed
}
