import { memo, useEffect, useState } from 'react'
import { type Dimension, type Mall, type PointMall, colors, tier } from '../lib/model'
import { wordSize, measure, type Space, cardSize } from '../views/geometry'
import type { Label } from '../lib/layout'
const cache = new Map<string, Promise<string>>()
export function logoData(url: string) {
  if (!cache.has(url))
    cache.set(
      url,
      fetch(import.meta.env.BASE_URL + url.replace(/^\//, ''))
        .then(async (r) => {
          if (!r.ok) throw Error('Missing PNG')
          const blob = await r.blob()
          return new Promise<string>((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => {
              const image = new Image()
              image.onload = () => resolve(image.src)
              image.onerror = reject
              image.src = String(reader.result)
            }
            reader.onerror = reject
            reader.readAsDataURL(blob)
          })
        })
        .catch(() => ''),
    )
  return cache.get(url)!
}
export function useLogo(mall: Mall) {
  const [src, set] = useState('')
  useEffect(() => {
    let active = true
    set('')
    if (mall.logo_url)
      logoData(mall.logo_url).then((data) => {
        if (active) set(data)
      })
    return () => {
      active = false
    }
  }, [mall.logo_url])
  return src
}
export function initial(m: Mall) {
  return Array.from(m.name_en || m.name_zh)[0]?.toUpperCase()
}
export const swatch = (m: Mall) =>
  ['#325ef7', '#ad47bc', '#e86235', '#008775', '#b33c5b'][m.name_zh.charCodeAt(0) % 5]
function fitted(str: string, size: number, max: number) {
  return wordSize(str, size) > max ? { textLength: max, lengthAdjust: 'spacingAndGlyphs' as const } : {}
}
const font = 'Arial, "Microsoft YaHei", "PingFang SC", sans-serif'
export const Badge = memo(function Badge({
  mall,
  label,
  dim,
  space,
  active,
  changed,
}: {
  mall: PointMall
  label: Label
  dim: Dimension
  space: Space
  active: boolean
  changed: boolean
}) {
  const src = useLogo(mall)
  const { small, compact, micro } = measure(space)
  const { w, h } = cardSize(mall, space),
    scale = label.h / h
  const logo = !!src || mall.custom
  const size = micro ? 12 : small ? 15 : compact ? 21 : 28
  const left = logo ? (micro ? 2 : small ? 4 : compact ? 7 : 10) : 0
  const sub = (!compact || !logo) && mall.name_zh.toLowerCase() !== mall.name_en.toLowerCase()
  const tx = logo ? left + size + (micro ? 1.5 : small ? 3 : compact ? 5 : 9) : w / 2
  const max = logo ? w - tx - (small ? 5 : 12) : w - 15
  const fs = micro ? 10 : small ? 11 : compact ? 12 : 13
  const subtitle = small ? 7 : compact ? 8 : 9.5
  const color = colors[tier(mall.score[dim.id])]
  return (
    <g
      data-mall={mall.id}
      transform={`translate(${label.x - label.w / 2},${label.y - label.h / 2}) scale(${scale})`}
      tabIndex={0}
      role="button"
      aria-label={mall.name_zh + ' ' + mall.name_en + '，' + dim.name + mall.score[dim.id]}
      style={{ outline: 'none', cursor: 'pointer' }}
    >
      <rect x={0} y={2} width={w} height={h} rx={compact ? 7 : 10} fill="#101b38" opacity=".055" />
      <rect
        data-box=""
        width={w}
        height={h}
        rx={compact ? 7 : 10}
        fill={active ? '#f1f6ff' : 'white'}
        stroke={active ? '#315efa' : changed ? '#9bb5ff' : '#dce1e8'}
        strokeWidth={active ? 1.8 : 1}
      />
      {src ? (
        <image x={left} y={(h - size) / 2} width={size} height={size} href={src} />
      ) : mall.custom ? (
        <g>
          <circle cx={left + size / 2} cy={h / 2} r={size / 2} fill={swatch(mall)} />
          <text
            x={left + size / 2}
            y={h / 2 + size * 0.2}
            fontFamily={font}
            fontSize={size * 0.56}
            fontWeight="700"
            fill="#fff"
            textAnchor="middle"
          >
            {initial(mall)}
          </text>
        </g>
      ) : null}
      <g fontFamily={font} textAnchor={logo ? 'start' : 'middle'}>
        <text
          x={tx}
          y={h / 2 + fs * 0.35 - (sub ? subtitle * 0.68 : 0)}
          fontSize={fs}
          fill="#171c26"
          fontWeight="700"
          {...fitted(mall.name_zh, fs, max)}
        >
          {mall.name_zh}
        </text>
        {sub && (
          <text
            x={tx}
            y={h / 2 + subtitle * 1.28}
            fontSize={subtitle}
            fill="#717988"
            {...fitted(mall.name_en, subtitle, max)}
          >
            {mall.name_en}
          </text>
        )}
      </g>
      <circle
        cx={w - (small ? 4 : 7)}
        cy={small ? 4 : 7}
        r={small ? 2.5 : 3.4}
        fill={color}
        stroke="white"
        strokeWidth=".8"
      />
    </g>
  )
})
