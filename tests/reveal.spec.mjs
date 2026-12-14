import { test, expect } from '@playwright/test'

const openGift = page => page.getByRole('button', { name: 'Hədiyyə qutusunu aç' })
const stage = page => page.locator('#stage')
const state = (page, value) => expect(stage(page)).toHaveAttribute('data-state', value, { timeout: 25_000 })

async function noScroll(page) {
  expect(await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
  }))).toEqual({ x: 0, y: 0 })
}

function monitorErrors(page) {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`) })
  page.on('requestfailed', request => errors.push(`${request.url()}: ${request.failure()?.errorText}`))
  return errors
}

test('desktop mouse reveal, continuous animation and refresh', async ({ page }, info) => {
  const errors = monitorErrors(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  const start = Date.UTC(2026, 0, 1)
  await page.clock.install({ time: start })
  await page.clock.pauseAt(start + 2000)
  await page.goto('./')
  await page.clock.fastForward(32)
  await state(page, 'gift-idle')
  await expect(stage(page)).toHaveAttribute('data-renderer', 'webgl')
  await expect(openGift(page)).toHaveCount(1)
  await noScroll(page)
  await page.screenshot({ path: info.outputPath('desktop-gift.png') })
  await page.mouse.dblclick(720,450)
  await state(page, 'gift-opening')
  await page.clock.fastForward(1000)
  await page.screenshot({ path: info.outputPath('desktop-opening.png') })
  await page.clock.fastForward(2900)
  await state(page, 'flower-reveal')
  await page.screenshot({ path: info.outputPath('desktop-blooming.png') })
  await page.clock.fastForward(2700)
  await state(page, 'flower-idle')
  await expect(openGift(page)).toHaveCount(0)
  await expect(page.getByRole('status')).toHaveText('Üç çəhrayı zanbaq açıldı.')
  for (const [width,height] of [[1920,1080],[430,932],[768,1024],[390,844],[844,390],[1440,900]]) {
    await page.setViewportSize({ width, height })
    await noScroll(page)
    await state(page, 'flower-idle')
  }
  const first = await page.screenshot({ path: info.outputPath('desktop-flower.png') })
  for (let frame = 0; frame < 4; frame++) await page.clock.fastForward(180)
  expect(await page.screenshot()).not.toEqual(first)
  await page.reload()
  await state(page, 'gift-idle')
  expect(errors).toEqual([])
})

test('mobile touch, portrait and landscape', async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })
  const page = await context.newPage()
  const errors = monitorErrors(page)
  await page.goto('./')
  await state(page, 'gift-idle')
  await page.screenshot({ path: info.outputPath('mobile-gift.png') })
  await openGift(page).tap()
  await state(page, 'flower-idle')
  await noScroll(page)
  await page.screenshot({ path: info.outputPath('mobile-flower.png') })
  await page.setViewportSize({ width: 360, height: 800 })
  await noScroll(page)
  await page.setViewportSize({ width: 844, height: 390 })
  await noScroll(page)
  await state(page, 'flower-idle')
  expect(errors).toEqual([])
  await context.close()
})

test('keyboard, reduced motion and Canvas fallback', async ({ page }) => {
  const errors = monitorErrors(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this,type,...args)
    }
  })
  await page.goto('./')
  await expect(stage(page)).toHaveAttribute('data-renderer','canvas')
  await page.keyboard.press('Tab')
  await expect(openGift(page)).toBeFocused()
  await page.keyboard.press('Space')
  await state(page, 'flower-idle')
  await page.reload()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await state(page, 'flower-idle')
  expect(errors).toEqual([])
})
