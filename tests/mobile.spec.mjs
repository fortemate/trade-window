import { test, expect } from '@playwright/test'

// Exercise exactly the standalone file that goes to Cloudflare, without a network dependency.
test('open instructions, start, fire and advance', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await expect(page.locator('#mode')).toHaveText('ARCADE COURSE')
  await expect(page.locator('#play')).toBeInViewport({ ratio: 0.99 })
  await expect(page.locator('#play kbd')).toBeHidden()
  await page.locator('#info').tap()
  await expect(page.locator('#arcadeIntro')).toBeVisible()
  await expect(page.locator('#gridIntro')).toBeHidden()
  await page.locator('#resume').tap()
  await page.locator('#play').tap()
  await expect(page.locator('#cue')).toHaveText('WAIT')
  await expect(page.locator('#cue')).toHaveText('FIRE!', { timeout: 7500 })
  const { width, height } = page.viewportSize()
  await page.touchscreen.tap(width / 2, height / 2)
  await expect(page.locator('#points')).toHaveText(/^[1-9]/)
  await expect(page.locator('#no')).toHaveText('02')
  expect(errors).toEqual([])
})
