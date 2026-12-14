// Run after publishing with `node checks/pages.mjs`. Each profile gets a
// fresh browser context, so its test swing leaves no saved session behind.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const url = process.env.PAGES_URL || 'https://scomofo.github.io/batterbox/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1,[::1]' } : undefined,
})

async function play(name, width, height, touch) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: touch, hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1,
  })
  const errors = []
  try {
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    const response = await page.goto(url, { waitUntil: 'domcontentloaded' })
    assert.equal(response.status(), 200)
    await page.locator('#field').waitFor({ state: 'visible' })
    await page.locator('#simple[aria-pressed="true"]').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const box = await page.locator('#action').boundingBox()
    assert.ok(box && box.y >= 0 && box.y + box.height <= height, 'Start Pitch is off-screen')
    const x = box.x + box.width / 2, y = box.y + box.height / 2
    const press = () => touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)
    await press()
    await page.locator('#game.live').waitFor()
    // Swing early, so network or rendering delays cannot decide contact.
    await press()
    await page.locator('#review').waitFor({ timeout: 8000 })
    assert.equal(await page.textContent('#pitches'), '1')
    assert.equal(await page.textContent('#swings'), '1')
    const verdict = await page.innerText('#result strong')
    assert.ok(verdict.length > 0)
    if (touch) await page.tap('#review')
    else await page.click('#review')
    await page.locator('#panel[open] [data-action="replay"]').waitFor()
    assert.deepEqual(errors, [])
    console.log(`${name} (${width}×${height}) scored one swing and opened review. ${verdict}`)
  } catch (err) {
    throw new Error([name, ...errors, err.message].join(' — '), { cause: err })
  } finally {
    await context.close()
  }
}

try {
  await play('Desktop', 1366, 768, false)
  await play('Phone', 390, 844, true)
  await play('Landscape phone', 844, 390, true)
  await play('Touch tablet', 1024, 768, true)
} finally {
  await browser.close()
}
