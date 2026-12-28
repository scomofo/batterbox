// Exercise the full scoreless tenth and an alternate ending in the
// standalone game. Only the player inputs and browser clock are scripted.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { gameSeven } from '../src/gameSeven.js'
import { situationPitch } from '../src/situations.js'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.setDefaultTimeout(9000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    if(!localStorage['batterbox.options'])localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0,auto:true}))
  })
  await page.goto(url+'#moments',{timeout:45000})
  await page.waitForSelector('#panel[open] .moment-ticket')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const text=sel=>page.textContent(sel)
  const board=()=>text('#situationBoard .sb-spoken')
  const choose=async sel=>{await page.focus('#panel[open] '+sel);await press('Enter');await jump(32)}
  const practice=()=>page.evaluate(()=>[localStorage['batterbox.session.v1'],localStorage['batterbox.options']])
  const saved=()=>page.evaluate(()=>localStorage['batterbox.game7.v1'])
  const original=await practice()
  const rows=page.locator('#panel[open] .sb-replay')
  const shot=async name=>{
    if(process.env.MOMENTS_OUT)await page.screenshot({path:process.env.MOMENTS_OUT+'/'+name+'.png',animations:'disabled'})
  }
  async function view(width,height){
    await page.setViewportSize({width,height})
    await jump(100)
    if(await page.isVisible('#panel')){
      assert.ok(await page.locator('#panel .panel-body').evaluate(el=>el.scrollWidth<=el.clientWidth))
    }
  }
  async function finish(){
    for(let n=0;n<50&&await page.locator('#game.live').count();n++)await jump(500)
    assert.deepEqual(errors,[])
    assert.equal(await page.locator('#game.live').count(),0)
  }
  async function pitch(i,ms){
    const target=ms==null?125:Math.round(situationPitch(gameSeven[i]).duration*1000)-120+ms
    await press('Enter')
    await jump(1000+target)
    if(ms!=null)await press('Space')
    if(i===0&&ms==null)await shot(page.viewportSize().width<600?'delivery-phone':'delivery')
    await jump(ms==null?500:300)
    await finish()
  }
  await shot('intro')
  await choose('[data-action=playMoment]')
  assert.match(await board(),/Los Angeles 4, Toronto 4.*inning 10.*0–0 count, 0 outs. Bases empty/s)
  assert.equal(await page.getAttribute('#game','data-hitter'),'L')
  await page.waitForSelector('.stadium .dome')
  await shot('ready')
  const historical=[null,-130,-40,null,null,null,null,null,-78,-130,-78,null,33]
  for(const [i,ms] of historical.entries()){
    const row=gameSeven[i]
    assert.match(await text('#momentStatus'),/Recorded/)
    assert.equal(await page.getAttribute('#game','data-hitter'),row.batter)
    assert.ok((await board()).includes(row.balls+'–'+row.strikes+' count, '+row.outs+' out'))
    await pitch(i,ms)
    assert.equal(JSON.parse(await saved()).length,i+1)
    assert.doesNotMatch(await text('#result'),/cutter|splitter|fastball|curveball/i)
    if(i===4)assert.match(await text('#result'),/blocked/)
  }
  assert.equal(await rows.count(),13)
  assert.match(await text('.moment-compare'),/LA won 5–4 in 11.*Tied 4–4.*13 recorded · 0 simulated/s)
  assert.match(await text('.moment-compare'),/Your result.*Groundout, strikeout, flyout\./s)
  assert.match(await rows.last().textContent(),/Cutter · 91.5 mph/)
  await shot('scoreless')
  const tied=await saved()
  await choose('[data-index="0"]')
  assert.equal(await page.getAttribute('#game','data-hitter'),'L')
  assert.match(await board(),/0 outs/)
  await finish()
  assert.equal(await saved(),tied)
  assert.equal(await rows.count(),13)
  assert.equal(await page.getAttribute('#game','data-hitter'),'R')

  await choose('[data-action=retrySituation]')
  await pitch(0,17)
  assert.match(await board(),/Toronto 5.*0 outs/s)
  assert.match(await text('.moment-compare'),/Toronto won 5–4.*1 recorded · 0 simulated/s)
  assert.match(await text('.sb-decision'),/\d+ ft walk-off home run/)
  await shot('winner')
  await view(390,844)
  await shot('winner-phone')
  const won=await saved()
  await page.reload({timeout:45000})
  await page.waitForSelector('#panel[open] [data-action=resumeMoment]')
  await choose('[data-action=resumeMoment]')
  assert.match(await text('.moment-compare'),/Toronto won 5–4/)
  await choose('[data-index="0"]')
  await finish()
  assert.equal(await rows.count(),1)
  assert.equal(await saved(),won)
  await press('Escape')
  await press('Escape')
  await jump(50)
  assert.equal(await page.isVisible('.stadium .dome'),false)
  assert.deepEqual(await practice(),original)

  // Reach the challenge from the trophy and take the first two. The
  // count differs from the 2025 game after the second pitch.
  await page.tap('#situations')
  await page.tap('[data-action=moments]')
  await shot('intro-phone')
  await page.tap('[data-action=playMoment]')
  await jump(100)
  await shot('ready-phone')
  await pitch(0,null)
  await pitch(1,null)
  assert.match(await text('#momentStatus'),/Simulated/)
  assert.match(await board(),/1–1 count/)
  await shot('switch-phone')
  await pitch(null,null)
  await press('t')
  assert.equal(await rows.count(),3)
  assert.match(await rows.first().textContent(),/Simulated/)
  assert.match(await rows.last().textContent(),/Recorded/)
  const branch=await saved(), count=await board()
  await choose('[data-index="2"]')
  await finish()
  assert.equal(await saved(),branch)
  assert.equal(await board(),count)
  await page.reload({timeout:45000})
  await page.waitForSelector('[data-action=resumeMoment]')
  await choose('[data-action=resumeMoment]')
  assert.equal(await board(),count)
  assert.match(await text('#momentStatus'),/Simulated/)
  await press('t')
  assert.equal(await rows.count(),3)
  await shot('resumed')
  await choose('.panel-bottom .primary')
  await pitch(null,null)
  assert.equal(JSON.parse(await saved()).length,4)
  await press('Escape')
  await press('7')
  assert.ok(await page.isVisible('.moment-ticket'))
  await press('Escape')
  await view(1366,768)
  // Enter from stats and play a walk-off with only the gamepad.
  await page.evaluate(()=>{
    window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
    navigator.getGamepads=()=>[window.pad]
  })
  const tap=async button=>{
    for(const value of [true,false]){
      await page.evaluate(([i,v])=>window.pad.buttons[i].pressed=v,[button,value])
      await jump(16)
    }
  }
  await jump(32)
  await tap(3)
  for(let i=0;i<6&&!await page.locator('.pad-focus[data-action=situations]').count();i++)await tap(13)
  await tap(0)
  await tap(12)
  assert.ok(await page.isVisible('.pad-focus[data-action=moments]'))
  await tap(0)
  // A live save defaults to resume. Explicitly choose a fresh attempt.
  assert.ok(await page.isVisible('.pad-focus[data-action=resumeMoment]'))
  await tap(13)
  assert.ok(await page.isVisible('.pad-focus[data-action=playMoment]'))
  await tap(0)
  assert.match(await board(),/Toronto 4.*inning 10/s)
  await tap(0)
  // Subtract the release frame of A and the press frame of RT.
  await jump(1000+Math.round(situationPitch(gameSeven[0]).duration*1000)-120+17-32)
  await tap(7)
  await jump(300)
  await finish()
  assert.match(await board(),/Toronto 5.*0 outs/s)
  assert.match(await text('.moment-compare'),/Toronto won 5–4/)
  await tap(1)
  await tap(1)
  assert.deepEqual(await practice(),original)
  assert.deepEqual(errors,[])
  console.log('All 13 pitches, side changes, walk-off, permanent simulation, saved branch, replay and controller passed')
}finally{await browser.close()}
