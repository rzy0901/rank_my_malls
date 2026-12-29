import { base, builtins, catalog, cities, validOrder, memoryIds, type Profile, type Scores } from './model'
import type { Survey } from './survey'

function check(ok: unknown): asserts ok {
  if (!ok) throw new Error('不支持的备份内容')
}
const label = (s: unknown, max: number) => typeof s === 'string' && !!s.trim() && s.length <= max
const object = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v)
const score = (v: number) => Number.isInteger(v) && v >= 0 && v <= 100
const basic = (s: Scores) => object(s) && base.every((d) => score(s[d.id]))

// Only import known scalar fields. User backups never provide an asset URL or alter catalog data.
export function mergeBackup(raw: string, current: Profile) {
  const input: Survey = JSON.parse(raw)
  check(input?.version === 1 && Array.isArray(input.dimensions) && Array.isArray(input.malls))
  check(object(input.memory) && object(input.extra))
  const merged: Profile = {
    dimensions: [...current.dimensions],
    malls: [...current.malls],
    memory: { ...current.memory },
    extra: { ...current.extra },
    selection: { ...current.selection },
    order: [...current.order],
  }
  const keys = new Map<string, string>([['food', 'food']])
  let added = 0
  for (const { id, name: original, low, high } of input.dimensions) {
    const name = original === '美食' ? '我的美食' : original
    check(typeof id === 'string' && /^dim_[a-z0-9_]+$/.test(id))
    check(label(name, 6) && label(low, 9) && label(high, 9) && low !== high)
    const same = [...builtins, ...merged.dimensions].find((d) => d.id === id || d.name === name)
    if (same) {
      if (same.low === low && same.high === high && same.id.startsWith('dim_')) keys.set(id, same.id)
      continue
    }
    merged.dimensions.push({ id, name, low, high })
    keys.set(id, id)
    added++
  }
  function extraValues(s: Scores) {
    check(object(s))
    const clean: Scores = {}
    for (const [key, v] of Object.entries(s)) {
      const id = keys.get(key)
      if (id) {
        check(score(v))
        clean[id] = v
      }
    }
    return clean
  }
  for (const m of input.malls) {
    check(m.custom === true && cities.some((c) => c.id === m.city))
    check(typeof m.id === 'string' && m.id.startsWith(m.city + '_local_') && /^[a-z0-9_]+$/.test(m.id))
    check(label(m.name_zh, 20) && (m.name_en === '' || label(m.name_en, 40)))
    check((m.district === '' || label(m.district, 20)) && basic(m.ai_default))
    check(!m.address || label(m.address, 80))
    if (
      [...catalog, ...merged.malls].some(
        (k) => k.id === m.id || (k.city === m.city && k.name_zh === m.name_zh),
      )
    )
      continue
    const { big, rich, chill } = m.ai_default
    merged.malls.push({
      id: m.id,
      city: m.city,
      name_zh: m.name_zh,
      name_en: m.name_en,
      district: m.district,
      address: m.address || '',
      ai_default: { big, rich, chill, ...extraValues(m.ai_default) },
      custom: true,
      logo_url: '',
      ai_note: '',
      updated_at: typeof m.updated_at === 'string' ? m.updated_at.slice(0, 10) : '',
    })
    added++
  }
  const known = new Set([...catalog, ...merged.malls].map((m) => m.id))
  for (const [id, saved] of Object.entries(input.memory)) {
    if (!known.has(id) || merged.memory[id]) continue
    check(
      basic({ big: saved.big, rich: saved.rich, chill: saved.chill }) &&
        typeof saved.updatedAt === 'string' &&
        Number.isFinite(Date.parse(saved.updatedAt)),
    )
    const { big, rich, chill, updatedAt } = saved
    merged.memory[id] = { big, rich, chill, updatedAt }
    added++
  }
  for (const [id, saved] of Object.entries(input.extra)) {
    if (!known.has(id)) continue
    const prev = merged.extra[id] ?? {}
    const next = { ...extraValues(saved), ...prev }
    if (Object.keys(next).length > Object.keys(prev).length) {
      merged.extra[id] = next
      added++
    }
  }
  for (const city of cities) {
    const ids = input.selection?.[city.id]
    if (ids !== undefined) check(Array.isArray(ids))
    const valid = new Set([...catalog, ...merged.malls].filter((m) => m.city === city.id).map((m) => m.id))
    const before = memoryIds(current, city.id)
    const incoming = ids ?? [
      ...Object.keys(input.memory),
      ...Object.keys(input.extra),
      ...input.malls.map((m) => m.id),
    ]
    const combined = [...new Set([...before, ...incoming.filter((id) => valid.has(id))])]
    if (combined.length > before.length || (ids && !current.selection[city.id])) {
      merged.selection[city.id] = combined
      added++
    }
  }
  if (!merged.order.length && Array.isArray(input.order)) {
    const order = input.order.map((k) => keys.get(k) ?? k)
    if (validOrder(order, [...builtins, ...merged.dimensions])) {
      merged.order = order
      added++
    }
  }
  return { merged, added }
}
