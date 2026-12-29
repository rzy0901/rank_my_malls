import { type Dimension, colors, tiers } from './model'

export type Summary = {
  city: string
  personal: boolean
  count: number
  percent: number
  worst?: string
  dims: Dimension[]
}
async function loadImage(url: string) {
  const img = new Image()
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = reject
    img.src = url
  })
  return img
}
export async function snapshot(root: HTMLElement, info: Summary) {
  const svg = root.querySelector<SVGSVGElement>('svg[data-plot]')
  if (!svg) throw Error('请稍等图表加载完成')
  const w = svg.width.baseVal.value,
    h = svg.height.baseVal.value
  const pad = w < 600 ? 12 : 30,
    footer = w < 600 ? 155 : 146
  const width = w + 2 * pad,
    height = h + footer + 2 * pad
  const ratio = Math.min(4, 4096 / Math.max(width, height), Math.max(2, 1600 / width))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d')!
  ctx.scale(ratio, ratio)
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, width, height)
  const webgl = root.querySelector('canvas')
  if (webgl) ctx.drawImage(webgl, pad, pad, w, h)
  const xml = new XMLSerializer().serializeToString(svg)
  const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }))
  try {
    const layer = await loadImage(url)
    ctx.drawImage(layer, pad, pad, w, h)
  } finally {
    URL.revokeObjectURL(url)
  }
  const y = h + pad * 2
  ctx.fillStyle = '#f5f7fc'
  ctx.fillRect(0, y, width, footer)
  const small = w < 600
  const print = (
    str: string,
    x: number,
    top: number,
    size: number,
    bold = false,
    color = '#121826',
    max = w,
  ) => {
    ctx.fillStyle = color
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, Microsoft YaHei, sans-serif'
    ctx.fillText(str, x, y + top, max)
  }
  const version = info.personal ? '我的记忆版' : 'AI 默认版'
  print(info.city + '商场罗盘 · ' + version, pad, small ? 34 : 48, small ? 20 : 28, true)
  print(
    info.count +
      ' 家商场   /   ' +
      info.dims
        .slice(0, svg.dataset.plot === '3d' ? 3 : 2)
        .map((d, i) => 'XYZ'[i] + ' ' + d.name)
        .join('    '),
    pad,
    small ? 60 : 78,
    small ? 13 : 16,
    false,
    '#606c82',
  )
  print(
    '与 AI 共识度 ' + info.percent + '%     分歧最大  ' + (info.worst || '暂无'),
    pad,
    small ? 89 : 114,
    small ? 14 : 18,
    true,
    '#315efa',
  )
  const dim = info.dims[2]
  const legend = tiers[dim.id] ?? [dim.low, '适中', dim.high]
  const start = small ? pad : width - pad - Math.min(322, width * 0.42)
  const v = small ? 128 : 77
  const step = small ? w / 4 : Math.min(80, width * 0.105)
  print(dim.name, start, v, 14, true, '#222d41', step - 5)
  legend.forEach((str, i) => {
    const left = start + (i + 1) * step
    ctx.fillStyle = colors[i]
    ctx.beginPath()
    ctx.arc(left, y + v - 5, 4.5, 0, Math.PI * 2)
    ctx.fill()
    print(str, left + 10, v, 13, false, '#485164', step - 14)
  })
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('无法生成图片'))), 'image/png'),
  )
}
