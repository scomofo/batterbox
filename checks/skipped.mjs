// Force missed rendering ticks in the standalone game. Control the clock,
// never the pitch calculations, scorekeeper, or the delivery renderer.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { seasonByKey } from '../src/seasons.js'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0,bat:false,auto:true}))
    window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[window.pad]
    window.draws=0
    const gradient=CanvasRenderingContext2D.prototype.createRadialGradient
    CanvasRenderingContext2D.prototype.createRadialGradient=function(...args){
      const [x,y,,,,r]=args
      if(this.canvas.id==='field'&&x===-r*.4&&y===-r*.48)window.draws++
      return gradient.apply(this,args)
    }
  })
  await page.goto(url)
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  await page.context().setOffline(true)
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const text=sel=>page.textContent(sel)
  const choose=async selector=>{await page.focus('#panel[open] '+selector);await press('Enter')}
  const tap=async code=>{
    await page.evaluate(i=>window.pad.buttons[i].pressed=true,code)
    await jump(16)
    await page.evaluate(i=>window.pad.buttons[i].pressed=false,code)
    await jump(16)
  }
  const records=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.session.v1')??'{}').records??[])
  const hidden=async()=>{
    assert.equal(await text('#pitchName'),'Hidden pitch')
    assert.equal(await text('#mph'),'—')
    assert.equal(await text('#rpm'),'—')
    assert.equal(await page.isVisible('#review'),false)
  }
  const take=async()=>{await jump(1120);await jump(800)}
  await press('k')
  await choose('[data-track=r-ff]')
  assert.equal(await text('#mph'),'105.5')
  // Two visible strikes, then reproduce the old zero-frame strikeout.
  for(let i=0;i<2;i++){await press('Enter');await take()}
  const before=await records()
  assert.equal(before.length,2)
  assert.equal(before[1].count.strikes,2)
  await press('Enter')
  await jump(970)
  await press('Space')
  await page.evaluate(()=>window.draws=0)
  await jump(500)
  assert.equal(await page.evaluate(()=>window.draws),0)
  assert.deepEqual(await records(),before)
  assert.equal(await text('#actionText'),'Swing')
  assert.ok(await page.isEnabled('#action'))
  assert.match(await text('.notification'),/Retrying/)
  assert.ok(!await page.isVisible('#result'))
  // A second stall with a single draw at the exact instant of release
  // still cannot turn a skipped flight into a strikeout.
  await jump(1000)
  await jump(500)
  assert.equal(await text('#actionText'),'Retry Pitch')
  assert.match(await text('#result'),/Count unchanged/)
  assert.ok(!await page.isVisible('#review'))
  if(process.env.STALL_OUT)await page.screenshot({path:process.env.STALL_OUT})
  await jump(5000)
  assert.equal(await text('#actionText'),'Retry Pitch')
  assert.equal(await page.locator('#game.live').count(),0)
  assert.deepEqual(await records(),before)
  await press('d')
  assert.equal(await text('#actionText'),'Retry Pitch')
  await press('o')
  await page.selectOption('[data-key=mode]','Simple')
  await press('Escape')
  assert.equal(await text('#actionText'),'Retry Pitch')
  // Start with A and hit the same pitch on time with RT. The old swing
  // must not survive the retry. One and only one swing can be scored.
  await tap(0)
  await jump(1237-32)
  await tap(7)
  await page.clock.runFor(160)
  assert.equal(await page.locator('#game.in-play').count(),1)
  await jump(8000)
  await jump(800)
  const after=await records()
  assert.equal(after.length,3)
  const hit=after[2]
  assert.equal(hit.pitch.trackId,'r-ff')
  assert.equal(hit.pitch.display.retries,2)
  assert.ok(hit.pitch.display.frames>0&&hit.pitch.display.gapMs<357)
  assert.equal(hit.result.timingMs,0)
  assert.equal(hit.result.contact,true)
  assert.equal(await text('#swings'),'1')
  await press('v')
  assert.match(await text('#panel'),/2 skipped attempts/)
  await choose('[data-action=replay]')
  await jump(1900)
  await jump(800) // Leave the slow-motion contact hold.
  await jump(16000)
  await jump(1200)
  await jump(2300)
  assert.deepEqual(await records(),after)
  assert.equal(await page.locator('#game.live').count(),0)

  // Adaptive selection, tempo, fatigue and the hitter's read must survive
  // a skipped pitch. Changing the random source detects any re-planning.
  await press('r')
  await choose('[data-profile=nolan-ryan]')
  await press('q')
  await choose('[data-action=matchup]')
  await page.evaluate(()=>{Math.random=()=>.38})
  await press('Enter')
  await page.evaluate(()=>{Math.random=()=>.92})
  await jump(2000)
  await hidden()
  assert.deepEqual(await records(),after)
  await take()
  const adaptive=(await records()).at(-1)
  assert.equal(adaptive.pitch.seed,.38)
  assert.equal(adaptive.pitch.rhythm.lift,(.38*2-1)*1.6)
  assert.equal(adaptive.pitch.display.retries,1)
  assert.equal(adaptive.pitch.work.number,1)
  assert.equal(adaptive.pitch.callPlan.strikes,hit.count.strikes)
  assert.equal(adaptive.swing,null)
  await press('Enter')
  await take()
  assert.equal((await records()).at(-1).pitch.work.number,2)

  // A deliberate rest invalidates the old fatigue on a pending throw.
  await press('Enter')
  await jump(1600)
  await jump(1600)
  assert.equal(await text('#actionText'),'Retry Pitch')
  await press('q')
  await choose('[data-action=restPitcher]')
  await press('Escape')
  assert.equal(await text('#actionText'),'Next Pitch')
  await press('Enter')
  await take()
  const rested=(await records()).at(-1)
  assert.equal(rested.pitch.work.number,1)
  assert.equal(rested.pitch.display.retries,0)

  // A season consumes one row, even if the app loses focus during a retry.
  await page.evaluate(()=>{Math.random=()=>0})
  await press('k')
  await choose('[data-action=seasons]')
  await choose('[data-season=skenes]')
  await press('Enter')
  await jump(1550)
  await hidden()
  await page.evaluate(()=>{
    for(const value of [true,false]){
      Object.defineProperty(document,'hidden',{configurable:true,value})
      document.dispatchEvent(new Event('visibilitychange'))
    }
    delete document.hidden
  })
  await hidden()
  assert.equal(await text('#actionText'),'Retry Pitch')
  await press('o')
  await page.selectOption('[data-key=camera]','Eyes')
  await press('Escape')
  await hidden()
  assert.equal(await text('#actionText'),'Retry Pitch')
  for(let i=0;i<2;i++){
    await press('Enter')
    await take()
    const saved=await records()
    assert.equal(saved.length,7+i)
    const {pitch}=saved.at(-1)
    assert.equal(pitch.display.retries,1-i)
    assert.equal(pitch.camera,'Eyes')
    assert.deepEqual(pitch.savant,JSON.parse(JSON.stringify(seasonByKey('skenes').rows[i])))
  }
  // Retrying a preselected Blind Mix must not advance the 24-pitch
  // sequence. Give the first two plans different seeds, then change
  // the source again so a regenerated batch would be distinguishable.
  await press('r')
  await choose('[data-profile=nolan-ryan]')
  await press('q')
  await page.evaluate(()=>{
    let n=0
    Math.random=()=>.2+.001*n++
  })
  await page.selectOption('[data-key=calling]','Mix')
  await page.evaluate(()=>{Math.random=()=>.9})
  await press('Escape')
  await press('Enter')
  await jump(1800)
  await jump(1800)
  await hidden()
  assert.equal(await text('#actionText'),'Retry Pitch')
  // Camera changes must preserve both the pending throw and its sequence.
  await press('k')
  await choose('[data-action=calibrate]')
  await hidden()
  assert.equal(await text('#actionText'),'Retry Pitch')
  for(let i=0;i<2;i++){
    if(i){
      await press('o')
      await page.selectOption('[data-key=camera]','Plate')
      await press('Escape')
    }
    await press('Enter')
    await take()
    const {pitch}=(await records()).at(-1)
    assert.equal(pitch.camera,i?'Plate':'Calibrated')
    assert.equal(pitch.display.retries,i===0?2:0)
    assert.ok(Math.abs(pitch.seed-(.204+.005*i))<1e-8,'Blind Mix seed '+pitch.seed)
  }
  assert.deepEqual(errors,[])
  console.log('Skipped 105.5 mph strikeout prevented. Controller retry, review, replay, adaptive workload, season order and Blind Mix passed.')
}finally{await browser.close()}
