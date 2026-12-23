// Serve the standalone build locally and set PAGES_URL to its address.
// Disconnect after launch so season selection and review must work offline.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1,[::1]' } : undefined,
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(8000)
  await page.clock.install()
  await page.addInitScript(() => {
    localStorage.setItem('batterbox.options', JSON.stringify({ windup: 1, volume: 0 }))
  })
  const response = await page.goto(process.env.PAGES_URL || 'http://localhost:3147/')
  assert.equal(response.status(), 200)
  await page.waitForSelector('#simple[aria-pressed="true"]')
  await page.clock.pauseAt(new Date(Date.now() + 60_000))
  await page.context().setOffline(true)

  const press = key => page.keyboard.press(key)
  const text = selector => page.textContent(selector)
  const choose = async selector => {
    await page.locator('#panel[open] ' + selector).focus()
    await press('Enter')
  }
  const hidden = async () => {
    assert.equal(await text('#pitchName'), 'Hidden pitch')
    assert.equal(await text('#mph'), '—')
    assert.equal(await text('#rpm'), '—')
  }
  const season = async id => {
    await press('k')
    await choose('[data-action="seasons"]')
    await choose(`[data-season="${id}"]`)
    await hidden()
  }
  let count = 0
  const take = async (blind = false) => {
    await press('Enter')
    await page.clock.fastForward(1120)
    assert.equal(await text('#pitches'), String(count))
    if (blind) await hidden()
    await page.clock.fastForward(950)
    const records = await page.evaluate(() => JSON.parse(localStorage.getItem('batterbox.session.v1')).records)
    assert.equal(records.length, ++count)
    const { pitch, swing } = records.at(-1)
    assert.equal(swing, null)
    assert.ok(Number.isFinite(pitch.target.x) && Number.isFinite(pitch.target.y))
    assert.ok(pitch.duration > 0 && pitch.duration < 1)
    return pitch
  }

  await season('randy-johnson')
  const first = await take(true)
  assert.equal(first.savant.season, 'randy-johnson')
  for (const key of ['game', 'ab', 'no']) assert.ok(first.savant[key] > 0)
  await press('v')
  await choose('[data-action="repeatGame"]')
  assert.notEqual(await text('#pitchName'), 'Hidden pitch')
  const again = await take()
  for (const key of ['savant', 'target', 'release', 'duration', 'id']) assert.deepEqual(again[key], first[key])

  await press('p')
  await choose('[data-pitch="slider"]')
  const sliders = [await take(), await take(), await take()]
  for (const pitch of sliders) {
    assert.equal(pitch.id, 'slider')
    assert.equal(pitch.savant.season, 'randy-johnson')
  }
  const keys = sliders.map(({ savant: s }) => [s.game, s.ab, s.no].join('/'))
  assert.ok(new Set(keys).size > 1, 'The drill should vary the recorded slider')

  await press('v')
  const scrub = page.locator('[data-key="tunnel"]')
  assert.equal(await scrub.inputValue(), '24')
  await scrub.press('Home')
  assert.equal(await scrub.inputValue(), '0')
  const current = sliders.at(-1).target, previous = sliders.at(-2).target
  assert.equal(await text('[data-gap]'), Math.hypot(previous.x-current.x,previous.y-current.y).toFixed(1)+'″')
  await press('Escape')
  await press('p')
  await choose('[data-action="startTunnel"]')
  await hidden()
  const a=await take(true),b=await take(true)
  assert.equal(a.savant.game,b.savant.game)
  assert.equal(a.savant.ab,b.savant.ab)
  assert.equal(a.savant.no+1,b.savant.no)
  assert.notEqual(a.id,b.id)
  assert.ok(Math.hypot(a.target.x-b.target.x,a.target.y-b.target.y)>=9)
  await press('v')
  assert.ok(parseFloat(await text('[data-gap]'))<=4)
  for(const key of ['prev','current'])assert.ok(Number(await text('[data-'+key+']'))>100)
  await scrub.press('Home')
  assert.equal(await text('[data-current]'),'0')
  await press('Escape')
  for (const id of ['skubal','cole','degrom','chapman','kikuchi','scherzer']) {
    await season(id)
    const pitch = await take(true)
    assert.equal(pitch.savant.season, id)
    assert.equal(pitch.motion, id)
    await press('r')
    await choose('[data-action="study"]')
    assert.equal(await page.inputValue('.study select'), id)
    await press('Escape')
  }
  await season('skenes')
  const modern = await take(true)
  assert.equal(modern.savant.season, 'skenes')
  assert.ok(modern.savant.spin > 0 && Number.isFinite(modern.savant.spin))
  assert.ok(Number.isFinite(modern.savant.arm))
  await page.locator('#review').click()
  assert.ok(await page.locator('#panel[open][data-view="record"]').isVisible())
  await press('Escape')
  await press('p')
  await choose('[data-action="manual"]')
  if (await page.locator('#panel').isVisible()) await press('Escape')
  assert.match(await text('#profileName'), /Custom/)
  assert.ok(!(await take()).savant)
  assert.deepEqual(errors, [])
  console.log('Offline seasons, hidden delivery, exact repeat, slider variation, modern tracking and custom pitching passed.')
} finally {
  await browser.close()
}
