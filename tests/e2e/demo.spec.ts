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

test('keeps one responsive WebGL canvas through repeated viewport resizes', async ({ page }) => {
  await page.goto('/')
  const canvas = page.locator('.scene-mount canvas')
  await expect(canvas).toBeVisible()
  const originalCanvas = await canvas.elementHandle()

  for (const viewport of [
    { width: 1040, height: 760 },
    { width: 760, height: 860 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport)
  }

  await expect.poll(() => canvas.evaluate((element) => ({
    width: element.clientWidth,
    height: element.clientHeight,
  }))).toEqual({ width: 1280, height: 720 })
  expect(await page.evaluate(
    (element) => document.querySelector('.scene-mount canvas') === element,
    originalCanvas,
  )).toBe(true)
})

test('switches light and dark themes without replacing the scene', async ({ page }) => {
  await page.goto('/')
  const canvas = page.locator('.scene-mount canvas')
  const originalCanvas = await canvas.elementHandle()
  const lightModeButton = page.getByRole('button', { name: 'Switch to light mode' })

  await lightModeButton.click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toBeVisible()
  await expect.poll(() => page.getByRole('heading', { name: 'Partial derivatives' }).evaluate(
    (element) => element.getAnimations().some(
      (animation) => 'transitionProperty' in animation && animation.transitionProperty === 'color',
    ),
  )).toBe(true)
  await expect.poll(() => page.locator('.eyebrow, h1, .subtitle').evaluateAll(
    (elements) => elements.every((element) => (
      getComputedStyle(element).transitionTimingFunction === 'linear'
      && element.getAnimations().some(
        (animation) => 'transitionProperty' in animation && animation.transitionProperty === 'color',
      )
    )),
  )).toBe(true)
  expect(await page.evaluate(
    (element) => document.querySelector('.scene-mount canvas') === element,
    originalCanvas,
  )).toBe(true)
})
