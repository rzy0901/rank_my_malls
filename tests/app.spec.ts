import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
async function start(p: Page) {
  await p.goto('./')
  await expect(p.locator('[data-mall]')).toHaveCount(28)
  await p.locator('[data-scope=all]').click()
  await expect(p.locator('svg[data-plot] [data-box]')).toHaveCount(100)
}
async function axis(p: Page, i: number, name: string) {
  const a = p.locator('.axis').nth(i)
  await a.locator('.axisbtn').click()
  await a.locator('.axisoptions b').getByText(name, { exact: true }).click()
}
async function layout(p: Page, min = 100) {
  const data = await p.evaluate(() => {
    const rects = Array.from(document.querySelectorAll('[data-box]')).map((el) =>
      el.getBoundingClientRect(),
    )
    const view = document.querySelector('.surface')!.getBoundingClientRect()
    let collision = 0,
      cut = 0
    rects.forEach((a, i) => {
      if (
        a.top < view.top - 0.2 ||
        a.left < view.left - 0.2 ||
        a.right > view.right + 0.2 ||
        a.bottom > view.bottom + 0.2
      )
        cut++
      for (const b of rects.slice(i + 1))
        if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) collision++
    })
    return { n: rects.length, collision, cut }
  })
  expect(data.collision).toBe(0)
  expect(data.cut).toBe(0)
  expect(data.n).toBeGreaterThanOrEqual(min)
}
test('software projection on small WebViews keeps the chart visible beside sliders', async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (kind: string, ...args: unknown[]) {
        return kind.startsWith('webgl') ? null : Reflect.apply(original, this, [kind, ...args])
      },
    })
  })
  await p.setViewportSize({ width: 320, height: 568 })
  await start(p)
  await p.locator('[data-mall=hk_elements]').click()
  await expect(p.locator('aside')).toBeVisible()
  await layout(p)
  await p.getByText('3D', { exact: true }).click()
  await expect(p.locator('[data-drop]')).toHaveCount(100)
  await expect(p.locator('.surface canvas')).toHaveCount(0)
  await layout(p)
  await p.locator('aside input').first().press('End')
  await expect(p.locator('aside output').first()).toHaveText('100')
  await layout(p)
  await p.locator('aside .icon').click()
  const before = await p.locator('[data-mall=hk_elements]').getAttribute('transform')
  const surface = await center(p, '.surface')
  await p.mouse.move(surface.x - 80, surface.y - 28)
  await p.mouse.down()
  await p.mouse.move(surface.x + 55, surface.y + 43, { steps: 15 })
  await p.mouse.up()
  await expect(p.locator('[data-mall=hk_elements]')).not.toHaveAttribute('transform', before!)
  await layout(p)
})
async function center(p: Page, selector: string) {
  const b = await p.locator(selector).boundingBox()
  if (!b) throw Error(selector + ' missing')
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}
async function png(p: Page) {
  const [d] = await Promise.all([p.waitForEvent('download'), p.locator('.head-actions .primary').click()])
  const bytes = readFileSync(await d.path())
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
  expect(bytes.length).toBeGreaterThan(50000)
  expect(bytes.readUInt32BE(16)).toBeGreaterThan(1400)
}
test('2D all ordered axes and implicit swaps in both cities', async ({ page: p }) => {
  await start(p)
  for (const city of ['hk', 'sz']) {
    if (city === 'sz') {
      await p.locator('.citybtn').click()
      await p.getByText('深圳', { exact: false }).first().click()
      await p.locator('[data-scope=all]').click()
    }
    for (const [i, name, x, y] of [
      [0, '消费', 'rich', 'big'],
      [1, '舒适度', 'rich', 'chill'],
      [0, '舒适度', 'chill', 'rich'],
      [1, '体量', 'chill', 'big'],
      [1, '舒适度', 'big', 'chill'],
      [1, '消费', 'big', 'rich'],
      [0, '美食', 'many options', 'rich'],
      [1, '美食', 'rich', 'many options'],
      [0, '舒适度', 'chill', 'many options'],
      [0, '美食', 'many options', 'chill'],
      [1, '体量', 'many options', 'big'],
      [1, '美食', 'big', 'many options'],
      [1, '消费', 'big', 'rich'],
    ] as const) {
      await axis(p, i, name)
      await expect(p.locator('[data-axis=axis1]')).toHaveText(x)
      await expect(p.locator('[data-axis=axis2]')).toHaveText(y)
      if (x === 'many options') await expect(p.locator('[data-axis=axis0]')).toHaveText('few options')
      if (y === 'many options') await expect(p.locator('[data-axis=axis3]')).toHaveText('few options')
      await layout(p)
    }
    await p.locator('.swap').click()
    await expect(p.locator('[data-axis=axis1]')).toHaveText('rich')
    await p.locator('.swap').click()
  }
  await png(p)
})
test('drag changes selected dimensions only, restores defaults, JSON and persistence', async ({
  page: p,
}) => {
  await start(p)
  await axis(p, 1, '舒适度')
  const id = 'hk_festival_walk',
    selector = '[data-mall=' + id + ']'
  const a = await center(p, selector)
  await p.mouse.move(a.x, a.y)
  await p.mouse.down()
  await p.mouse.move(a.x - 160, a.y + 112, { steps: 10 })
  await p.mouse.up()
  const memory = async () =>
    p.evaluate(() => JSON.parse(localStorage.getItem('mall-compass.v1.memory') || '{}'))
  const record = (await memory())[id]
  expect(Object.keys(record).sort()).toEqual(['big', 'chill', 'rich', 'updatedAt'])
  const original = JSON.parse(readFileSync('src/data/malls/hk.json', 'utf8'))[0].ai_default
  expect(record.big).toBeLessThan(original.big)
  expect(record.chill).toBeLessThan(original.chill)
  expect(record.rich).toBe(original.rich)
  await expect(p.locator('.worst')).toContainText('又一城')
  await p.reload()
  await p.locator('.versions button').nth(1).click()
  await p.locator(selector).click()
  await expect(p.locator('aside output').first()).toHaveText(String(record.big))
  await p.locator('.versions button').first().click()
  await expect(p.locator('aside output').first()).toHaveText(String(original.big))
  await p.locator('.versions button').nth(1).click()
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator('.json').click()])
  expect(JSON.parse(readFileSync(await file.path(), 'utf8')).memory[id]).toEqual(record)
  await p.getByText('恢复该商场 AI 默认值').click()
  expect((await memory())[id]).toBeUndefined()
  await expect(p.locator('.metric .blue').last()).toHaveText('100%')
})
test('3D rotate, inspect every rendered frame, camera shortcuts, zoom, slider and export', async ({
  page: p,
}) => {
  await start(p)
  await p.getByText('3D', { exact: true }).click()
  await expect(p.locator('[data-drop]')).toHaveCount(100)
  await p.waitForTimeout(900)
  await p.evaluate(() => {
    const stats = { frames: 0, overlap: 0, min: 100, moves: new Set<number>() }
    Object.assign(window, { stats })
    function tick() {
      const boxes = Array.from(document.querySelectorAll('[data-box],[data-axis]')).map((el) =>
        el.getBoundingClientRect(),
      )
      if (!boxes.length) return
      stats.frames++
      stats.moves.add(Math.round(boxes[6].x))
      stats.min = Math.min(stats.min, boxes.length - 6)
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(i + 1))
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) stats.overlap++
      requestAnimationFrame(tick)
    }
    tick()
  })
  const c = await center(p, '.surface')
  await p.mouse.move(c.x - 512, c.y - 100)
  await p.mouse.down()
  for (let i = 0; i < 55; i++) await p.mouse.move(c.x - 512 + i * 18, c.y + Math.sin(i / 9) * 160 - 100)
  await p.mouse.up()
  for (const mode of ['俯视', '正视', '等轴测']) {
    await p.getByText(mode, { exact: true }).click()
    await p.waitForTimeout(200)
    await layout(p)
  }
  const stats = await p.evaluate(() => {
    const info = (
      window as unknown as { stats: { moves: Set<number>; overlap: number; min: number; frames: number } }
    ).stats
    return { ...info, moves: info.moves.size }
  })
  console.log('Orbit metrics', stats)
  expect(stats.overlap).toBe(0)
  expect(stats.min).toBe(100)
  expect(stats.moves).toBeGreaterThan(8)
  await p.mouse.move(c.x, c.y)
  await p.mouse.wheel(0, -90)
  await expect(p.locator('.percent')).not.toHaveText('100%')
  await p.getByText('等轴测').click()
  await p.waitForTimeout(300)
  await p.locator('[data-mall=hk_festival_walk]').click()
  await expect(p.locator('aside')).toBeVisible()
  await expect(p.locator('[data-projection]')).toHaveCount(3)
  const range = p.locator('aside input').nth(2)
  await range.press('Home')
  await expect(p.locator('aside output').nth(2)).toHaveText('0')
  await layout(p)
  await p.locator('aside .icon').click()
  await png(p)
})
test('custom mall and dimension persist separately, edit and delete', async ({ page: p }) => {
  await start(p)
  await p.getByLabel('添加商场').click()
  await p.locator('dialog input').first().fill('测试中心')
  await p.locator('dialog form button').click()
  await expect(p.locator('aside')).toContainText('测试中心')
  await expect(p.locator('aside .avatar')).toHaveText('测')
  await p.locator('aside .icon').click()
  await p.getByLabel('管理维度').click()
  for (const [i, v] of ['交通', '不便', '直达'].entries()) await p.locator('dialog input').nth(i).fill(v)
  await p.getByText('添加维度', { exact: true }).click()
  await expect(p.locator('[data-axis=axis1]')).toHaveText('直达')
  await p.locator('[data-mall^=hk_local]').click()
  await p.locator('aside input').last().press('End')
  await p.reload()
  await p.locator('.versions button').nth(1).click()
  await p.locator('.finder input').fill('测试中心')
  await p.locator('.finder input').press('Enter')
  await expect(p.locator('aside output').last()).toHaveText('100')
  await p.getByText('删除这家商场').click()
  await p.getByText('再次点击确认删除').click()
  await expect(p.locator('[data-box]')).toHaveCount(100)
})
test('transfer JSON between browsers, reject invalid data and preserve local records', async ({
  page: p,
  browser,
  baseURL,
}) => {
  await start(p)
  await p.locator('[data-mall=hk_elements]').click()
  await p.locator('aside input').first().press('Home')
  await p.locator('aside .icon').click()
  await p.locator('[data-mall=hk_airside]').click()
  await p.locator('aside input').first().press('Home')
  const [file] = await Promise.all([p.waitForEvent('download'), p.locator('.json').click()])
  const other = await browser.newPage({ baseURL })
  try {
    await start(other)
    await other.locator('[data-mall=hk_elements]').click()
    await other.locator('aside input').first().press('End')
    await other.locator('.helpbtn').click()
    await other.getByText('导出与换设备', { exact: false }).first().click()
    const input = other.locator('input[type=file]')
    await input.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
    await expect(other.locator('.import-status')).toContainText('无法读取')
    await input.setInputFiles(await file.path())
    await expect(other.locator('.import-status')).toContainText('可合并')
    await other.getByRole('button', { name: '确认合并', exact: true }).click()
    await expect(other.locator('aside output').first()).toHaveText('100')
    await other.locator('[data-mall=hk_airside]').click()
    await expect(other.locator('aside output').first()).toHaveText('0')
  } finally {
    await other.close()
  }
})
test('missing and invalid PNGs display a bilingual badge', async ({ page: p }) => {
  await p.route('**/assets/icons-hk-*.json', (r) => r.fulfill({ status: 503 }))
  await p.route('**/logos/hk/festival_walk.png', (r) => r.fulfill({ status: 404 }))
  await p.route('**/logos/hk/elements.png', (r) => r.fulfill({ contentType: 'image/png', body: 'bad' }))
  await start(p)
  await expect(p.locator('[data-mall] image')).toHaveCount(98)
  await expect(p.locator('[data-mall=hk_festival_walk]')).toContainText('Festival Walk')
  await expect(p.locator('[data-mall=hk_elements]')).toContainText('圆方')
})
test.describe(
  'touch browser',
  {
    tag: '@mobile',
  },
  () => {
    test.use({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    })
    test('drag, pinch, tap, rotate and preview PNG', async ({ page: p }) => {
      await start(p)
      await layout(p)
      const session = await p.context().newCDPSession(p)
      const touch = (
        type: 'touchStart' | 'touchMove' | 'touchEnd',
        touchPoints: { x: number; y: number }[],
      ) => session.send('Input.dispatchTouchEvent', { type, touchPoints })
      const card = '[data-mall=hk_airside]'
      const a = await center(p, card)
      await touch('touchStart', [a])
      await touch('touchMove', [{ x: a.x - 64, y: a.y - 42 }])
      await touch('touchEnd', [])
      await expect(p.locator('.versions button').nth(1)).toHaveAttribute('aria-pressed', 'true')
      await expect(p.locator('.worst')).toContainText('AIRSIDE')
      await touch('touchStart', [
        { x: 80, y: 390 },
        { x: 249, y: 370 },
      ])
      await touch('touchMove', [
        { x: 40, y: 412 },
        { x: 285, y: 380 },
      ])
      await touch('touchEnd', [])
      await expect(p.locator('.percent')).not.toHaveText('100%')
      await p.getByLabel('重置视图').tap()
      await p.locator(card).tap()
      await expect(p.locator('aside')).toBeVisible()
      await p.locator('aside .icon').tap()
      await p.getByText('3D', { exact: true }).tap()
      await expect(p.locator('[data-drop]')).toHaveCount(100)
      await p.waitForTimeout(750)
      const before = await p.locator(card).getAttribute('transform')
      await touch('touchStart', [{ x: 142, y: 282 }])
      for (let i = 0; i <= 12; i++) {
        await touch('touchMove', [{ x: 142 + i * 11, y: 282 + i * 5 }])
        await layout(p)
      }
      await touch('touchEnd', [])
      await expect(p.locator(card)).not.toHaveAttribute('transform', before!)
      for (const mode of ['俯视', '正视', '等轴测']) {
        await p.getByText(mode, { exact: true }).tap()
        await layout(p)
      }
      await p.locator('.head-actions .primary').tap()
      await expect(p.locator('.preview')).toBeVisible()
      expect(
        await p.locator('.preview').evaluate((el) => (el as HTMLImageElement).naturalWidth),
      ).toBeGreaterThan(1000)
    })
  },
)
