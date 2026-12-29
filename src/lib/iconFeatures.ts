// The build and the browser use the same small, scale-independent colour sample.
// Trimming white margins lets a user replace a logo without any separate training.
export type Pixels = Uint8Array | Uint8ClampedArray
export type Signature = { feature: Uint8Array; aspect: number }

export function ink(pixels: Pixels, at: number) {
  const off = at * 4
  return Math.min(pixels[off], pixels[off + 1], pixels[off + 2]) < 186
}
export function describeIcon(
  data: Pixels,
  w: number,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
): Signature | undefined {
  let left = x1,
    right = x0,
    top = y1,
    bottom = y0
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      if (!ink(data, x + y * w)) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  const dx = right + 1 - left,
    dy = bottom + 1 - top
  if (dx < 3 || dy < 2 || dx / dy > 3.4 || dy / dx > 1.55) return
  // 7 × 7 retains the main colours and glyph shape, even for a 12 px phone icon.
  const side = 7,
    n = dx > 40 ? 8 : 4
  const feature = new Uint8Array(side * side * 3)
  let k = 0
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      let r = 0,
        g = 0,
        b = 0
      for (let yy = 0; yy < n; yy++)
        for (let xx = 0; xx < n; xx++) {
          const x = left + Math.floor(((i + (xx + 0.5) / n) * dx) / side)
          const y = top + Math.floor(((j + (yy + 0.5) / n) * dy) / side)
          const off = 4 * (x + y * w)
          r += data[off]
          g += data[off + 1]
          b += data[off + 2]
        }
      feature[k++] = r / (n * n)
      feature[k++] = g / (n * n)
      feature[k++] = b / (n * n)
    }
  return { feature, aspect: dx / dy }
}
