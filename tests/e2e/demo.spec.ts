import { expect, test } from '@playwright/test'

test('switches derivative directions and supports keyboard point movement', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Partial derivatives' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /partial derivative with respect to x/i })).toBeChecked()

  await page.getByRole('radio', { name: /partial derivative with respect to y/i }).check()
  await expect(page.locator('.scene-mount')).toHaveAttribute('data-derivative-axis', 'y')

  const scene = page.locator('.scene-mount')
  const status = page.getByRole('status')
  await scene.focus()
  const before = await status.innerText()
  await page.keyboard.press('ArrowRight')
  await expect(status).not.toHaveText(before)
})

test('renders at a phone viewport without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.goto('/')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(overflow).toBe(false)
  await expect(page.getByRole('group', { name: 'Direction' })).toBeVisible()
})
