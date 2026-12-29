import { useMemo, useState } from 'react'
import { Check, ListChecks } from 'lucide-react'
import { catalog, cities, matches, memoryIds, withRoster, type Profile } from '../lib/model'
import { detectCity, imageMatches } from '../lib/imageMatches'
import type { ImportPlan } from '../lib/chartFile'

export function ImageReview({
  profile,
  preferred,
  text,
  source,
  failed,
  apply,
}: {
  profile: Profile
  preferred: string
  text: string
  source: string
  failed: boolean
  apply: (p: ImportPlan) => void
}) {
  const [initial] = useState(() => detectCity(text, preferred, profile.malls))
  const [city, choose] = useState(initial.city)
  const [ids, set] = useState(() => new Set(initial.ids))
  const [query, search] = useState('')
  const found = useMemo(() => new Set(imageMatches(text, city, profile.malls)), [city, text, profile.malls])
  const list = useMemo(
    () =>
      [...catalog, ...profile.malls]
        .filter((m) => m.city === city)
        .sort((a, b) => Number(found.has(b.id)) - Number(found.has(a.id))),
    [city, profile.malls, found],
  )
  const visible = list.filter((m) => matches(m, query.trim()))
  const add = () =>
    apply({
      profile: withRoster(profile, city, [...memoryIds(profile, city), ...ids]),
      city,
      message: '',
      action: '',
    })
  return (
    <div className="image-review">
      <div className="review-info">
        <img src={source} alt="所选截图预览" />
        <div>
          <strong>
            {failed
              ? '未能加载文字识别'
              : found.size
                ? '识别出 ' + found.size + ' 家候选商场'
                : '未识别出匹配的商场'}
          </strong>
          <p>核对勾选，也可以手动补选。只加入名称，沿用已有分数或 AI 默认分。</p>
        </div>
      </div>
      <div className="review-fields">
        <select
          aria-label="图片中的城市"
          className="field"
          value={city}
          onChange={(e) => {
            choose(e.target.value)
            set(new Set(imageMatches(text, e.target.value, profile.malls)))
            search('')
          }}
        >
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          className="field"
          type="search"
          aria-label="补选图片中的商场"
          placeholder="搜索补选"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="review-list">
        {visible.map((m) => (
          <label key={m.id}>
            <input
              type="checkbox"
              checked={ids.has(m.id)}
              onChange={(e) => {
                const next = new Set(ids)
                if (e.target.checked) next.add(m.id)
                else next.delete(m.id)
                set(next)
              }}
            />
            <b>{m.name_zh}</b>
            {found.has(m.id) && (
              <span>
                <Check size={12} />
                识别
              </span>
            )}
            <small>{m.district}</small>
          </label>
        ))}
        {!visible.length && <p>没有匹配项。导入后可点「＋」新建。</p>}
      </div>
      <button className="btn primary w-full" disabled={!ids.size} onClick={add}>
        <ListChecks />
        加入记忆版 · {ids.size} 家
      </button>
    </div>
  )
}
