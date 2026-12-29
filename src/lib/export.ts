import { logoData } from './logos'
import { attachChart, chartData } from './chartFile'
import { initial, swatch } from '../components/Badge'
import { type Dimension, type PointMall, colors, tier } from './model'
import { pack, type Label, type Pt } from './layout'
import type { PlotBuilder, Space } from '../views/geometry'

type Ctx = CanvasRenderingContext2D
const family = 'Arial,"Microsoft YaHei","PingFang SC",sans-serif'
const ink = '#10141c'
function text(
  c: Ctx,
  s: string,
  x: number,
  y: number,
  fs: number,
  max: number,
  color = ink,
  weight = 700,
  align: CanvasTextAlign = 'center',
) {
  c.font = weight + ' ' + fs + 'px ' + family
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(s, x, y + fs * 0.04, max)
}
function line(c: Ctx, a: Pt, b: Pt, color: string, width: number, dash: number[] = []) {
  c.beginPath()
  c.moveTo(a.x, a.y)
  c.lineTo(b.x, b.y)
  c.lineWidth = width
  c.strokeStyle = color
  c.setLineDash(dash)
  c.stroke()
  c.setLineDash([])
}
function dot(c: Ctx, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.arc(x, y, r, 0, 2 * Math.PI)
  c.fillStyle = color
  c.fill()
}
function arrow(c: Ctx, a: Pt, b: Pt, size: number) {
  c.save()
  c.translate(b.x, b.y)
  c.rotate(Math.atan2(b.y - a.y, b.x - a.x))
  c.beginPath()
  c.moveTo(1, 0)
  c.lineTo(-size, -size * 0.48)
  c.lineTo(-size * 0.76, 0)
  c.lineTo(-size, size * 0.48)
  c.closePath()
  c.fillStyle = ink
  c.fill()
  c.restore()
}
async function logos(malls: PointMall[]) {
  const loaded = new Map<string, HTMLImageElement>()
  await Promise.all(
    malls.map(async (m) => {
      if (!m.logo_url) return
      const src = await logoData(m.logo_url)
      if (!src) return
      const image = new Image()
      image.src = src
      try {
        await image.decode()
        loaded.set(m.id, image)
      } catch {
        return
      }
    }),
  )
  return loaded
}
function icon(c: Ctx, m: PointMall, img: HTMLImageElement | undefined, x: number, y: number, size: number) {
  if (img) {
    const s = size / Math.max(img.width, img.height)
    c.drawImage(img, x - (img.width * s) / 2, y - (img.height * s) / 2, img.width * s, img.height * s)
  } else if (m.custom) {
    dot(c, x, y, size / 2, swatch(m))
    text(c, initial(m), x, y, size * 0.55, size, '#fff')
  }
}
function rank(c: Ctx, s: Space, malls: PointMall[], dim: Dimension, images: Map<string, HTMLImageElement>) {
  const a = { x: 304, y: 84 },
    b = { x: s.w - 75, y: 84 }
  const endpointWidth = (b.x - a.x - 22) / 2
  text(c, dim.name, 15, 57, 33, 258, ink, 800, 'left')
  text(c, dim.low, a.x, 40, 32, endpointWidth, ink, 900, 'left')
  text(c, dim.high, b.x, 40, 32, endpointWidth, ink, 900, 'right')
  line(c, a, b, ink, 4)
  arrow(c, a, b, 17)
  arrow(c, b, a, 17)
  for (let i = 0; i <= 4; i++) {
    const x = a.x + ((b.x - a.x) * i) / 4
    line(c, { x, y: 106 }, { x, y: s.h - 16 }, '#e6ebf3', 1.6)
  }
  const ordered = [...malls].sort((a, b) => b.score[dim.id] - a.score[dim.id])
  ordered.forEach((m, i) => {
    const y = 145 + i * 77,
      v = m.score[dim.id],
      x = a.x + ((b.x - a.x) * v) / 100
    icon(c, m, images.get(m.id), 38, y, 47)
    text(c, m.name_zh, 77, y, 29, 202, ink, 700, 'left')
    line(c, { x: a.x, y }, { x: b.x, y }, '#edf0f5', 9)
    line(c, { x: a.x, y }, { x, y }, '#87a6ff', 9)
    dot(c, x, y, 10, '#315efa')
    text(c, String(v), s.w - 4, y, 29, 58, ink, 700, 'right')
  })
}
function card(
  c: Ctx,
  b: Label,
  m: PointMall,
  fs: number,
  img: HTMLImageElement | undefined,
  dim: Dimension,
) {
  const { x, y, w, h } = b
  const font = Math.min(fs, h / 1.97)
  c.save()
  c.beginPath()
  const l = x - w / 2,
    t = y - h / 2,
    r = Math.min(14, h * 0.25)
  c.moveTo(l + r, t)
  c.arcTo(l + w, t, l + w, t + h, r)
  c.arcTo(l + w, t + h, l, t + h, r)
  c.arcTo(l, t + h, l, t, r)
  c.arcTo(l, t, l + w, t, r)
  c.closePath()
  c.fillStyle = '#fff'
  c.shadowColor = '#1b2c5219'
  c.shadowBlur = 8
  c.shadowOffsetY = 4
  c.fill()
  c.shadowColor = 'transparent'
  c.lineWidth = 1.6
  c.strokeStyle = '#d4dbe7'
  c.stroke()
  const logo = !!img || m.custom
  if (logo) icon(c, m, img, l + h * 0.53, y, h * 0.63)
  const left = logo ? h * 0.95 : 10
  text(c, m.name_zh, l + left + (w - left - 11) / 2, y, font, w - left - 11)
  dot(c, l + w - 8, t + 8, 3.8, colors[tier(m.score[dim.id])])
  c.restore()
}
// Reproject for a phone portrait. Fit the largest legible label set before painting.
export async function snapshot(
  build: PlotBuilder | null,
  count: number,
  malls: PointMall[],
  dims: Dimension[],
) {
  const one = count === 1,
    three = count === 3
  const s = {
    w: 780,
    h: one ? 134 + 77 * malls.length : Math.min(2640, Math.max(890, 790 + 16 * malls.length)),
  }
  const pad = 23,
    ratio = Math.min(2.6, 7080 / (s.h + pad * 2), Math.sqrt(14500000 / ((s.w + 2 * pad) * (s.h + 2 * pad))))
  const images = await logos(malls)
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor((s.w + pad * 2) * ratio)
  canvas.height = Math.floor((s.h + pad * 2) * ratio)
  const c = canvas.getContext('2d')!
  c.fillStyle = '#fff'
  c.fillRect(0, 0, canvas.width, canvas.height)
  c.scale(ratio, ratio)
  c.translate(pad, pad)
  let included = malls
  if (one) rank(c, s, malls, dims[0], images)
  else {
    if (!build) throw Error('图表尚未加载')
    const plot = build(s)
    const anchors = plot.anchors.filter((a) => a.x >= 0 && a.x <= s.w && a.y >= 0 && a.y <= s.h)
    included = anchors.map((a) => a.mall)
    if (!included.length) throw new Error('当前范围没有商场，请先复位。')
    const axisSize = three ? 36 : 49
    c.font = '900 ' + axisSize + 'px ' + family
    const ends = pack(
      plot.ends.map((e, i) => {
        const w = Math.min(s.w * (three ? 0.25 : 0.255), c.measureText(e.word).width + 8),
          h = axisSize * 1.23
        let { x, y } = e
        if (!three) {
          if (i <= 1) {
            x = i === 0 ? w / 2 : s.w - w / 2
            plot.axis[0][i].x = i === 0 ? w + 10 : s.w - w - 10
          } else {
            y = i === 2 ? h / 2 : s.h - h / 2
            plot.axis[1][i - 2].y = i === 2 ? h + 9 : s.h - h - 9
          }
        } else {
          const angle = Math.atan2(y - s.h / 2, x - s.w / 2)
          x += Math.cos(angle) * w * 0.25
          y += Math.sin(angle) * 18
        }
        return { id: String(i), w, h, x, y }
      }),
      s.w,
      s.h,
      [],
      undefined,
      6,
    )
    const guards = [
      ...ends,
      ...plot.axis.flat().map((p) => ({ ...p, w: 28, h: 28 })),
      { x: three ? s.w / 2 : plot.axis[1][0].x, y: three ? s.h / 2 : plot.axis[0][0].y, w: 52, h: 52 },
    ]
    let font = anchors.length <= 8 ? 37 : anchors.length <= 18 ? 33 : anchors.length <= 36 ? 30 : 27
    let cards: Label[] = []
    for (; font >= 16; font--) {
      c.font = '700 ' + font + 'px ' + family
      const labels = anchors.map((a) => {
        const h = font * 1.97
        const w = Math.min(font * 8.1, Math.max(font * 4.4, c.measureText(a.mall.name_zh).width + h + 14))
        return {
          id: a.mall.id,
          x: a.x,
          y: three ? a.y + Math.tanh((a.y - s.h / 2) / 180) * (s.h - s.w) * 0.37 : a.y,
          w,
          h,
        }
      })
      cards = pack(labels, s.w, s.h, guards, undefined, 9)
      if (cards.every((b) => b.h >= font * 1.96) || font === 16) break
    }
    for (const [a, b] of plot.grid) line(c, a, b, three ? '#d6dfe9' : '#e9edf3', 1.55)
    for (const [a, b] of plot.axis) {
      line(c, a, b, ink, three ? 3 : 4.3)
      arrow(c, a, b, three ? 14 : 20)
      arrow(c, b, a, three ? 14 : 20)
    }
    for (const b of cards) {
      const a = anchors.find((a) => a.mall.id === b.id)!
      if (a.foot && a.raw) line(c, a.raw, a.foot, '#b8c3d1', 1.4, [4, 6])
      if (a.raw) line(c, a.raw, a, '#a4b2c5', 1.5)
      if (three || Math.abs(a.x - b.x) > b.w / 2 || Math.abs(a.y - b.y) > b.h / 2) {
        line(c, a, b, '#8e9eb5', 1.7, [5, 5])
        dot(c, a.raw?.x ?? a.x, a.raw?.y ?? a.y, 4.2, '#8191aa')
      }
    }
    for (const e of ends) {
      c.fillStyle = 'white'
      c.fillRect(e.x - e.w / 2, e.y - e.h / 2, e.w, e.h)
      text(c, plot.ends[Number(e.id)].word, e.x, e.y, axisSize, e.w - 4, ink, 900)
    }
    for (const b of cards) {
      const m = anchors.find((a) => a.mall.id === b.id)!.mall
      card(c, b, m, font, images.get(m.id), dims[2])
    }
  }
  try {
    const image = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('无法生成图片'))), 'image/png'),
    )
    return attachChart(image, chartData(included, dims, count))
  } finally {
    // Release the high-resolution backing store promptly on mobile Safari.
    canvas.width = canvas.height = 1
  }
}
