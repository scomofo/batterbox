// With the network switched off, supply only the project page. All assets
// including the WebAssembly collision code must be embedded in that file.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:800}})
  const html=await readFile(new URL('../dist/index.html',import.meta.url))
  const url='http://127.0.0.1/batterbox/'
  await page.route(url,route=>route.fulfill({body:html,contentType:'text/html; charset=utf-8'}))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{
    if(req.url()!==url&&!/^(data|blob):/.test(req.url()))errors.push(req.url())
  })
  const press=key=>page.keyboard.press(key)
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const option=page.getByRole('button',{name:'3D contact'})
  const settle=async()=>{
    for(let i=0;i<24&&await page.locator('#game.live').count();i++)await page.clock.fastForward(500)
    assert.equal(await page.locator('#game.live').count(),0)
    assert.ok(await page.isVisible('#result'))
  }
  await page.clock.install()
  await page.goto(url)
  await page.locator('#simple[aria-pressed="true"]').waitFor()
  await page.clock.pauseAt(new Date(Date.now()+60000))
  await press('m')
  await press('o')
  assert.equal(await option.getAttribute('aria-pressed'),'false')
  await option.focus()
  await press('Space')
  await page.locator('#contact-hint').filter({hasNotText:/loading/i}).waitFor({state:'attached'})
  assert.equal(await option.getAttribute('aria-pressed'),'true')
  await press('Escape')

  // Read the game's flight time and start the 120 ms swing on schedule.
  await press('p')
  const flight=parseInt(await page.textContent('#breaks div:last-child b'),10)
  assert.ok(flight>300&&flight<600)
  await press('Escape')
  const trigger=1600+flight-120
  await press('Enter')
  await page.clock.fastForward(trigger)
  await press('Space')
  await page.clock.runFor(160)
  assert.ok(await page.locator('#game.in-play').count())
  await settle()
  const [hit]=await records()
  const {impact}=hit.result
  assert.equal(hit.pitch.mode,'Simple')
  assert.equal(hit.swing.swept,true)
  assert.ok(hit.result.contact&&Math.abs(hit.result.timingMs)<=1)
  assert.ok(impact.along>24&&impact.along<31)
  assert.ok(Math.abs(impact.batSpeed-hit.swing.batMph)<2)
  assert.equal(hit.swing.impact.time,impact.time)
  assert.equal(hit.result.exitMph,Math.round(impact.exitVelocity*10)/10)
  const banner=await page.textContent('#result')

  // Reload to exercise the stored collision and the user's saved preference.
  await page.reload()
  await page.locator('#simple[aria-pressed="true"]').waitFor()
  await press('o')
  assert.equal(await option.getAttribute('aria-pressed'),'true')
  await press('Escape')
  await press('v')
  const detail=page.locator('.impact-detail')
  assert.deepEqual(await detail.locator('b').allTextContents(),[
    impact.along.toFixed(1)+' in',impact.batSpeed.toFixed(1)+' mph',
    Math.round(impact.spinRpm).toLocaleString('en-US')+' rpm',
  ])
  await page.locator('[data-action="replay"]').click()
  assert.match(await page.textContent('#actionText'),/Replay/)
  await page.clock.fastForward(1600+2*flight+60)
  assert.ok(await page.locator('#game.in-play').count())
  await settle()
  assert.equal(await page.textContent('#result'),banner)
  assert.deepEqual(await records(),[hit])

  // Five inches high is inside the standard assist window but clears the
  // ball completely in 3D. Keep the same timing as the Simple swing.
  await press('d')
  await press('Enter')
  for(let i=0;i<5;i++)await press('ArrowUp')
  await page.clock.fastForward(trigger)
  await press('Space')
  await page.clock.runFor(240)
  await settle()
  const [,miss]=await records()
  assert.equal(miss.pitch.mode,'Hard')
  assert.equal(miss.swing.swept,true)
  assert.equal(miss.swing.y,5)
  assert.ok(Math.abs(miss.result.timingMs)<=1)
  assert.equal(miss.swing.impact,null)
  assert.equal(miss.result.outcome,'Swing and miss')
  assert.equal(miss.count.strikes,1)
  await press('v')
  assert.equal(await detail.count(),0)
  await press('Escape')

  // Aim the committed swing with the two sticks. Pulling the left stick
  // away after the bat enters the hitting zone must not erase a hit.
  await page.evaluate(()=>{
    window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[window.pad]
    window.pad.buttons[0].pressed=true
  })
  await page.clock.fastForward(32)
  await page.evaluate(()=>{window.pad.buttons[0].pressed=false})
  await page.clock.fastForward(trigger-16)
  await page.evaluate(()=>{
    window.pad.buttons[7].pressed=true
    window.pad.axes[3]=-.5
  })
  await page.clock.fastForward(16)
  await page.clock.fastForward(84)
  await page.evaluate(()=>{
    window.pad.buttons[7].pressed=false
    window.pad.axes[1]=1
    window.pad.axes[3]=1
  })
  await page.clock.runFor(80)
  await settle()
  const padHit=(await records())[2]
  assert.equal(padHit.pitch.mode,'Hard')
  assert.equal(padHit.swing.y,0)
  assert.ok(padHit.swing.attack>18&&padHit.result.impact)
  assert.deepEqual(errors,[])
  console.log('Offline 3D contact, saved review, replay, Hard miss and gamepad hit passed.',{
    along:impact.along,batSpeed:impact.batSpeed,exitMph:hit.result.exitMph,missHeight:miss.swing.y,
  })
}finally{
  await browser.close()
}
