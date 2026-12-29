import { catalog, cities, type Mall } from './model'

const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^a-z0-9\u3400-\u9fff]/g, '')
// Match the longest name at each position, e.g. 光明大仟里 must not also
// include the Bao'an branch. Never derive scores from pixel positions.
export function imageMatches(text: string, city: string, personal: Mall[]) {
  const candidates = [...catalog, ...personal].filter((m) => m.city === city)
  const words = candidates
    .flatMap((m) =>
      [m.name_zh, m.name_en, ...(m.aliases ?? [])].map((name) => ({ id: m.id, key: normalize(name) })),
    )
    .filter(({ key }) => key.length >= (/[\u3400-\u9fff]/.test(key) ? 2 : 3))
    .sort((a, b) => b.key.length - a.key.length)
  const matched = new Set<string>()
  for (const line of text.split(/\r?\n/)) {
    let s = normalize(line)
    if (!s) continue
    for (const { id, key } of words) {
      if (s.includes(key)) {
        matched.add(id)
        s = s.replaceAll(key, '|')
      }
    }
  }
  return [...matched]
}
export function detectCity(text: string, preferred: string, personal: Mall[]) {
  const options = cities.map((c) => ({ city: c.id, ids: imageMatches(text, c.id, personal) }))
  const current = options.find((o) => o.city === preferred) ?? options[0]
  return options.reduce((best, o) => (o.ids.length > best.ids.length ? o : best), current)
}
