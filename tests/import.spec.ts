import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
const input = (p: Page) => p.locator('.import-box input[type=file]')
async function open(p: Page) {
  await p.goto('./')
  await expect(p.locator('[data-mall]')).toHaveCount(28)
}
async function download(p: Page, button: string) {
  const [item] = await Promise.all([p.waitForEvent('download'), p.locator(button).click()])
  return {
    name: item.suggestedFilename(),
    mimeType: button === '.json' ? 'application/json' : 'image/png',
    buffer: readFileSync(await item.path()),
  }
}
async function fresh(p: Page) {
  await p.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith('mall-compass.'))
      .forEach((k) => localStorage.removeItem(k)),
  )
  await p.reload()
  await expect(p.locator('[data-mall]')).toHaveCount(28)
  await p.locator('.bring-in').click()
}
for (const mode of [1, 2, 3]) {
  test(
    mode + 'D PNG restores only plotted scores, including custom labels and dimensions',
    async ({ page: p }) => {
      const ocr: string[] = []
      p.on('request', (r) => {
        if (/traineddata|worker.min|tesseract-core/.test(r.url())) ocr.push(r.url())
      })
      await open(p)
      await p.locator('.pick-btn').click()
      await p.getByText('清空选择').click()
      await p.getByRole('checkbox', { name: '又一城', exact: true }).check()
      await p.locator('.picker .primary').click()
      await p.locator('.head-actions .add').click()
      await p.locator('dialog .field').first().fill('星光小城')
      await p.locator('dialog .field').nth(3).fill('不应写入图片的地址1号')
      await p.locator('dialog .primary').click()
      await p.locator('aside .icon').click()
      await p.locator('.settings').click()
      for (const [index, text] of ['交通', '不便', '直达'].entries())
        await p.locator('dialog form input').nth(index).fill(text)
      await p.locator('.slot button').first().click()
      await p.locator('dialog .primary').click()
      await p.locator('[data-mall^=hk_local_]').click()
      await p.locator('aside input').last().press('End')
      await p.locator('aside input').nth(1).press('Home')
      await p.locator('aside .icon').click()
      await p.getByText(mode + 'D', { exact: true }).click()
      if (mode === 3) await expect(p.locator('[data-drop]')).toHaveCount(2)
      const png = await download(p, '.head-actions .primary')
      expect(png.buffer.toString('ascii', 1, 4)).toBe('PNG')
      expect(png.buffer.includes(Buffer.from('City Malls Compass'))).toBe(true)
      for (const word of ['不应写入图片的地址', 'hk_local_', 'updatedAt', 'hk_elements'])
        expect(png.buffer.includes(Buffer.from(word))).toBe(false)
      await fresh(p)
      if (mode === 2) {
        const bad = Buffer.from(png.buffer)
        bad[bad.indexOf('city-malls-1') + 1] ^= 1
        await input(p).setInputFiles({ ...png, buffer: bad })
        await expect(p.locator('.import-status')).toContainText('无法读取图片')
        await expect(p.locator('.import-box .primary')).toHaveCount(0)
      }
      await input(p).setInputFiles(png)
      await expect(p.locator('.import-status')).toContainText(mode + 'D · 2 家商场')
      await expect(p.locator('[data-mall]')).toHaveCount(28)
      await p.locator('.import-box .primary').click()
      await expect(p.locator('.axisbtn').first()).toContainText('交通')
      await expect(p.locator('.axisbtn')).toHaveCount(mode)
      if (mode === 1) {
        await expect(p.locator('.rank-row')).toHaveCount(2)
        await p.locator('.rank-row button').filter({ hasText: '星光小城' }).click()
      } else {
        await expect(p.locator('[data-mall]')).toHaveCount(2)
        await p.locator('[data-mall^=hk_local_]').click()
      }
      await expect(p.locator('aside output').last()).toHaveText('100')
      await expect(p.locator('aside output').nth(1)).toHaveText(mode === 1 ? '50' : '0')
      expect(ocr).toEqual([])
    },
  )
}
test('AI-only JSON restores a filtered list without any previous edits', async ({ page: p }) => {
  await open(p)
  await p.locator('.citybtn').click()
  await p.locator('.city .popup button').nth(1).click()
  await p.locator('[data-scope=large]').click()
  await p.getByText('1D', { exact: true }).click()
  await p.locator('.axisbtn').click()
  await p.locator('.axisoptions b').getByText('美食', { exact: true }).click()
  const json = await download(p, '.json')
  expect(JSON.parse(json.buffer.toString()).chart.rows).toHaveLength(25)
  await fresh(p)
  await input(p).setInputFiles(json)
  await p.locator('.import-box .primary').click()
  await expect(p.locator('.citybtn')).toContainText('深圳')
  await expect(p.locator('.rank-row')).toHaveCount(25)
  await expect(p.locator('.axisbtn')).toContainText('美食')
})
test('plain screenshot is recognized locally, reviewed and corrected before saving', async ({
  page: p,
}) => {
  test.setTimeout(125000)
  await p.setContent(
    '<main style="background:white;color:black;padding:22px;font:54px/1.7 Arial;width:700px">Festival Walk<br>Harbour City<br>海港城<br>又一城<br>朗豪坊<br>时代广场</main>',
  )
  const picture = await p.locator('main').screenshot({ type: 'jpeg', quality: 96 })
  await open(p)
  const requests: { url: string; method: string }[] = []
  const origin = new URL(p.url()).origin
  p.on('request', (r) => {
    if (r.url().startsWith('http')) requests.push({ url: r.url(), method: r.method() })
  })
  await p.locator('.bring-in').click()
  await input(p).setInputFiles({ name: 'image.jpg', mimeType: 'image/jpeg', buffer: picture })
  await expect(p.locator('.review-info strong')).toContainText('候选商场', { timeout: 100000 })
  await expect(p.getByLabel('图片中的城市')).toHaveValue('hk')
  const candidates = p.locator('.review-list input:checked')
  const n = await candidates.count()
  expect(n).toBeGreaterThanOrEqual(2)
  await candidates.first().uncheck()
  await p.getByLabel('补选图片中的商场').fill('东港城')
  await p.locator('.review-list input').check()
  expect(await p.evaluate(() => localStorage.getItem('mall-compass.v1.selection'))).toBeNull()
  await p.locator('.image-review .primary').click()
  await expect(p.locator('[data-mall]')).toHaveCount(n)
  await expect(p.locator('[data-mall=hk_east_point_city]')).toBeVisible()
  expect(requests.filter((r) => r.method !== 'GET' || new URL(r.url).origin !== origin)).toEqual([])
  expect(requests.some((r) => r.url.includes('chi_sim.traineddata'))).toBe(true)
})
test('phone and desktop screenshots match local icons in both cities without the OCR download', async ({
  page: p,
}) => {
  await open(p)
  const downloads: string[] = []
  p.on('request', (r) => {
    if (/traineddata|worker.min|tesseract-core/.test(r.url())) downloads.push(r.url())
  })
  for (const [city, width, height, format] of [
    ['hk', 390, 790, 'png'],
    ['hk', 390, 780, 'jpeg'],
    ['sz', 1366, 850, 'png'],
  ] as const) {
    await p.setViewportSize({ width, height })
    if (city === 'sz') {
      await p.locator('.citybtn').click()
      await p.locator('.city .popup button').nth(1).click()
    }
    await expect(p.locator('[data-mall] image')).toHaveCount(28)
    const expected = await p.locator('[data-mall] text:first-of-type').allTextContents()
    const screenshot = await p.screenshot({
      type: format,
      quality: format === 'jpeg' ? 86 : undefined,
      animations: 'disabled',
    })
    if (city === 'sz') {
      await p.locator('.citybtn').click()
      await p.locator('.city .popup button').first().click()
    }
    await p.locator('.bring-in').click()
    await input(p).setInputFiles({
      name: 'screenshot.' + format,
      mimeType: 'image/' + format,
      buffer: screenshot,
    })
    await expect(p.locator('.review-info')).toBeVisible()
    await expect(p.getByLabel('图片中的城市')).toHaveValue(city)
    const names = await p.locator('.review-list input:checked + b').allTextContents()
    expect(names.length).toBeGreaterThanOrEqual(22)
    expect(names.filter((n) => !expected.includes(n))).toEqual([])
    await p.locator('dialog .icon').click()
  }
  expect(downloads).toEqual([])
  expect(await p.evaluate(() => localStorage.getItem('mall-compass.v1.selection'))).toBeNull()
})
