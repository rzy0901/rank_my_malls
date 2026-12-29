import { crowded, aligned } from './locators'
import { devices, expect, test, type Page } from '@playwright/test'

test.use({
  ...devices['iPhone 15 Pro'],
  browserName: 'webkit',
  launchOptions: { args: [] },
  deviceScaleFactor: 2,
})
async function checkScene(p: Page) {
  await expect(p.locator('[data-box]')).toHaveCount(100)
  // Wait for ResizeObserver to apply a simulated inset or orientation change.
  await p.waitForFunction(() => {
    const surface = document.querySelector('.surface')?.getBoundingClientRect()
    const plot = document.querySelector('svg[data-plot]')?.getBoundingClientRect()
    return (
      surface &&
      plot &&
      Math.abs(plot.height - surface.height) < 1 &&
      Math.abs(plot.width - surface.width) < 1
    )
  })
  const report = await p.evaluate(() => {
    const xy = Array.from(document.querySelectorAll('[data-box],[data-axis]'), (e) =>
      e.getBoundingClientRect(),
    )
    const frame = document.querySelector('.surface')!.getBoundingClientRect()
    let overlaps = 0,
      cut = 0
    for (const [i, a] of xy.entries()) {
      if (
        a.left < frame.left - 1 ||
        a.right > frame.right + 1 ||
        a.top < frame.top - 1 ||
        a.bottom > frame.bottom + 1
      )
        cut++
      for (const b of xy.slice(i + 1)) {
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.1
        )
          overlaps++
      }
    }
    const visibleButtons = [
      ...document.querySelectorAll('header button, .toolbar button, .views button, footer button'),
    ].filter((b) => b.getBoundingClientRect().width > 0)
    const styles = getComputedStyle(document.querySelector('.app')!)
    const overflow = visibleButtons
      .filter((b) => {
        const r = b.getBoundingClientRect()
        return (
          r.left < parseFloat(styles.paddingLeft) - 1 ||
          r.right > innerWidth - parseFloat(styles.paddingRight) + 1 ||
          r.top < parseFloat(styles.paddingTop) - 1 ||
          r.bottom > innerHeight - parseFloat(styles.paddingBottom) + 1
        )
      })
      .map((b) => b.getAttribute('aria-label') || b.textContent)
    return { overlaps, cut, overflow }
  })
  expect(report).toEqual({ overlaps: 0, cut: 0, overflow: [] })
}
test('iPhone WebKit with notch, rotated screen, 3D controls, zoomed preview and bottom sheet', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 393, height: 852 })
  const iconRequests: string[] = []
  p.on('request', (request) => {
    if (/\/assets\/icons-hk-.*\.json/.test(request.url())) iconRequests.push(request.url())
  })
  await p.goto('./')
  await expect(p.locator('[data-mall]')).toHaveCount(28)
  await p.locator('[data-scope=all]').tap()
  await p.addStyleTag({
    content: `@media (orientation:portrait){.app{--safe-top:59px;--safe-bottom:34px}}
    @media (orientation:landscape){.app{--safe-left:59px;--safe-right:59px;--safe-bottom:21px}}`,
  })
  await checkScene(p)
  await expect(p.locator('[data-mall] image')).toHaveCount(100, { timeout: 20000 })
  if (
    await p
      .locator('[data-mall] image')
      .first()
      .evaluate((e) => e.getAttribute('href')?.startsWith('data:image/webp'))
  )
    expect(iconRequests).toHaveLength(1)
  await p.locator('[data-mall=hk_east_point_city]').tap()
  await expect(p.locator('.place')).toContainText('重华路8号')
  await expect(p.locator('[data-map=apple]')).toBeInViewport()
  await checkScene(p)
  await p.locator('aside .icon').tap()
  await p.locator('.mode button').last().tap()
  await expect(p.locator('[data-drop]')).toHaveCount(100)
  for (const [w, h] of [
    [393, 852],
    [852, 393],
    [393, 659],
  ]) {
    await p.setViewportSize({ width: w, height: h })
    for (const btn of ['正视', '俯视', '等轴测']) {
      await p.getByRole('button', { name: btn }).tap()
      await p.waitForTimeout(110)
      await checkScene(p)
    }
  }
  await p.locator('.head-actions .primary').tap()
  await expect(p.locator('.preview')).toBeVisible({ timeout: 12000 })
  await expect
    .poll(() => p.locator('.preview').evaluate((e) => (e as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(1400)
  const preview = await p
    .locator('.picture-window')
    .evaluate((e) => ({ height: e.clientHeight, scroll: e.scrollHeight }))
  expect(preview.scroll).toBeGreaterThan(preview.height)
  await p.locator('dialog .icon').tap()
  await p.locator('.versions button').nth(1).tap()
  await p.locator('.reset-all').tap()
  await expect(p.locator('.clear-profile')).toBeInViewport()
  await p.locator('dialog .icon').tap()
  await p.locator('.pick-btn').tap()
  await expect(p.getByText('应用到记忆版')).toBeInViewport()
})
test('small iPhone can add a mall, find food and open directions from 1D', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 667 })
  await p.goto('./')
  await expect(p.locator('[data-mall]')).toHaveCount(28)
  await p.locator('[data-scope=all]').tap()
  await checkScene(p)
  await p.locator('.head-actions .add').tap()
  await p.locator('dialog .field').first().fill('校园商场')
  await p.locator('dialog .field').nth(2).fill('西贡')
  await p.locator('dialog .primary').tap()
  await expect(p.locator('aside .avatar')).toHaveText('校')
  await p.locator('aside .icon').tap()
  await p.getByText('1D', { exact: true }).tap()
  await p.locator('.axisbtn').tap()
  await p.locator('.axisoptions b').getByText('美食', { exact: true }).tap()
  await expect(p.locator('.rank-head')).toContainText('美食')
  await expect(p.locator('.rank-head strong')).toHaveText(['few options', 'many options'])
  await expect(p.locator('.rank-head span')).toBeInViewport({ ratio: 1 })
  expect(
    await p
      .locator('.rank-head strong')
      .evaluateAll((labels) => labels.every((label) => label.scrollWidth <= label.clientWidth)),
  ).toBe(true)
  const row = p.locator('.rank-row button').filter({ hasText: '校园商场' })
  await row.tap()
  await expect(p.locator('.place')).toContainText('香港西贡')
  await expect(p.locator('[data-map=google]')).toHaveAttribute('href', /google.com\/maps/)
})
test('correct a personal mall address on iPhone without losing its pin, name or scores', async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 667 })
  await p.goto('./')
  await p.locator('.head-actions .add').tap()
  const fields = p.locator('dialog .field')
  await fields.first().fill('商场草稿')
  await fields.nth(2).fill('西贡')
  await p.locator('dialog input[type=range]').first().press('Home')
  await p.locator('dialog .primary').tap()
  const card = p.locator('[data-mall^=hk_local]')
  const id = await card.getAttribute('data-mall')
  await p.locator('aside input[type=range]').first().press('End')
  await p.getByText('修改名称与地址').tap()
  await fields.first().fill('东港城')
  await expect(p.locator('dialog .primary')).toBeDisabled()
  await fields.first().fill('海边广场')
  await fields.nth(1).fill('Ocean & Me')
  await fields.nth(3).fill('海旁街7号')
  await p.locator('dialog .primary').tap()
  await expect(card).toHaveAttribute('data-mall', id!)
  await expect(p.locator('aside .avatar')).toHaveText('O')
  await expect(p.locator('aside .place')).toContainText('香港西贡海旁街7号')
  for (const service of ['google', 'amap', 'apple', 'baidu']) {
    const u = new URL((await p.locator('[data-map=' + service + ']').getAttribute('href'))!)
    expect(Array.from(u.searchParams.values()).join(' ')).toContain('西贡海旁街7号 海边广场')
  }
  await p.reload()
  await p.locator('.versions button').nth(1).tap()
  await card.tap()
  await expect(p.locator('aside h2')).toHaveText('海边广场')
  await expect(p.locator('aside output').first()).toHaveText('100')
  await p.getByText('恢复添加时的评分').tap()
  await expect(p.locator('aside output').first()).toHaveText('0')
  await expect(p.locator('aside .place')).toContainText('香港西贡海旁街7号')
})
test('touch selection survives WebKit synthetic focus after the detail drawer repacks 100 labels', async ({
  page: p,
}) => {
  await crowded(p)
  for (const mode of ['2D', '3D']) {
    await p.getByText(mode, { exact: true }).tap()
    await expect(p.locator('svg.chart')).toHaveAttribute('data-plot', mode.toLowerCase())
    const card = p.locator('[data-mall=hk_trend]')
    await card.tap()
    await expect(p.locator('aside h2')).toHaveText('屯门时代广场')
    // The compatibility event happens after pointerup and a ResizeObserver pass.
    await p.waitForTimeout(500)
    await aligned(p, 'hk_trend')
    await expect(p.locator('[data-leader]')).toHaveCount(1)
    await p.locator('aside .icon').tap()
    await expect(p.locator('[data-locator]')).toHaveCount(0)
  }
})
