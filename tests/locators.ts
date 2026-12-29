import { expect, type Page } from '@playwright/test'
export async function crowded(p: Page, three = false) {
  await p.goto('./')
  await p.locator('[data-scope=all]').click()
  if (three) await p.getByText('3D', { exact: true }).click()
  await expect(p.locator(three ? '[data-drop]' : '[data-mall]')).toHaveCount(100)
}
function distance(p: Page, id: string) {
  return p.evaluate((id) => {
    const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect()
    const raw = box('[data-hit="' + id + '"]')
    const marker = box('[data-locator="' + id + '"] [data-true-point]')
    return raw && marker
      ? Math.hypot(
          raw.x + raw.width / 2 - marker.x - marker.width / 2,
          raw.y + raw.height / 2 - marker.y - marker.height / 2,
        )
      : Infinity
  }, id)
}
export async function aligned(p: Page, id: string) {
  await expect(p.locator('[data-lit]')).toHaveAttribute('data-mall', id)
  await expect.poll(() => distance(p, id)).toBeLessThan(0.5)
}
