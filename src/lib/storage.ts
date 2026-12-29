import { empty, type Profile } from './model'
const prefix = 'mall-compass.v1.'
export function load() {
  const data = empty()
  try {
    for (const key of Object.keys(data) as (keyof Profile)[]) {
      const raw = localStorage.getItem(prefix + key)
      if (!raw) continue
      const v = JSON.parse(raw)
      if (v && typeof v === 'object' && Array.isArray(data[key]) === Array.isArray(v)) data[key] = v
    }
    // Keep pre-existing user scores separate from the new built-in food estimates.
    for (const dim of data.dimensions) if (dim.name === '美食') dim.name = '我的美食'
    return { data, saved: true }
  } catch {
    return { data, saved: false }
  }
}
export function save(data: Profile) {
  try {
    for (const [key, value] of Object.entries(data)) {
      const str = JSON.stringify(value)
      if (str !== localStorage.getItem(prefix + key)) localStorage.setItem(prefix + key, str)
    }
    return true
  } catch {
    return false
  }
}
