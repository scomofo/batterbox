// Use the local dev server by default. Set PAGES_URL to check a published build.
import assert from 'node:assert/strict'
import { MODERN } from '../src/roster.js'
import { chromium } from 'playwright'

const url = process.env.PAGES_URL || 'http://localhost:3147/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1,[::1]' } : undefined,
})

async function profiles(width, height, touch) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: touch, hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1,
  })
  const errors = []
  try {
    const page = await context.newPage()
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(8000)
    const activate = selector => touch ? page.tap(selector) : page.click(selector)
    const response = await page.goto(url)
    assert.equal(response.status(), 200)
    await page.locator('#simple[aria-pressed="true"]').waitFor()
    await page.evaluate(() => document.fonts.ready)

    async function bounds(selector) {
      const box = await page.locator(selector).boundingBox()
      assert.ok(box && box.width > 0 && box.height > 0, `${selector} is hidden`)
      const { x, y, width: w, height: h } = box
      assert.ok(x >= 0 && y >= 0 && x + w <= width && y + h <= height,
        `${selector} is outside the viewport: ${JSON.stringify(box)}`)
      return box
    }
    async function checkSelection(expected, blind, mph = '95') {
      await page.locator('#panel').waitFor({ state: 'hidden' })
      const name = await page.textContent('#profileName')
      assert.equal(name, expected)
      await bounds('#profileName')
      assert.equal(await page.getAttribute('#mix', 'aria-pressed'), String(blind))
      assert.equal(await page.textContent('#pitchName'), blind ? 'Hidden pitch' : '4-Seam Fastball')
      assert.equal(await page.textContent('#mph'), blind ? '—' : mph)
      const start = await bounds('#action')
      for (const selector of ['#roster', '#mix']) {
        const box = await bounds(selector)
        const overlaps = box.x < start.x + start.width && start.x < box.x + box.width &&
          box.y < start.y + start.height && start.y < box.y + box.height
        if (overlaps) errors.push(`${selector} overlaps Start Pitch with ${name} selected`)
      }
    }
    async function openRoster(tab) {
      await activate('#roster')
      await page.locator('#panel[open] [data-action="custom"]').waitFor()
      await bounds('#panel')
      if (tab) await activate(`#panel [data-action="${tab}"]`)
    }

    const custom = await page.textContent('#profileName')
    assert.ok(custom.trim(), 'Missing default pitcher label')
    await checkSelection(custom, false)
    if (!touch) {
      await page.keyboard.press('r')
      await page.locator('#panel[open] [data-action="aa"]').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('#panel').waitFor({ state: 'hidden' })
    }
    for (const [tab, id, name] of [
      ['roster', 'randy-johnson', 'Randy Johnson'],
      ['roster', 'fernando-valenzuela', 'Fernando Valenzuela'],
      ...(touch ? [] : MODERN.map(p => ['roster', p.id, p.name])),
      ['aa', 'nico-aldana', 'Nico Aldana'],
    ]) {
      await openRoster(tab)
      await activate(`#panel [data-profile="${id}"]`)
      await checkSelection(name, true)
      if (id === 'skubal') {
        await page.keyboard.press('p')
        assert.match(await page.textContent('#release-point'), /20″ right of center.*2024 Statcast median.*2,748 pitches/s)
        await page.keyboard.press('Escape')
      }
      if (!touch && id === 'randy-johnson') {
        await page.keyboard.press('p')
        const readout = page.locator('#release-point')
        await readout.waitFor()
        const size = page.locator('select[data-key="size"]')
        assert.equal(await size.locator('option:checked').textContent(), 'Listed · 6′10″')
        assert.match(await readout.textContent(), /27″ right of center.*2008 PITCHf\/x estimate/s)
        await page.selectOption('select[data-key="hand"]', 'R')
        assert.match(await readout.textContent(), /27″ left of center.*Mirrored/s)
        await page.locator('input[data-key="armSlot"]').press('ArrowRight')
        assert.match(await readout.textContent(), /Modeled for your arm slot/)
        await size.selectOption('Tall')
        assert.match(await readout.textContent(), /Modeled from height and arm slot/)
        await activate('#panel [data-action="restore"]')
        assert.match(await readout.textContent(), /27″ right of center.*2,538 pitches/s)
        await page.keyboard.press('Escape')
        await checkSelection(name, true)
      }
      await openRoster(tab)
      await activate('#panel [data-profile="bp-coach"]')
      await checkSelection('BP Coach', false, '60')
      assert.equal(await page.textContent('#armSlot'), '55°')
    }
    await openRoster()
    await activate('#panel [data-action="custom"]')
    await checkSelection(custom, false)
    assert.equal(errors.length, 0, 'Layout or browser error')
    console.log(`${width}×${height} passed profile selection, BP Coach, Blind Mix, Custom and layout.`)
  } catch (err) {
    throw new Error([`${width}×${height}`, ...new Set(errors), err.message].join(' — '), { cause: err })
  } finally {
    await context.close()
  }
}

try {
  await profiles(1366, 768, false)
  await profiles(320, 568, true)
  await profiles(360, 640, true)
} finally {
  await browser.close()
}
