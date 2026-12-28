// Verify the offline game clock, the actual overlay and the weather
// snapshots in saved pitches. Replaying must not advance the forecast.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { weatherAt, weatherLabel } from '../src/weather.js'

const html=await readFile(process.env.BUILD_PATH||new URL('../dist/index.html',import.meta.url))
const url='http://localhost:3018/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    if(!localStorage['batterbox.options'])localStorage['batterbox.options']=JSON.stringify({
      windup:1,volume:0,bat:false,graphics:'Performance',
    })
  })
  await page.goto(url,{timeout:60000})
  await page.waitForSelector('.park-air')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=k=>page.keyboard.press(k)
  const tick=async ms=>{await page.clock.fastForward(ms);assert.deepEqual(errors,[])}
  const weather=page.getByLabel('Weather',{exact:true})
  const label=page.locator('#weatherRead')
  const air=page.locator('.park-air')
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const sky=()=>air.evaluate(c=>{
    const pixels=c.getContext('2d').getImageData(0,0,350,180).data
    return pixels.reduce((n,v)=>Math.imul(n,31)+v|0,0)
  })
  await press('o')
  await weather.selectOption('Live')
  await press('Escape')
  await tick(300)
  const live={park:'Classic',weather:'Live'}
  const clear=await sky()
  let lastPitch
  for(let i=0;i<11;i++){
    assert.equal(await label.textContent(),weatherLabel(weatherAt(live,i)))
    lastPitch=await sky()
    await press('Enter')
    await tick(1120)
    await tick(800)
    await tick(300)
    const log=await records()
    assert.equal(log.length,i+1)
    assert.deepEqual(log[i].pitch.conditions,weatherAt(live,i))
  }
  assert.notEqual(clear,await sky())
  const rain=await sky()
  await tick(2200)
  assert.equal(rain,await sky(),'Performance holds the sky still between pitches')
  await press('v')
  await page.focus('#panel[open] [data-action=replay]')
  await press('Enter')
  await tick(240)
  assert.equal(await sky(),lastPitch,'Replay should draw the recorded front')
  await tick(2300)
  await tick(2500)
  await tick(500)
  assert.equal((await records()).length,11)
  assert.equal(rain,await sky())
  await page.reload()
  await tick(300)
  assert.equal(await label.textContent(),weatherLabel(weatherAt(live,11)))
  assert.equal(rain,await sky())
  await press('o')
  const park=page.getByLabel('Ballpark',{exact:true})
  await park.selectOption('Toronto')
  assert.ok(await weather.isDisabled())
  assert.equal(await weather.inputValue(),'Clear')
  await press('Escape')
  await tick(300)
  assert.ok(await label.isHidden())
  await press('Enter')
  await tick(1120)
  await tick(800)
  assert.equal((await records()).at(-1).pitch.conditions,undefined)
  assert.deepEqual(errors,[])
  console.log('Live sky, saved wind, replay, indoor roof and weather after a reload passed.')
}finally{await browser.close()}
