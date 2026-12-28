// Run with a dev server on port 3147, or set PAGES_URL to a deployed game.
// Only Playwright keyboard events drive the game. The browser clock controls
// the swing timing so a slow CI worker can still make reproducible contact.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = process.env.PAGES_URL || 'http://localhost:3147/'
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1,[::1]' } : undefined,
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(8000)
  const press = key => page.keyboard.press(key)
  const text = selector => page.textContent(selector)
  const records = () => page.evaluate(() => JSON.parse(localStorage.getItem('batterbox.session.v1')).records)
  const open = async (key, view) => {
    await press(key)
    assert.ok(await page.locator(`#panel[open][data-view="${view}"]`).isVisible(), `${key} should open ${view}`)
  }
  const close = async () => {
    await press('Escape')
    assert.equal(await page.locator('#panel').isVisible(), false)
  }
  const tabTo = async selector => {
    const field = page.locator(selector)
    const controls = await page.locator('#panel button, #panel select, #panel input, #panel a').count()
    for (let i = 0; i <= controls; i++) {
      if (await field.evaluate(el => el.matches(':focus'))) return field
      await press('Tab')
    }
    assert.fail(`Tab did not reach ${selector}`)
  }

  await page.clock.install()
  const response = await page.goto(url)
  assert.equal(response.status(), 200)
  await page.locator('#simple[aria-pressed="true"]').waitFor()
  await page.clock.pauseAt(new Date(Date.now() + 60_000))
  assert.match(await text('#action'), /Enter/i)
  assert.match(await text('#swingHint'), /Space/i)
  assert.equal(await text('#pitches'), '0')
  await press('m')
  assert.equal(await page.getAttribute('#sound', 'aria-label'), 'Enable sound')
  await open('o', 'settings')
  assert.equal(await page.inputValue('select[data-key="windup"]'), '1.6')
  await close()
  await press('Enter')
  assert.match(await text('#action'), /Space/i)
  await page.clock.runFor(1800)
  assert.equal(await text('#pitches'), '0')
  await page.clock.runFor(450)
  const [take] = await records()
  assert.equal(take.result.outcome, 'Called strike')
  assert.equal(take.swing, null)
  assert.equal(take.count.strikes, 1)
  assert.equal(await page.locator('#count span:nth-child(2) .on').count(), 1)
  assert.equal(await text('#swings'), '0')
  assert.equal(take.pitch.display.speed, 1)
  assert.ok(take.pitch.display.frames >= 24 && take.pitch.display.gapMs <= 17)
  await open('v', 'record')
  assert.match(await text('#panel'), /412 ms/)
  assert.match(await text('#panel'), /pitch frames/)
  await close()

  await press('d')
  assert.equal(await page.getAttribute('#hard', 'aria-pressed'), 'true')
  await press(']')
  assert.match(await text('#pitchName'), /2-Seam/i)
  await press('[')
  assert.match(await text('#pitchName'), /4-Seam/i)

  // Adjust the first slider via tab navigation and use its displayed flight
  // time. The default windup is 1.6 s and the barrel needs 120 ms to arrive.
  await open('p', 'tune')
  const speed = await tabTo('input[data-key="mph"]')
  const mph = Number(await speed.inputValue())
  await press('ArrowLeft')
  assert.equal(Number(await speed.inputValue()), mph - 1)
  const flight = parseInt(await text('#breaks div:last-child b'), 10)
  assert.ok(flight > 300 && flight < 600)
  await close()

  await press('Space')
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('ArrowUp')
  await page.clock.runFor(96)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.up('ArrowUp')
  await page.keyboard.down('w')
  await page.clock.runFor(1600 + flight - 120 - 96)
  await press('Space')
  await page.clock.runFor(220)
  await page.keyboard.up('w')
  await page.clock.runFor(3200)
  const [, contact] = await records()
  assert.equal(contact.pitch.mode, 'Hard')
  assert.equal(contact.pitch.mph, mph - 1)
  assert.ok(contact.swing.x > 0 && contact.swing.y > 0)
  assert.ok(contact.swing.attack > 8)
  assert.ok(contact.result.contact && contact.result.exitMph > 0 && contact.result.distance > 0)
  assert.ok(Math.abs(contact.result.timingMs) <= 1)
  assert.equal(contact.count.strikes, 0)
  assert.equal(await page.locator('#count span:nth-child(2) .on').count(), 0)
  assert.equal(await text('#swings'), '1')

  // Verify that changing the windup also changes the arrival time.
  await open('o', 'settings')
  const windup = await tabTo('select[data-key="windup"]')
  await press('ArrowUp')
  assert.equal(await windup.inputValue(), '1')
  await close()

  // Recenter and swing early with the opposite path. Keep S held through
  // the barrel's 120 ms travel because the player can steer through contact.
  await press('Enter')
  await page.keyboard.down('ArrowLeft')
  await page.clock.runFor(200)
  await page.keyboard.up('ArrowLeft')
  await press('x')
  await page.keyboard.down('s')
  await press('Space')
  await page.clock.runFor(1450)
  await page.keyboard.up('s')
  const [, , miss] = await records()
  assert.deepEqual([miss.swing.x, miss.swing.y], [0, 0])
  assert.ok(miss.swing.attack < 8 && !miss.result.contact)
  assert.equal(miss.count.strikes, 1)
  assert.equal(await text('#pitches'), '3')
  assert.equal(await text('#swings'), '2')

  // A later miss must not prevent quick access to the last contact.
  const before = await records()
  await press('i')
  await page.clock.fastForward(600)
  assert.ok(await page.isVisible('#game.highlight'))
  await press('Escape')
  assert.ok(!(await page.isVisible('#game.highlight')))
  assert.deepEqual(await records(), before)

  for (const [key, view] of Object.entries({ c: 'controls', r: 'roster',
    g: 'guide', t: 'stats', h: 'log', v: 'record', l: 'locker' })) {
    await open(key, view)
    if (key === 'h') assert.equal(await page.locator('[data-review]').count(), 3)
    if (key === 'v') assert.match(await text('#panel h3'), /#3/)
    await close()
  }
  await press('b')
  assert.equal(await text('#pitchName'), 'Hidden pitch')
  await press('b')
  assert.equal(await text('#mph'), String(mph - 1))
  await press('d')
  assert.equal(await page.getAttribute('#simple', 'aria-pressed'), 'true')
  assert.deepEqual(errors, [])
  console.log('Keyboard controls, pitch tuning, count and review passed.', {
    take: take.result.outcome, contact: contact.result.outcome, timingMs: contact.result.timingMs,
    exitMph: contact.result.exitMph, miss: miss.result.outcome,
  })
} finally {
  await browser.close()
}
