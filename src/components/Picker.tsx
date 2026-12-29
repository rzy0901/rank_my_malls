import { useState } from 'react'
import { ListChecks, Plus, ListPlus } from 'lucide-react'
import { matches, isPopular, isLarge, type Mall, type Profile } from '../lib/model'
import { Avatar } from './Dialogs'

export function Picker({
  all,
  profile,
  chosen,
  target,
  save,
  add,
}: {
  all: Mall[]
  profile: Profile
  chosen: Mall[]
  target: 'ai' | 'memory' | 'copy'
  save: (ids: string[], toMemory: boolean) => void
  add: (ids: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const [group, filter] = useState('')
  const [ids, set] = useState(() => new Set((target === 'copy' ? all : chosen).map((m) => m.id)))
  const rated = (m: Mall) => m.custom || profile.memory[m.id] || profile.extra[m.id]
  const groups: [string, (m: Mall) => boolean][] = [
    ['热门', isPopular],
    ['大商场', isLarge],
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
  const ai = target === 'ai'
  const copy = target === 'copy'
  const previous = new Set(chosen.map((m) => m.id))
  const count = copy ? [...ids].filter((id) => !previous.has(id)).length : ids.size
  return (
    <div className="picker">
      <p>
        {ai
          ? '勾选想比较的商场。只调整 AI 图，不会改动你的记忆版。'
          : copy
            ? '已勾选当前 AI 图。取消不想加入的商场，原有清单和评分都会保留。'
            : '勾选去过的商场。记忆版只显示已选商场，取消勾选仍保留评分。'}
      </p>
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
            {!copy && (
              <button onClick={() => set(new Set(all.filter(rated).map((m) => m.id)))}>只选已评分</button>
            )}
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
            {copy && previous.has(m.id) ? (
              <em>已加入</em>
            ) : (
              rated(m) && <em>{m.custom ? '自建' : '已评分'}</em>
            )}
          </label>
        ))}
        {!results.length && (
          <p>{copy ? '当前 AI 图没有匹配的商场。' : '没有匹配的商场。你可以添加一家新的。'}</p>
        )}
      </div>
      <div className="flex gap-2 mt-4">
        {ai && (
          <button className="btn" disabled={!ids.size} onClick={() => save([...ids], true)}>
            <ListPlus /> 加入记忆版
          </button>
        )}
        {!ai && !copy && (
          <button className="btn" onClick={() => add([...ids])}>
            <Plus />
            添加商场
          </button>
        )}
        <button
          className="btn primary flex-1"
          disabled={copy && count === 0}
          onClick={() => save([...ids], !ai)}
        >
          <ListChecks />
          {ai
            ? '应用到 AI 图'
            : copy
              ? count
                ? '加入 ' + count + ' 家商场'
                : '没有新商场'
              : '应用到记忆版'}
        </button>
      </div>
      {ai && !results.length && (
        <button className="btn w-full mt-2" onClick={() => add([...ids])}>
          <Plus />
          新建商场
        </button>
      )}
    </div>
  )
}
