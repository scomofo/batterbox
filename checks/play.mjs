// Serve the release as a project page, with no support for other asset requests.
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const server=createServer((req,res)=>{
  if(req.url!=='/batterbox/'){res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
let browser
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1152,height:720}})
  const failures=[]
  page.on('pageerror',err=>failures.push(err.message))
  page.on('request',r=>{if(!r.url().endsWith('/batterbox/')&&!r.url().startsWith('data:'))failures.push(r.url())})
  page.setDefaultTimeout(18000)
  await page.clock.install()
  await page.addInitScript(()=>{
    window.testPad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[window.testPad]
    window.tapKey=i=>{window.testPad.buttons[i].pressed=true;setTimeout(()=>window.testPad.buttons[i].pressed=false,150)}
  })
  await page.goto('http://127.0.0.1:'+server.address().port+'/batterbox/')
  await page.waitForSelector('.connected')
  await page.click('#field',{position:{x:100,y:180}})
  await page.clock.pauseAt(new Date(Date.now()+60000))
  await page.evaluate(()=>window.tapKey(6))
  await page.clock.runFor(200)
  await page.waitForSelector('#hard[aria-pressed="true"]')
  await page.evaluate(()=>{
    const pad=window.testPad
    pad.axes=[.37,0,0,-.83]
    window.tapKey(0)
  })
  // Keep the same polling phase on both button presses. This simulates
  // the browser's 16 ms gamepad poll independently of CI render speed.
  await page.clock.runFor(1888)
  await page.evaluate(()=>window.tapKey(7))
  await page.clock.runFor(190)
  assert.ok(await page.locator('#game.in-play').count())
  assert.equal(await page.isVisible('#result'),false)
  await page.clock.runFor(3900)
  await page.clock.resume()
  await page.waitForSelector('#review')
  const {swing,pitch,result}=await page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records[0])
  console.log({swing, timing:result.timingMs, outcome:result.outcome, launch:result.launchAngle})
  assert.equal(pitch.mode,'Hard')
  assert.ok(swing.x>3&&swing.x<5)
  assert.ok(swing.attack>26)
  assert.ok(result.contact)
  assert.ok(Math.abs(result.timingMs)<10)
  assert.ok(result.launchAngle>30)
  await page.click('#review')
  await page.click('[data-action="replay"]')
  await page.waitForSelector('#game:not(.live)')
  assert.equal(await page.textContent('#pitches'),'1')
  await page.click('#simple')
  await page.click('#mix')
  await page.click('#action')
  assert.equal(await page.textContent('#pitchName'),'Hidden pitch')
  assert.equal(await page.textContent('#mph'),'—')
  await page.waitForSelector('#review')
  assert.ok((await page.textContent('.reveal')).includes('mph'))
  assert.equal(await page.textContent('#pitches'),'2')
  const tapPad=async button=>{
    await page.evaluate(i=>window.tapKey(i),button)
    await page.waitForTimeout(240)
  }
  await tapPad(12)
  const selected=()=>page.locator('#panel .pad-focus')
  assert.equal(await selected().getAttribute('data-profile'),'bp-coach')
  await tapPad(15)
  await tapPad(13)
  assert.equal(await selected().getAttribute('data-action'),'aa')
  await tapPad(0)
  await tapPad(13)
  assert.equal(await selected().getAttribute('data-profile'),'kit-navarro')
  await tapPad(12)
  await tapPad(12)
  await tapPad(14)
  await tapPad(0)
  assert.equal(await page.textContent('#profileName'),'BP Coach')
  assert.equal(await page.textContent('#mph'),'60')
  await tapPad(0)
  await page.waitForSelector('#review')
  const coach=await page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records[2])
  assert.equal(coach.pitch.profile,'BP Coach')
  assert.equal(coach.result.outcome,'Called strike')
  assert.deepEqual(coach.pitch.target,{x:0,y:0})
  assert.deepEqual(failures,[])
  console.log('Controller path, replay, blind pitch, BP Coach and standalone build passed.')
}finally{
  await browser?.close()
  server.close()
}
