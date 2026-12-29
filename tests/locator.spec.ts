import { expect, test } from '@playwright/test'
import { crowded, aligned } from './locators'
test('farthest label points to its actual score, without moving on hover; click follows resize and zoom', async ({
  page: p,
}) => {
  await crowded(p)
  const [farthest] = await p.evaluate(() =>
    Array.from(document.querySelectorAll<SVGCircleElement>('[data-hit]'), (dot) => {
      const id = dot.dataset.hit!
      const a = dot.getBoundingClientRect(),
        b = document.querySelector('[data-mall="' + id + '"] [data-box]')!.getBoundingClientRect()
      return {
        id,
        distance: Math.hypot(
          a.x + a.width / 2 - b.x - b.width / 2,
          a.y + a.height / 2 - b.y - b.height / 2,
        ),
      }
    }).sort((a, b) => b.distance - a.distance),
  )
  expect(farthest.distance).toBeGreaterThan(65)
  const id = farthest.id,
    card = p.locator('[data-mall="' + id + '"]')
  const before = await card.getAttribute('transform')
  await card.hover()
  await aligned(p, id)
  expect(await card.getAttribute('transform')).toEqual(before)
  await expect(p.locator('[data-leader]')).toHaveCount(1)
  const error = await p.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>('svg.chart')!
    const dot = svg.querySelector('[data-true-point]')!.getBoundingClientRect()
    const [x, y] = Array.from(document.querySelectorAll('.live b'), (el) => Number(el.textContent))
    const { width: w, height: h, top, left } = svg.getBoundingClientRect()
    return Math.hypot(
      dot.x +
        dot.width / 2 -
        left -
        Math.min(w * 0.085, 128) -
        ((w - 2 * Math.min(w * 0.085, 128)) * x) / 100,
      dot.y + dot.height / 2 - top - h / 2 - ((50 - y) * (h - 2 * Math.min(h * 0.082, 65))) / 100,
    )
  })
  expect(error).toBeLessThan(0.5)
  await p.mouse.move(1, 1)
  await expect(p.locator('[data-locator]')).toHaveCount(0)
  await card.click()
  await p.mouse.move(1, 1)
  await aligned(p, id)
  await p.getByRole('button', { name: '放大', exact: true }).click()
  await aligned(p, id)
  await p.getByText('3D', { exact: true }).click()
  await expect(p.locator('[data-projection]')).toHaveCount(3)
  await aligned(p, id)
  for (const v of ['俯视', '正视', '等轴测']) {
    await p.getByRole('button', { name: v }).click()
    await aligned(p, id)
    await expect(p.locator('[data-projection]')).toHaveCount(3)
  }
  await p.locator('aside input[type=range]').nth(1).press('End')
  await aligned(p, id)
  await p.locator('aside .icon').click()
  await expect(p.locator('[data-locator]')).toHaveCount(0)
})
test('hover and click on exposed coordinate dots light up the matching label without saving', async ({
  page: p,
}) => {
  await crowded(p)
  const dot = await p.evaluate(() =>
    Array.from(document.querySelectorAll<SVGCircleElement>('[data-hit]'))
      .map((el) => {
        const r = el.getBoundingClientRect(),
          x = r.x + r.width / 2,
          y = r.y + r.height / 2
        return { id: el.dataset.hit!, x, y, visible: document.elementFromPoint(x, y) === el }
      })
      .find((x) => x.visible)!,
  )
  await p.mouse.move(dot.x, dot.y)
  await aligned(p, dot.id)
  await p.mouse.click(dot.x, dot.y)
  await expect(p.locator('aside')).toBeVisible()
  await aligned(p, dot.id)
  expect(await p.evaluate(() => localStorage.getItem('mall-compass.v1.memory'))).toBeNull()
})
