import { catalog, cities } from './model'
import { describeIcon, ink, type Signature, type Pixels } from './iconFeatures'

declare const __MALL_MARKS__: Record<string, [number, string]>
type Dot = { x: number; y: number; d: number }
type Sample = Signature & { name: string }

// Find connected regions close to the three status-dot colours. Photographs
// and 1D lists normally stop here, before any template comparisons.
function dots(data: Pixels, w: number, h: number, compressed: boolean) {
  // A colour dot spans very few pixels. JPEG chroma subsampling often
  // changes its hue and elongates the edges.
  const tolerance = compressed ? 90 : 53
  const mask = new Uint8Array(w * h)
  let area = 0
  for (let i = 0; i < mask.length; i++) {
    const j = i * 4,
      r = data[j],
      g = data[j + 1],
      b = data[j + 2]
    if (
      (r > 189 &&
        b < 170 &&
        (Math.abs(r - 255) + Math.abs(g - 118) + Math.abs(b - 101) < tolerance ||
          Math.abs(r - 248) + Math.abs(g - 181) + Math.abs(b - 55) < tolerance)) ||
      (r < 131 && Math.abs(r - 37) + Math.abs(g - 191) + Math.abs(b - 148) < tolerance)
    ) {
      mask[i] = 1
      if (++area > w * h * 0.08) return []
    }
  }
  const found: Dot[] = []
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue
    let left = i % w,
      right = left,
      bottom = Math.floor(i / w),
      count = 0
    const top = bottom
    const todo = [i]
    mask[i] = 0
    while (todo.length) {
      const j = todo.pop()!,
        x = j % w,
        y = Math.floor(j / w)
      left = Math.min(left, x)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
      count++
      for (const k of [j - 1, j + 1, j + w, j - w]) {
        if (!mask[k]) continue
        mask[k] = 0
        todo.push(k)
      }
    }
    const dx = right + 1 - left,
      dy = bottom + 1 - top
    if (
      dx >= 2 &&
      dx < 36 &&
      dy >= 2 &&
      Math.abs(dx - dy) <= Math.max(1, dy * (compressed ? 0.5 : 0.35)) &&
      count > dx * dy * 0.4 &&
      left > dx * 4
    ) {
      found.push({
        x: (left + right) / 2,
        y: (top + bottom) / 2,
        d: Math.sqrt((count * 4) / Math.PI) + 0.55,
      })
      if (found.length > 260) return []
    }
  }
  return found
}

// The logo is to the left of the coloured dot. Search a few possible sizes
// from dense phone cards through to the larger high-resolution export.
function patches({ x, y, d }: Dot, data: Pixels, w: number, h: number) {
  const candidates: Signature[] = []
  for (const scale of [2.15, 2.5, 2.85, 3.2, 3.55, 4, 4.5, 5, 5.5, 6, 6.5]) {
    const size = d * scale,
      cy = y + size * 0.652
    const t = Math.max(0, Math.floor(cy - size * 0.59)),
      bt = Math.min(h - 1, Math.ceil(cy + size * 0.59))
    const gap = Math.max(1, size * 0.106)
    let left = -1,
      right = -1
    for (let k = Math.max(0, Math.floor(x - size * 5.9)); k < x - size * 1.35; k++) {
      let dark = false
      for (let j = t; j <= bt; j++)
        if (ink(data, j * w + k)) {
          dark = true
          break
        }
      if (dark) {
        if (left < 0) left = k
        right = k
        continue
      }
      if (left < 0 || k - right <= gap) continue
      const start = left
      left = -1
      const span = right + 1 - start
      if (span < size * 0.62 || span > size * 1.38) continue
      const part = describeIcon(data, w, start, right, t, bt)
      if (part) candidates.push(part)
    }
  }
  return candidates
}
function nearest(parts: Signature[], samples: Sample[], compressed: boolean) {
  let first = Infinity,
    second = Infinity,
    matched = ''
  for (const sample of samples) {
    let min = Infinity
    for (const part of parts) {
      if (Math.abs(Math.log(sample.aspect / part.aspect)) > 0.36) continue
      const a = part.feature,
        b = sample.feature
      let sum = 0
      for (let k = 0; k < a.length; k++) sum += (a[k] - b[k]) ** 2
      min = Math.min(min, sum / a.length)
    }
    if (min < first) {
      second = first
      first = min
      matched = sample.name
    } else if (min < second) second = min
  }
  // Near ties occur when branches share an icon. Leave these unchecked.
  if (first < 47 ** 2 && second > first * (compressed ? 1.07 : 1.04) ** 2) return matched
}
export function readBadges(img: HTMLImageElement, preferred: string, compressed: boolean) {
  const k = Math.min(1, 2300 / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  const w = (canvas.width = Math.max(1, Math.round(img.naturalWidth * k)))
  const h = (canvas.height = Math.max(1, Math.round(img.naturalHeight * k)))
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img, 0, 0, w, h)
  const data = ctx.getImageData(0, 0, w, h).data
  canvas.width = canvas.height = 1
  const markers = dots(data, w, h, compressed)
  if (markers.length < 3) return ''
  const parts = markers.map((dot) => patches(dot, data, w, h))
  const marks = __MALL_MARKS__
  let best: string[] = []
  for (const city of cities) {
    const samples: Sample[] = catalog
      .filter((m) => m.city === city.id && marks[m.logo_url])
      .map((m) => {
        const [aspect, encoded] = marks[m.logo_url]
        return { name: m.name_zh, aspect, feature: Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)) }
      })
    const names = new Set<string>()
    for (const group of parts) {
      const name = nearest(group, samples, compressed)
      if (name) names.add(name)
    }
    if (names.size > best.length || (names.size === best.length && preferred === city.id)) best = [...names]
  }
  return best.length >= Math.max(3, markers.length * 0.4) ? best.join('\n') : ''
}
