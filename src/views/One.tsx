import { useState, useEffect, useRef } from 'react'
import { Avatar } from '../components/Dialogs'
import type { Dimension, PointMall, Scores } from '../lib/model'
export function One({
  malls,
  dim,
  active,
  onEdit,
  onSelect,
}: {
  malls: PointMall[]
  dim: Dimension
  active: string
  onEdit: (m: PointMall, s: Scores) => void
  onSelect: (m: PointMall) => void
}) {
  const [frozen, hold] = useState<string[] | null>(null)
  const row = useRef<HTMLDivElement>(null)
  const sorted = [...malls].sort((a, b) =>
    frozen ? frozen.indexOf(a.id) - frozen.indexOf(b.id) : b.score[dim.id] - a.score[dim.id],
  )
  useEffect(() => {
    row.current?.scrollIntoView({ block: 'nearest' })
  }, [active])
  useEffect(() => {
    hold(null)
  }, [dim])
  return (
    <div className="rank">
      <div className="rank-head" data-dimension={dim.id}>
        <b>{dim.name}</b>
        <div>
          <strong>{dim.low}</strong>
          <div className="rank-axis" />
          <strong>{dim.high}</strong>
        </div>
        <span>分数</span>
      </div>
      <div className="rank-list">
        {sorted.map((m, i) => {
          const value = m.score[dim.id]
          return (
            <div
              className={'rank-row ' + (active === m.id ? 'chosen' : '')}
              key={m.id}
              ref={active === m.id ? row : undefined}
            >
              <button onClick={() => onSelect(m)}>
                <small>{String(i + 1).padStart(2, '0')}</small>
                <Avatar m={m} />
                <b>{m.name_zh}</b>
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={value}
                aria-label={m.name_zh + dim.name}
                style={{
                  backgroundImage: 'linear-gradient(90deg, #90abff ' + value + '%, #eef1f7 ' + value + '%)',
                }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  hold(sorted.map((m) => m.id))
                }}
                onLostPointerCapture={() => hold(null)}
                onPointerUp={() => hold(null)}
                onPointerCancel={() => hold(null)}
                onChange={(e) => onEdit(m, { [dim.id]: e.target.valueAsNumber })}
              />
              <output>{value}</output>
            </div>
          )
        })}
      </div>
      <div className="rank-hint">拖动圆点改分，松手后按分数重新排序</div>
    </div>
  )
}
