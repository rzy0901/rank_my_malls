import { Badge } from '../components/Badge'
import { type Dimension, type PointMall } from '../lib/model'
import { type Pt } from '../lib/layout'
import { type Plot, type Space, measure, position, wordSize } from './geometry'
import { useMemo } from 'react'

export type LayerProps = {
  space: Space
  plot: Plot
  dims: Dimension[]
  active: string
  hover: string
  pin?: string
  offset?: Pt
  changed: Set<string>
  three: boolean
  onSelect: (m: PointMall) => void
  onHover: (id: string) => void
}
const segment = ([a, b]: [Pt, Pt]) => 'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y
const ink = '#161a20'
export function Layer({
  space,
  plot,
  dims,
  active,
  hover,
  pin,
  offset,
  changed,
  three,
  onSelect,
  onHover,
}: LayerProps) {
  const { w, h } = space
  const density = plot.anchors.filter((a) => a.x >= 0 && a.x <= w && a.y >= 0 && a.y <= h).length
  const labels = useMemo(() => ({ ...space, density }), [space, density])
  const cards = useMemo(
    () => position(plot, labels, pin, offset, active),
    [plot, labels, pin, offset, active],
  )
  const selected = pin || hover || active
  const { small } = measure(space)
  const lineWidth = three ? 1.35 : small ? 1.55 : 2.15
  return (
    <>
      <svg
        className="chart"
        width={w}
        height={h}
        xmlns="http://www.w3.org/2000/svg"
        data-plot={three ? '3d' : '2d'}
        style={{ display: 'block', position: 'absolute', inset: 0, overflow: 'hidden' }}
        fontFamily="Arial, Microsoft YaHei, sans-serif"
      >
        <defs>
          <marker
            id="head"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
            refX="5.8"
            refY="3.5"
          >
            <path d="M0 0 6.5 3.5 0 7 1.4 3.5Z" fill={ink} />
          </marker>
        </defs>
        <path
          d={plot.grid.map(segment).join('')}
          fill="none"
          stroke={three ? '#d6dfea' : '#e8ecf1'}
          strokeWidth={three ? 1 : 0.95}
        />
        {plot.axis.map((line, i) => (
          <path
            key={i}
            d={segment(line)}
            markerStart="url(#head)"
            markerEnd="url(#head)"
            stroke={ink}
            strokeWidth={lineWidth}
          />
        ))}
        {cards.map(({ anchor: a, label: b }) => {
          const lit = b.id === selected
          const color = lit ? '#285cff' : three && density > 55 ? '#b3bdca' : '#98a4b5'
          const raw = a.raw ?? a
          const displaced = Math.abs(a.x - b.x) > b.w / 2 || Math.abs(a.y - b.y) > b.h / 2
          return (
            <g key={b.id} pointerEvents="none" fill="none" stroke={color} strokeWidth={lit ? 1.5 : 1}>
              {a.foot && (
                <path
                  data-drop={b.id}
                  d={segment([raw, a.foot])}
                  strokeDasharray="3 4"
                  opacity={lit ? 1 : 0.6}
                />
              )}
              {lit &&
                a.guides?.map((end, i) => (
                  <g key={i}>
                    <path
                      data-projection={i}
                      d={segment([raw, end])}
                      strokeDasharray="4 3"
                      strokeWidth={2}
                    />
                    <circle cx={end.x} cy={end.y} r={3} fill="white" />
                  </g>
                ))}
              {three && <path d={segment([raw, a])} />}
              {(three || displaced || lit) && (
                <>
                  <path d={segment([a, b])} strokeDasharray="2.5 3" strokeLinecap="round" />
                  <circle cx={raw.x} cy={raw.y} r={lit ? 4 : 2.6} fill={color} stroke="white" />
                  {three && <circle cx={a.x} cy={a.y} r="2.4" fill={color} stroke="none" />}
                </>
              )}
            </g>
          )
        })}
        <g pointerEvents="none">
          {plot.ends.map((e) => (
            <g key={e.id}>
              <rect x={e.x - e.w / 2 - 1} y={e.y - e.h / 2} width={e.w + 2} height={e.h} fill="#fff" />
              <text
                data-axis={e.id}
                x={e.x}
                y={e.y + e.h * 0.245}
                fontWeight="900"
                letterSpacing={e.h * -0.026}
                fontSize={e.h / 1.58}
                textAnchor="middle"
                fill="#101216"
                stroke="white"
                strokeWidth="5"
                paintOrder="stroke"
                {...(wordSize(e.word, e.h / 1.58) * 1.08 > e.w - 4
                  ? { textLength: e.w - 4, lengthAdjust: 'spacingAndGlyphs' }
                  : {})}
              >
                {e.word}
              </text>
            </g>
          ))}
        </g>
        <g
          onKeyDown={(e) => {
            const id = (e.target as Element).closest('[data-mall]')?.getAttribute('data-mall')
            const m = cards.find((c) => c.label.id === id)?.anchor.mall
            if (m && (e.key === 'Enter' || e.key === ' ')) {
              e.preventDefault()
              onSelect(m)
            }
          }}
          onFocus={(e) => onHover((e.target as Element).getAttribute('data-mall') || '')}
          onBlur={() => onHover('')}
        >
          {cards.map(({ label, anchor }) => (
            <Badge
              key={label.id}
              label={label}
              space={labels}
              mall={anchor.mall}
              active={label.id === selected}
              changed={changed.has(label.id)}
              dim={dims[2]}
            />
          ))}
        </g>
      </svg>
    </>
  )
}
