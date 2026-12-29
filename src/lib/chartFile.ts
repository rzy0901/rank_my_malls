import {
  base,
  builtins,
  catalog,
  cities,
  edit,
  memoryIds,
  uid,
  withRoster,
  type Dimension,
  type Mall,
  type PointMall,
  type Profile,
  type Scores,
} from './model'

// iTXt is a standard, uncompressed UTF-8 PNG chunk. The payload deliberately contains
// only the labels, dimensions and scores drawn in the picture. No local profile,
// unplotted malls, addresses, internal personal IDs or edit timestamps are included.
type ChartFile = {
  format: 'city-malls-1'
  city: string
  mode: number
  axes: Dimension[]
  rows: { id?: string; name: string; values: number[] }[]
}
const encoder = new TextEncoder()
const keyword = encoder.encode('City Malls Compass\0\0\0\0\0')
const signature = [137, 80, 78, 71, 13, 10, 26, 10]
const maxBytes = 1024 * 1024
function crc32(data: Uint8Array) {
  let n = 0xffffffff
  for (const b of data) {
    n ^= b
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0)
  }
  return (n ^ 0xffffffff) >>> 0
}
export function chartData(malls: PointMall[], dims: Dimension[], mode: number): ChartFile {
  // In 2D the third dimension appears as a colour dot.
  const axes = dims.slice(0, mode === 1 ? 1 : 3).map(({ id, name, low, high }) => ({ id, name, low, high }))
  return {
    format: 'city-malls-1',
    city: malls[0]?.city ?? '',
    mode,
    axes,
    rows: malls.map((m) => ({
      id: m.custom ? undefined : m.id,
      name: m.name_zh,
      values: axes.map((d) => m.score[d.id]),
    })),
  }
}
export function attachChart(image: Blob, chart: ChartFile) {
  const data = encoder.encode(JSON.stringify(chart))
  if (!chart.rows.length || data.length + keyword.length > maxBytes) return image
  const size = data.length + keyword.length
  const chunk = new Uint8Array(12 + size)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, size)
  chunk.set(encoder.encode('iTXt'), 4)
  chunk.set(keyword, 8)
  chunk.set(data, 8 + keyword.length)
  view.setUint32(8 + size, crc32(chunk.subarray(4, size + 8)))
  // Canvas places IEND last. Keep the IDAT stream intact, including its CRC.
  return new Blob([image.slice(0, -12), chunk, image.slice(-12)], { type: 'image/png' })
}
export function readChart(buffer: ArrayBuffer): unknown | undefined {
  const bytes = new Uint8Array(buffer)
  if (!signature.every((b, i) => bytes[i] === b)) return
  const view = new DataView(buffer)
  for (let offset = 8; offset + 12 <= buffer.byteLength;) {
    const size = view.getUint32(offset)
    const end = offset + 8 + size
    if (end + 4 > buffer.byteLength) throw Error('图片不完整')
    const kind = view.getUint32(offset + 4)
    if (kind === 0x49454e44) return
    if (
      kind === 0x69545874 &&
      size >= keyword.length &&
      keyword.every((b, i) => bytes[offset + 8 + i] === b)
    ) {
      if (size > maxBytes || view.getUint32(end) !== crc32(bytes.subarray(offset + 4, end)))
        throw Error('图表数据已损坏')
      return JSON.parse(
        new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(offset + 8 + keyword.length, end)),
      )
    }
    offset = end + 4
  }
  return
}

export type ImportPlan = { profile: Profile; city?: string; mode?: number; message: string; action: string }
const okLabel = (v: unknown, len: number): v is string =>
  typeof v === 'string' && !!v.trim() && v.length <= len && !/[\u0000-\u001f]/.test(v)
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('图表格式错误')
}

export function restoreChart(raw: unknown, profile: Profile): ImportPlan {
  const chart = raw as ChartFile
  const place = cities.find((c) => c.id === chart?.city)
  check(place && chart.format === 'city-malls-1' && [1, 2, 3].includes(chart.mode))
  check(Array.isArray(chart.axes) && chart.axes.length === (chart.mode === 1 ? 1 : 3))
  check(Array.isArray(chart.rows) && chart.rows.length > 0 && chart.rows.length <= 1000)
  const dimensions = [...profile.dimensions]
  const ids = chart.axes.map((d) => {
    check(typeof d?.id === 'string')
    const standard = builtins.find((x) => x.id === d.id)
    if (standard) return standard.id
    check(
      /^dim_[a-z0-9_]+$/.test(d.id) &&
        okLabel(d.name, 6) &&
        okLabel(d.low, 9) &&
        okLabel(d.high, 9) &&
        d.low !== d.high,
    )
    const same = dimensions.find((x) => x.name === d.name && x.low === d.low && x.high === d.high)
    if (same) return same.id
    const taken = [...builtins, ...dimensions]
    let name = d.name
    for (let i = 2; taken.some((x) => x.name === name); i++)
      name = d.name.slice(0, 6 - String(i).length) + i
    const id = uid('dim')
    dimensions.push({ id, name, low: d.low, high: d.high })
    return id
  })
  check(new Set(ids).size === ids.length)
  const order = [...new Set([...ids, ...base.map((d) => d.id)])].slice(0, 3)
  let draft: Profile = { ...profile, dimensions, order, malls: [...profile.malls] }
  const before = memoryIds(profile, chart.city)
  const incoming = new Set<string>()
  let protectedCount = 0
  for (const { id, name, values } of chart.rows) {
    check(
      okLabel(name, 40) &&
        Array.isArray(values) &&
        values.length === ids.length &&
        values.every((n) => Number.isInteger(n) && n >= 0 && n <= 100),
    )
    const scores = Object.fromEntries(ids.map((key, i) => [key, values[i]]))
    let m: Mall | undefined
    if (id !== undefined) {
      m = catalog.find((m) => m.city === chart.city && m.id === id)
      check(m)
    } else {
      check(okLabel(name, 20))
      m = [...catalog, ...draft.malls].find(
        (m) => m.city === chart.city && m.name_zh.toLowerCase() === name.toLowerCase(),
      )
      if (!m) {
        m = {
          id: uid(chart.city + '_local'),
          city: chart.city,
          custom: true,
          name_zh: name,
          name_en: '',
          address: '',
          district: '',
          logo_url: '',
          ai_note: '',
          ai_default: { big: 50, rich: 50, chill: 50, food: 50, ...scores },
          updated_at: new Date().toISOString().slice(0, 10),
        }
        draft.malls.push(m)
      }
    }
    check(!incoming.has(m.id))
    incoming.add(m.id)
    const changes: Scores = {}
    let kept = false
    for (const [key, value] of Object.entries(scores)) {
      const prev = base.some((d) => d.id === key)
        ? profile.memory[m.id]?.[key as 'rich' | 'big' | 'chill']
        : profile.extra[m.id]?.[key]
      if (prev !== undefined) {
        if (prev !== value) kept = true
        continue
      }
      if ((m.ai_default[key] ?? 50) !== value) changes[key] = value
    }
    if (kept) protectedCount++
    if (Object.keys(changes).length) draft = edit(draft, m, changes)
  }
  return {
    profile: withRoster(draft, chart.city, [...before, ...incoming]),
    city: chart.city,
    mode: chart.mode,
    message:
      place.name +
      ' · ' +
      chart.mode +
      'D · ' +
      incoming.size +
      ' 家商场。恢复图中的坐标轴和评分。' +
      (protectedCount ? '其中 ' + protectedCount + ' 家保留你已改过的分数。' : '') +
      (before.length ? '原清单会保留。' : ''),
    action: '确认导入记忆版',
  }
}
