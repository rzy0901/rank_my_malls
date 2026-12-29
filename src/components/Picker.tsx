import { useState } from 'react'
import { ListChecks, Plus } from 'lucide-react'
import { matches, type Mall, type Profile } from '../lib/model'
import { Avatar } from './Dialogs'

export function Picker({
  all,
  profile,
  chosen,
  save,
  add,
}: {
  all: Mall[]
  profile: Profile
  chosen: Mall[]
  save: (ids: string[]) => void
  add: () => void
}) {
  const [query, setQuery] = useState('')
  const [group, filter] = useState('')
  const [ids, set] = useState(() => new Set(chosen.map((m) => m.id)))
  const rated = (m: Mall) => m.custom || profile.memory[m.id] || profile.extra[m.id]
  const groups: [string, (m: Mall) => boolean][] = [
    ['代表商场', (m) => !!m.featured],
    ['小商场', (m) => m.ai_default.big < 34],
    ['美食丰富', (m) => m.ai_default.food >= 75],
    ['我的自建', (m) => !!m.custom],
  ]
  for (const r of new Set(all.flatMap((m) => [m.region, m.campus]))) {
    if (r) groups.push([r, (m) => m.region === r || m.campus === r])
  }
  const groupFilter = groups.find(([n]) => n === group)?.[1]
  const results = all.filter((m) => matches(m, query) && (!groupFilter || groupFilter(m)))
  const filtered = group || query.trim()
  const idsInView = results.map((m) => m.id)
  return (
    <div className="picker">
      <p>勾选去过的商场。取消勾选会在记忆版中隐藏，评分仍保留。</p>
      <div className="picker-filters">
        <select
          value={group}
          aria-label="地区与分类"
          className="field"
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">全城 · 全部</option>
          {groups.map(([n, f]) => (
            <option key={n} value={n}>
              {n} ({all.filter(f).length})
            </option>
          ))}
        </select>
        <input
          type="search"
          className="field"
          placeholder="搜索名称或地区"
          aria-label="筛选商场清单"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="quick">
        {filtered ? (
          <>
            <button onClick={() => set(new Set(idsInView))}>只选结果</button>
            <button onClick={() => set(new Set([...ids, ...idsInView]))}>加入结果</button>
          </>
        ) : (
          <>
            <button onClick={() => set(new Set(all.map((m) => m.id)))}>全选</button>
            <button onClick={() => set(new Set(all.filter(rated).map((m) => m.id)))}>只选已评分</button>
          </>
        )}
        <button onClick={() => set(new Set())}>清空选择</button>
        <span>
          已选 {ids.size} / {all.length}
        </span>
      </div>
      <div className="choices">
        {results.map((m) => (
          <label key={m.id}>
            <input
              type="checkbox"
              aria-label={m.name_zh}
              checked={ids.has(m.id)}
              onChange={(e) => {
                const next = new Set(ids)
                if (e.target.checked) next.add(m.id)
                else next.delete(m.id)
                set(next)
              }}
            />
            <Avatar m={m} />
            <span>
              <b>{m.name_zh}</b>
              <small>{[m.district, m.name_en].filter(Boolean).join(' · ')}</small>
            </span>
            {rated(m) && <em>{m.custom ? '自建' : '已评分'}</em>}
          </label>
        ))}
        {!results.length && <p>没有匹配的商场。你可以添加一家新的。</p>}
      </div>
      <div className="flex gap-2 mt-4">
        <button
          className="btn"
          onClick={() => {
            save([...ids])
            add()
          }}
        >
          <Plus />
          添加商场
        </button>
        <button className="btn primary flex-1" onClick={() => save([...ids])}>
          <ListChecks />
          应用到记忆版
        </button>
      </div>
    </div>
  )
}
