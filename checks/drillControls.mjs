// A saved Hard pitch can launch a 3D drill even while normal practice is
// set to Standard contact. Drive the controller through the real menus.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'

const url='http://localhost/batterbox/'
const html=await readFile(new URL('../dist/index.html',import.meta.url))
const pitch=makePitch({seed:.42,batter:'L',boxUp:6,windup:1})
Object.assign(pitch,{mode:'Hard',camera:'Plate',profile:'Custom',display:{speed:.5}})
const swing={time:.2,triggerMs:160,batter:'L',x:0,y:0,attack:8,batMph:74,swept:true}
const source=JSON.parse(JSON.stringify({pitch,swing,result:evaluateSwing(pitch,swing)}))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1024,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(record=>{
    localStorage.setItem('batterbox.session.v1',JSON.stringify({records:[record]}))
    localStorage.setItem('batterbox.options',JSON.stringify({volume:0,bat:false,windup:1,auto:true}))
    window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}
    navigator.getGamepads=()=>[window.pad]
  },source)
  await page.goto(url,{timeout:45000})
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const jump=ms=>page.clock.fastForward(ms)
  const tap=async code=>{
    await page.evaluate(i=>window.pad.buttons[i].pressed=true,code)
    await jump(16)
    await page.evaluate(i=>window.pad.buttons[i].pressed=false,code)
    await jump(16)
  }
  const hide=()=>page.evaluate(()=>{
    for(const value of [true,false]){
      Object.defineProperty(document,'hidden',{configurable:true,value})
      document.dispatchEvent(new Event('visibilitychange'))
    }
    delete document.hidden
  })
  const stored=()=>page.evaluate(()=>[localStorage['batterbox.session.v1'],localStorage['batterbox.options']])
  const original=await stored()
  const focused=()=>page.getAttribute('#panel .pad-focus','data-action')
  const attempt=n=>page.waitForSelector('#game.drilling #drillStatus[data-swing="'+n+'"]')
  // Leave an unscored delivery pending while training an older one.
  await tap(0)
  await hide()
  assert.equal(await page.textContent('#actionText'),'Retry Pitch')
  await tap(3)
  for(let i=0;i<5 && await focused()!=='last';i++)await tap(13)
  assert.equal(await focused(),'last')
  await tap(0)
  assert.equal(await focused(),'startDrill')
  await tap(0)
  await attempt(2)
  assert.match(await page.textContent('#result'),/Hard · 0.5× · 3D contact/)
  await tap(0)
  await page.waitForSelector('#game.live')
  await jump(1100)
  await hide()
  await attempt(2)
  assert.deepEqual(await stored(),original)

  // Hide after contact. The committed hit belongs only to the drill.
  await tap(0)
  await jump(1000+Math.round((crossingTime(pitch)-.12)*2000)-32)
  await tap(7)
  await jump(270)
  assert.equal(await page.locator('#game.in-play').count(),1)
  await hide()
  await attempt(3)
  assert.match(await page.textContent('#drillCard'),/On time/)
  await jump(4000)
  assert.equal(await page.locator('#game.live').count(),0)
  for(let i=0;i<3;i++){
    await tap(0)
    await jump(1120)
    await tap(7)
    await jump(1000)
  }
  assert.equal(await focused(),'resumeDrill')
  assert.equal(await page.locator('.drill-report tbody tr').count(),5)
  await tap(15)
  assert.equal(await focused(),'againDrill')
  await tap(0)
  await attempt(1)
  await tap(1)
  assert.equal(await page.locator('#game.drilling').count(),0)
  assert.equal(await page.textContent('#actionText'),'Retry Pitch')
  assert.deepEqual(await stored(),original)
  await tap(0)
  await jump(1100)
  await jump(500)
  const records=JSON.parse((await stored())[0]).records
  assert.equal(records.length,2)
  assert.equal(records[1].pitch.mode,'Simple')
  assert.equal(records[1].pitch.display.speed,1)
  assert.equal(records[1].pitch.batter,'R')
  assert.ok(await page.isVisible('#stopAuto'))
  assert.deepEqual(errors,[])
  console.log('Controller, 3D, half speed, interrupted drill, fresh set and original retry passed.')
}finally{await browser.close()}
