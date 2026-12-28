// Play a hidden sequence in the offline build, borrowing the first pitch
// for a five-swing drill. Only the initial miss belongs on the scorecard.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { seasonByKey } from '../src/seasons.js'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0}))
  })
  await page.goto(url,{timeout:45000})
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const choose=async selector=>{await page.focus('#panel[open] '+selector);await press('Enter')}
  const storage=()=>page.evaluate(()=>({
    session:JSON.parse(localStorage['batterbox.session.v1']),
    options:JSON.parse(localStorage['batterbox.options']),
  }))
  const shot=async name=>{
    if(process.env.DRILL_OUT)await page.screenshot({path:process.env.DRILL_OUT+'/'+name+'.png',animations:'disabled'})
  }
  async function hiddenPitch(){
    assert.equal(await page.textContent('#pitchName'),'Hidden pitch')
    assert.equal(await page.textContent('#mph'),'—')
    assert.equal(await page.textContent('#rpm'),'—')
  }
  async function pitch(trigger){
    await press('Enter')
    await jump(1000+(trigger??120))
    if(trigger!=null)await press('Space')
    for(let i=0;i<24&&await page.locator('#game.live').count();i++)await jump(500)
    assert.equal(await page.locator('#game.live').count(),0)
  }
  async function ready(n){
    assert.equal(await page.locator('#game.drilling').count(),1)
    assert.equal(await page.getAttribute('#drillStatus','data-swing'),String(n))
    assert.ok((await page.textContent('#drillStatus')).includes('Swing '+n+' of 5'))
  }

  // Start at the first tracked row. Change the random source afterwards
  // so re-planning on resume is distinguishable from continuing the queue.
  const rows=JSON.parse(JSON.stringify(seasonByKey('skenes').rows.slice(0,3)))
  await page.evaluate(()=>{Math.random=()=>0})
  await press('k')
  await choose('[data-action=seasons]')
  await choose('[data-season=skenes]')
  await page.evaluate(()=>{Math.random=()=>.9})
  await hiddenPitch()
  await pitch(135)
  const before=await storage()
  assert.equal(before.session.records.length,1)
  const first=before.session.records[0]
  assert.deepEqual(first.pitch.savant,rows[0])
  assert.equal(first.result.outcome,'Swing and miss')
  assert.equal(first.result.timingMs,-120)
  const target=Math.round(first.pitch.duration*1000)-120
  assert.ok(await page.isVisible('#startDrill'))
  await press('5')
  await jump(32) // Paint the drill stance after the original result clears.
  await ready(2)
  await shot('drill-ready')
  await pitch() // Taking a pitch neither uses a swing nor changes the count.
  await ready(2)
  assert.deepEqual(await storage(),before)
  for(const [index,ms] of [-90,-30,0,10].entries()){
    await ready(index+2)
    await pitch(target+ms)
    assert.deepEqual(await storage(),before)
  }

  const report=page.locator('#panel[open][data-view=drill] .drill-report')
  await report.waitFor()
  const swings=report.locator('tbody tr')
  assert.equal(await swings.count(),5)
  assert.match(await report.locator('.drill-metrics').textContent(),/60%.*3 of 5.*30 ms/s)
  assert.match(await report.locator('p').textContent(),/20 ms.*100 ms/)
  for(const [i,timing] of ['120 ms early','90 ms early','30 ms early','On time','10 ms late'].entries()){
    const line=await swings.nth(i).textContent()
    assert.ok(line.includes(timing),line)
    // The first pitch is low and to the right of Simple's reach limit.
    assert.match(line,/0\.2″ left.*4\.2″ high/s)
  }
  for(const [width,height] of [[1280,800],[390,844]]){
    await page.setViewportSize({width,height})
    assert.ok(await page.locator('#panel .panel-body').evaluate(el=>el.scrollWidth<=el.clientWidth))
    await shot('drill-report-'+width)
  }
  await page.setViewportSize({width:1280,height:800})
  await choose('[data-action=resumeDrill]')
  assert.equal(await page.locator('#game.drilling').count(),0)
  assert.deepEqual(await storage(),before)
  assert.equal(await page.textContent('#swings'),'1')
  await hiddenPitch()
  await press('t')
  await choose('[data-action=progress]')
  await choose('[data-action=drill]')
  assert.equal(await swings.count(),5)
  await press('Escape')
  assert.deepEqual(await storage(),before)
  await pitch()
  const resumed=await storage()
  assert.equal(resumed.session.records.length,2)
  assert.deepEqual(resumed.session.records[1].pitch.savant,rows[1])

  // A recorded take provides the delivery but no baseline swing.
  await press('v')
  await choose('[data-action=startDrill]')
  await ready(1)
  assert.ok(await page.isVisible('#exitDrill'))
  await page.locator('#exitDrill').click()
  assert.deepEqual(await storage(),resumed)
  await hiddenPitch()

  // Start from an earlier pitch, then exit during the delivery. No drill
  // throw should be queued as a retry or count as an additional pitch.
  await press('h')
  await choose('[data-review="0"]')
  await choose('[data-action=startDrill]')
  await ready(2)
  await press('Enter')
  await jump(1120)
  assert.equal(await page.locator('#game.drilling.live').count(),1)
  await press('Escape')
  await jump(1500)
  assert.equal(await page.locator('#game.drilling,#game.live').count(),0)
  assert.deepEqual(await storage(),resumed)
  await hiddenPitch()
  await pitch()
  const after=await storage()
  assert.equal(after.session.records.length,3)
  assert.deepEqual(after.session.records[2].pitch.savant,rows[2])
  assert.equal(await page.textContent('#swings'),'1')
  assert.deepEqual(errors,[])
  console.log('Five swings, skipped take, timing and barrel report, live exit and hidden sequence passed.')
}finally{await browser.close()}
