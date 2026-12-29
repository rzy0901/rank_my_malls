import test from 'node:test'
import assert from 'node:assert/strict'
import { pack, overlap, separate3D } from '../src/lib/layout.ts'
import { readFileSync } from 'node:fs'
const malls = (city) => JSON.parse(readFileSync('src/data/malls/' + city + '.json'))
const sizes = [
  [1360, 610],
  [740, 425],
  [380, 530],
  [324, 360],
  [300, 188],
  [810, 240],
]
function check(points, width, height) {
  for (const [i, a] of points.entries()) {
    assert.ok(
      a.x - a.w / 2 >= -1e-4 &&
        a.y - a.h / 2 >= -1e-4 &&
        a.x + a.w / 2 < width + 0.0001 &&
        a.y + a.h / 2 < height + 0.0001,
      JSON.stringify(a),
    )
    for (const b of points.slice(i + 1)) assert.equal(overlap(a, b), false, a.id + ' and ' + b.id)
  }
}
for (const city of ['hk', 'sz']) {
  const ms = malls(city)
  test(city + ' dataset keys, unique identifiers, percentiles and PNGs', () => {
    assert.ok(ms.length >= 100)
    assert.equal(new Set(ms.map((m) => m.id)).size, ms.length)
    for (const m of ms) {
      assert.equal(m.city, city)
      assert.ok(m.address && m.region)
      if (city === 'hk') {
        assert.ok(m.location.lat > 22.1 && m.location.lat < 22.6)
        assert.ok(m.location.lon > 113.8 && m.location.lon < 114.5)
      }
      if (m.amapId) assert.match(m.amapId, /^B[A-Z0-9]{9}$/)
      assert.ok(m.ai_note && m.name_zh && m.name_en && m.district)
      assert.ok(m.logo_url.startsWith('/logos/' + city + '/'))
      assert.equal(readFileSync('public' + m.logo_url).toString('ascii', 1, 4), 'PNG')
    }
    for (const d of ['rich', 'big', 'chill', 'food'])
      assert.deepEqual(
        ms.map((m) => m.ai_default[d]).sort((a, b) => a - b),
        ms.map((_, i) => Math.round((i * 100) / (ms.length - 1))),
      )
  })
  test(city + ' all twelve ordered 2D pairs with pinned cards', () => {
    for (const x of ['rich', 'big', 'chill', 'food'])
      for (const y of ['rich', 'big', 'chill', 'food'])
        if (x !== y)
          for (const [w, h] of sizes) {
            const input = ms.map((m, i) => ({
              id: m.id,
              w: w > 800 ? 108 + (i % 32) : 60 + (i % 29),
              h: w > 800 ? 46 : 30,
              x: 45 + ((w - 90) * m.ai_default[x]) / 100,
              y: 32 + ((h - 64) * m.ai_default[y]) / 100,
            }))
            for (const pin of [undefined, input[8].id]) {
              const packed = pack(input, w, h, [], pin, 4)
              assert.equal(packed.length, ms.length)
              check(packed, w, h)
              if (pin)
                assert.equal(
                  packed.find((l) => l.id === pin).x,
                  Math.max(input[8].w / 2, Math.min(w - input[8].w / 2, input[8].x)),
                )
            }
          }
  })
}
test('coincident 3D clusters preserve a minimum gap even at the walls', () => {
  for (const n of [-50, 0, 50]) {
    const raw = Array.from({ length: 56 }, () => ({ x: n, y: n, z: n }))
    const out = separate3D(raw, 12)
    for (const [i, a] of out.entries()) {
      assert.equal(raw[i].x, n)
      assert.ok(Object.values(a).every((v) => Math.abs(v) <= 50))
      for (const b of out.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) >= 11.9999)
    }
  }
})
test('project a full orbit of 3D camera angles with mixed label sizes', () => {
  const samples = malls('hk').map((m) => m.ai_default)
  const nodes = separate3D(samples.map((p) => ({ x: p.big - 50, y: p.rich - 50, z: p.chill - 50 })))
  for (const [w, h] of sizes.slice(0, 4))
    for (let a = 0; a < 360; a += 3)
      for (const b of [0, 0.5, 1.5]) {
        const theta = (a * Math.PI) / 180,
          k = Math.min(w, h) / 175
        const input = nodes.map((p, i) => ({
          id: String(i),
          w: w > 800 ? 108 + (i % 32) : 60 + (i % 29),
          h: w > 800 ? 46 : 30,
          x: w / 2 + (p.x * Math.cos(theta) - p.z * Math.sin(theta)) * k,
          y:
            h / 2 - (p.y * Math.cos(b) - (p.z * Math.cos(theta) + p.x * Math.sin(theta)) * Math.sin(b)) * k,
        }))
        check(pack(input, w, h, [], undefined, 4), w, h)
      }
})
test('stress: 80 labels at one point in a narrow viewport', () => {
  const labels = Array.from({ length: 80 }, (_, i) => ({ x: 150, y: 120, w: 75, h: 30, id: String(i) }))
  check(pack(labels, 300, 300), 300, 300)
})
