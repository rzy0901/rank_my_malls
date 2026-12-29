// Run against the built preview so regenerating a guide never reloads the recording page.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const output = 'public/guide'
mkdirSync(output, { recursive: true })
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({ args: ['--disable-webgl'] })
const url = process.env.GUIDE_URL || 'http://127.0.0.1:4173/'
const names = process.argv.slice(2)
async function record(name, run, limited = false) {
  if (names.length && !names.includes(name)) return
  const p = await browser.newPage({ viewport: { width: 390, height: 766 }, deviceScaleFactor: 1 })
  p.setDefaultTimeout(10000)
  const frames = []
  if (limited)
    await p.addInitScript(() =>
      localStorage.setItem(
        'mall-compass.v1.selection',
        JSON.stringify({
          hk: [
            'festival_walk',
            'harbour_city',
            'elements',
            'airside',
            'langham_place',
            'dragon_centre',
            'stanley_plaza',
            'golden',
            'pmq',
            'sino_centre',
            'mega_box',
            'fortune',
            'kwai_chung',
          ].map((k) => 'hk_' + k),
        }),
      ),
    )
  await p.goto(url)
  await p.waitForSelector('[data-mall]')
  await p.waitForTimeout(300)
  const L = (s) => (typeof s === 'string' ? p.locator(s) : s)
  async function paint(x, y, press) {
    await p.evaluate(
      ([x, y, down]) => {
        let dot = document.getElementById('tap')
        if (!dot) {
          dot = document.createElement('span')
          dot.id = 'tap'
        }
        const el = document.querySelector('dialog[open]') || document.body
        if (dot.parentNode !== el) el.appendChild(dot)
        dot.style.cssText =
          'position:fixed;z-index:1000;pointer-events:none;border-radius:50%;border:2px solid #2556ef;background:' +
          (down ? '#315efa66' : '#315efa20') +
          ';box-shadow:0 0 0 4px #315efa20;transform:translate(-50%,-50%);width:' +
          (down ? 22 : 30) +
          'px;aspect-ratio:1;left:' +
          x +
          'px;top:' +
          y +
          'px'
      },
      [x, y, press],
    )
  }
  async function frame(n = 1, keep = false) {
    if (!keep) await p.evaluate(() => document.getElementById('tap')?.remove())
    await p.waitForTimeout(62)
    const buf = await p.screenshot({ animations: 'disabled' })
    for (let i = 0; i < n; i++) frames.push(buf)
  }
  async function center(el) {
    const l = L(el)
    await l.scrollIntoViewIfNeeded()
    const r = await l.boundingBox()
    if (!r) throw Error('Hidden target ' + el)
    return [r.x + r.width / 2, r.y + r.height / 2]
  }
  async function tap(el, n = 5) {
    const [x, y] = await center(el)
    await paint(x, y, false)
    await frame(2, true)
    await paint(x, y, true)
    await frame(1, true)
    await L(el).click()
    await frame(n)
  }
  async function fill(el, v) {
    const [x, y] = await center(el)
    await paint(x, y, false)
    await frame(2, true)
    await L(el).fill(v)
    await frame(4)
  }
  async function drag(el, dx, dy, steps = 13, from) {
    const [x, y] = from || (await center(el))
    await p.mouse.move(x, y)
    await paint(x, y, false)
    await frame(3, true)
    await p.mouse.down()
    for (let i = 1; i <= steps; i++) {
      const k = (1 - Math.cos((Math.PI * i) / steps)) / 2,
        xx = x + dx * k,
        yy = y + dy * k
      await p.mouse.move(xx, yy)
      await paint(xx, yy, true)
      await frame(1, true)
    }
    await p.mouse.up()
    await p.mouse.move(0, 0)
    await frame(7)
  }
  await frame(6)
  await run({ p, L, tap, fill, drag, frame, center })
  await frame(8)
  const target = output + '/' + name + '.gif'
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      'image2pipe',
      '-framerate',
      '7',
      '-vcodec',
      'png',
      '-i',
      'pipe:0',
      '-filter_complex',
      'split[a][b];[a]palettegen=max_colors=192:stats_mode=diff[palette];[b][palette]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
      '-loop',
      '0',
      target,
    ],
    { input: Buffer.concat(frames), maxBuffer: 1024 * 1024 * 30, windowsHide: true },
  )
  writeFileSync('test-results/demo-' + name + '.png', frames.at(-1))
  console.log(name, frames.length, 'frames')
  await p.close()
}
try {
  await record('pick', async ({ tap, fill, L }) => {
    await tap('[data-scope=large]')
    await tap('[data-scope=popular]')
    await tap('.pick-btn')
    await fill('.picker input[type=search]', '东港城')
    await tap('.choices input')
    await tap('.picker .primary')
    await tap(L('.versions button').nth(1))
    await tap('.empty .primary')
    await tap('.pick-btn')
    await tap('.quick button:last-of-type')
    for (const i of [0, 1, 2, 4]) await tap(L('.choices input').nth(i), 3)
    await tap('.picker .primary')
  })
  await record(
    'rank',
    async ({ p, tap, L, drag }) => {
      await tap('.mode button:first-child')
      await tap('.axisbtn')
      await tap(L('.axisoptions button').filter({ hasText: '美食' }))
      const box = await L('.rank-row input').first().boundingBox()
      await drag('', -95, 0, 12, [box.x + box.width - 9, box.y + box.height / 2])
      await tap(L('.extend').first())
      await tap('.extend')
      await p.waitForSelector('[data-plot="3d"]')
    },
    true,
  )
  await record(
    'axes',
    async ({ tap, L, fill }) => {
      await tap('.settings')
      await fill(L('dialog form input').nth(0), '交通')
      await fill(L('dialog form input').nth(1), '不便')
      await fill(L('dialog form input').nth(2), '直达')
      await tap(L('.slot button').nth(1))
      await tap('dialog .primary')
      await tap(L('.axisbtn').first())
      await tap(L('.axisoptions button').nth(1))
    },
    true,
  )
  await record(
    'add',
    async ({ tap, fill, L, drag }) => {
      await tap('.head-actions .add')
      await fill(L('dialog input').first(), '海风广场')
      await fill(L('dialog input').nth(1), 'Harbour Plaza')
      await fill(L('dialog input').nth(2), '九龙')
      await drag(L('dialog input[type=range]').nth(2), 104, 0, 7)
      await tap('dialog .primary')
      await tap('aside .icon')
    },
    true,
  )
  await record(
    'drag',
    async ({ tap, drag, L }) => {
      await drag('[data-mall=hk_festival_walk]', -102, 86)
      await tap('[data-mall=hk_festival_walk]')
      const slider = L('aside input').nth(2)
      const b = await slider.boundingBox()
      await drag(slider, -70, 0, 9, [b.x + b.width * 0.73, b.y + b.height / 2])
      await tap(L('aside .btn').first())
      await tap('aside .icon')
    },
    true,
  )
  await record(
    'orbit',
    async ({ p, tap, drag, L }) => {
      await tap(L('.mode button').nth(2))
      await p.waitForSelector('[data-plot="3d"]')
      await drag('', 176, 39, 24, [80, 282])
      await tap(L('.views button').nth(2))
      await tap(L('.views button').nth(0))
      await tap('[data-mall=hk_airside]')
    },
    true,
  )
  await record('maps', async ({ p, tap, fill, L }) => {
    await tap('.finder .searchbox button:first-child')
    await fill('.finder input', '东港城')
    await tap(L('.finder .popup button').first())
    await tap('.place button')
    await p.waitForTimeout(400)
  })
  await record(
    'reset',
    async ({ p, tap, L }) => {
      await tap('.reset-all')
      await tap(L('dialog .seg button').last())
      await tap(L('dialog .seg button').first())
      await tap('.clear-profile')
      await p.waitForSelector('.empty')
      await tap(L('.versions button').first())
      await p.waitForSelector('[data-scope=popular][aria-pressed=true]')
    },
    true,
  )
  await record('import', async ({ p, tap, frame, L }) => {
    await tap('[data-scope=large]')
    await tap('.head-actions .primary')
    const preview = L('.picture-window img')
    await preview.waitFor()
    await frame(7)
    const base64 = await preview.evaluate(async (img) => {
      const blob = await (await fetch(img.src)).blob()
      return new Promise((ok) => {
        const reader = new FileReader()
        reader.onload = () => ok(reader.result.split(',')[1])
        reader.readAsDataURL(blob)
      })
    })
    await tap('dialog .icon')
    await tap('[data-scope=popular]')
    await tap('.bring-in')
    await frame(6)
    await p.locator('.import-box input').setInputFiles({
      name: '香港商场罗盘.png',
      mimeType: 'image/png',
      buffer: Buffer.from(base64, 'base64'),
    })
    await p.waitForSelector('.import-box .primary')
    await frame(8)
    await tap('.import-box .primary')
  })
} finally {
  await browser.close()
}
