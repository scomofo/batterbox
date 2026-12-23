// A change of camera must not change pitch physics or the result of a
// swing. Use the same trigger time in all three views of the built game.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(12000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({volume:0,windup:1,bat:false}))
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}))
    window.trigger=buttons[7]
    navigator.getGamepads=()=>[{connected:true,axes:[0,0,0,0],buttons}]
  })
  await page.goto(url)
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const choose=async sel=>{await page.focus('#panel[open] '+sel);await press('Enter')}
  const jump=ms=>page.clock.fastForward(ms)
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const settle=async()=>{
    for(let i=0;i<30&&await page.locator('#game.live').count();i++)await jump(500)
    assert.equal(await page.locator('#game.live').count(),0)
    assert.ok(await page.isVisible('#review'))
  }

  await press('r')
  await choose('[data-profile=chapman]')
  await press('q')
  await choose('[data-toggle=contactPhysics]')
  await page.locator('#contact-hint').filter({hasText:/moving bat/}).waitFor()
  await choose('[data-action=fixedDrills]')
  await press('p')
  assert.equal(await page.inputValue('[data-key=target]'),'0')
  const flight=parseInt(await page.textContent('#breaks div:last-child b'),10)
  const trigger=1000+flight-120
  await press('Escape')

  const views=['Plate','Eyes','Calibrated']
  let chart
  for(const [i,camera] of views.entries()){
    await press('o')
    await page.selectOption('[data-key=camera]',camera)
    await press('Escape')
    await press('Enter')
    await jump(trigger-16)
    await page.evaluate(()=>window.trigger.pressed=true)
    await jump(16)
    await page.evaluate(()=>window.trigger.pressed=false)
    await jump(160)
    assert.equal(await page.locator('#game.in-play').count(),1)
    await settle()
    const saved=await records()
    assert.equal(saved.length,i+1)
    const {pitch,swing,result}=saved[i]
    assert.equal(pitch.camera,camera)
    assert.equal(pitch.display.speed,1)
    assert.equal(pitch.id,'four-seam')
    assert.equal(pitch.motion,'chapman')
    assert.equal(pitch.mph,98)
    assert.deepEqual(pitch.target,{x:0,y:0})
    assert.equal(pitch.mode,'Simple')
    assert.equal(swing.batter,'R')
    assert.ok(swing.swept&&swing.impact&&result.contact)
    assert.equal(Math.round(swing.time*1000),flight)
    assert.equal(pitch.duration,saved[0].pitch.duration,camera+' changed the flight time')
    assert.deepEqual(pitch.release,saved[0].pitch.release)
    assert.deepEqual(swing,saved[0].swing)
    assert.deepEqual(result,saved[0].result)

    const banner=await page.textContent('#result')
    await press('v')
    assert.equal(await page.textContent('.verdict'),result.outcome)
    const paths=await page.locator('svg[id^=batterboxFlight] path').evaluateAll(list=>list.map(p=>p.getAttribute('d')))
    assert.ok(paths.length>0)
    chart??=paths
    assert.deepEqual(paths,chart)
    if(Math.abs(result.bendFt)>=.1){
      const side=result.bendFt>0?'right':'left'
      assert.ok((await page.textContent('#panel')).includes(`Curved ${Math.abs(result.bendFt).toFixed(1)} ft ${side}`))
    }
    await choose('[data-action=replay]')
    await jump(1000+2*flight+50)
    assert.equal(await page.locator('#game.in-play').count(),1)
    await settle()
    assert.equal(await page.textContent('#result'),banner)
    assert.deepEqual(await records(),saved)
  }
  const [{pitch,result}]=await records()
  // The median release in Chapman's 917 tracked pitches is 53.3 ft
  // from the back point, or 7.2 ft in front of the rubber.
  assert.ok(Math.abs(pitch.extension-7.2)<1e-6)
  assert.ok(Math.abs(pitch.release.z-(53.3-17/12))<1e-6)
  assert.ok(Math.abs(result.bendFt)>=.1)
  assert.equal(result.timingMs,0)
  assert.deepEqual(errors,[])
  console.log('Chapman, 3D controller swing, flight, review and replay agree across all cameras.',{
    flightMs:flight,outcome:result.outcome,exitMph:result.exitMph,bendFt:result.bendFt,
  })
}finally{await browser.close()}
