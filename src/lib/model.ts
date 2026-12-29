import cities from '../data/cities.json'
export { cities }
export type Scores = Record<string, number>
export type Mall = {
  id: string
  city: string
  name_zh: string
  name_en: string
  district: string
  logo_url: string
  ai_default: Scores
  ai_note: string
  updated_at: string
  custom?: boolean
}
export type PointMall = Mall & { score: Scores }
export type Dimension = { id: string; name: string; low: string; high: string }
export const base: Dimension[] = [
  { id: 'big', name: '体量', low: 'tiny', high: 'big' },
  { id: 'rich', name: '消费', low: 'cheap', high: 'rich' },
  { id: 'chill', name: '舒适度', low: 'chaotic', high: 'chill' },
]
export const catalog = Object.values(
  import.meta.glob<Mall[]>('../data/malls/*.json', { import: 'default', eager: true }),
).flat()
export type Memory = Record<string, { big: number; rich: number; chill: number; updatedAt: string }>
export type Profile = {
  memory: Memory
  extra: Record<string, Scores>
  dimensions: Dimension[]
  malls: Mall[]
}
export const empty = (): Profile => ({ memory: {}, extra: {}, dimensions: [], malls: [] })
export const limit = (v: number, min = 0, max = 100) => Math.min(max, Math.max(min, v))
export function reassign(axes: string[], slot: number, value: string) {
  const next = [...axes],
    other = axes.indexOf(value)
  if (other !== -1) next[other] = axes[slot]
  next[slot] = value
  return next
}
export function scores(m: Mall, p: Profile, personal: boolean): Scores {
  const saved = personal ? p.memory[m.id] : undefined
  const defaults = m.ai_default
  return {
    big: saved?.big ?? defaults.big,
    rich: saved?.rich ?? defaults.rich,
    chill: saved?.chill ?? defaults.chill,
    ...Object.fromEntries(
      p.dimensions.map((d) => [d.id, personal ? (p.extra[m.id]?.[d.id] ?? defaults[d.id] ?? 50) : 50]),
    ),
  }
}
export function edit(p: Profile, m: Mall, change: Scores) {
  const current = { ...scores(m, p, true), ...change }
  const { big, rich, chill, ...rest } = current
  const extra = { ...p.extra },
    memory = { ...p.memory }
  if (Object.keys(change).some((k) => base.some((d) => d.id === k)))
    memory[m.id] = { big, rich, chill, updatedAt: new Date().toISOString() }
  if (Object.keys(rest).length) extra[m.id] = rest
  return { ...p, memory, extra }
}
export function reset(p: Profile, id: string) {
  const extra = { ...p.extra },
    memory = { ...p.memory }
  delete extra[id]
  delete memory[id]
  return { ...p, memory, extra }
}
export function stats(malls: Mall[], p: Profile) {
  let distance = 0,
    max = 0,
    worst: Mall | undefined,
    changed = 0
  const all = malls.filter((m) => !m.custom)
  for (const m of all) {
    const s = scores(m, p, true),
      delta = base.reduce((sum, d) => sum + Math.abs(s[d.id] - m.ai_default[d.id]), 0) / 3
    distance += delta
    if (delta > 0) changed++
    if (delta > max) {
      worst = m
      max = delta
    }
  }
  return { worst, changed, percent: +(100 - distance / Math.max(all.length, 1)).toFixed(2) }
}
export function uid(prefix: string) {
  return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
}
export const tiers: Record<string, string[]> = {
  big: ['迷你', '适中', '大型'],
  rich: ['亲民', '适中', '高端'],
  chill: ['拥挤', '适中', '松弛'],
}
export const colors = ['#ff7665', '#f8b537', '#25bf94']
export const tier = (s: number) => (s < 34 ? 0 : s < 67 ? 1 : 2)
