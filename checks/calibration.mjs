// Exercise the standalone build. Compare actual canvas coordinates at each
// simulated browser frame to the fit at that frame's wall-clock timestamp.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { makePitch } from '../src/physics.js'
import { pitchLens, projectPitch } from '../src/optics.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  await page.clock.install()
  await page.addInitScript(()=>{
    if(!localStorage.getItem('batterbox.options')){
      localStorage.setItem('batterbox.options',JSON.stringify({speed:.5,volume:0,windup:1}))
    }
    window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[window.pad]
    window.framesDrawn=[]
    const gradient=CanvasRenderingContext2D.prototype.createRadialGradient
    CanvasRenderingContext2D.prototype.createRadialGradient=function(...args){
      const [x,y,,,,r]=args
      if(this.canvas.id==='field'&&x===-r*.4&&y===-r*.48&&document.querySelector('#game.live')){
        const m=this.getTransform()
        window.framesDrawn.push({time:performance.now(),x:m.e,y:m.f,r,contact:!!document.querySelector('#game.in-play')})
      }
      return gradient.apply(this,args)
    }
  })
  const response=await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  assert.equal(response.status(),200)
  await page.waitForSelector('#controls.connected')
  const key=k=>page.keyboard.press(k)
  const pad=async i=>{
    await page.evaluate(i=>window.pad.buttons[i].pressed=true,i)
    await page.clock.runFor(25)
    await page.evaluate(i=>window.pad.buttons[i].pressed=false,i)
    await page.clock.runFor(25)
  }
  const text=selector=>page.locator(selector).textContent()
  const records=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.session.v1')).records)
  const activate=async selector=>{
    await page.focus(selector)
    await key('Enter')
  }
  const clock=()=>page.evaluate(()=>performance.now())
  const read=()=>page.evaluate(()=>window.framesDrawn.splice(0))
  const settings=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.options')))
  await page.clock.pauseAt(new Date(Date.now()+60000))
  await key('k')
  assert.equal(await page.locator('[data-track]').count(),8)
  await page.focus('[data-key="screenWidth"]')
  await key('ArrowRight')
  assert.equal((await settings()).screenWidth,61)
  const bar=await page.locator('.measure span').boundingBox()
  assert.ok(Math.abs(bar.width-1280*5/61)<.05)
  await key('Escape')
  await pad(11)
  assert.equal(await page.locator('.pad-focus').getAttribute('data-track'),'r-ff')
  await pad(0)
  assert.equal(await text('#mph'),'105.5')
  assert.equal(await text('#armSlot'),'357 ms')
  assert.equal((await settings()).speed,1)
  await pad(5)
  assert.equal(await text('#mph'),'93.7')
  await key('[')
  assert.equal(await text('#mph'),'105.5')
  await key('Enter')
  const release=(await clock())+1000
  await page.clock.fastForward(1000)
  await page.clock.runFor(440)
  const [record]=await records()
  const frames=(await read()).filter(f=>f.time-release<record.pitch.duration*1000)
  assert.ok(frames.length>=21)
  assert.equal(record.pitch.display.frames,frames.length)
  assert.ok(record.pitch.display.gapMs<=17)
  const pitch=makePitch({trackId:'r-ff'})
  const lens=pitchLens(1280,720,await settings())
  for(const frame of frames){
    const expected=projectPitch(lens,pitch.position((frame.time-release)/1000))
    for(const k of ['x','y','r'])assert.ok(Math.abs(frame[k]-expected[k])<.01,JSON.stringify({k,frame,expected,release}))
  }
  assert.equal(record.pitch.trackId,'r-ff')
  assert.match(await text('.arrival'),/95.2 mph at plate · 357 ms/)
  await key('v')
  assert.match(await text('#panel'),/360 ms/)
  assert.match(await text('#panel'),/pitch frames/)
  await activate('[data-action="replay"]')
  await page.clock.fastForward(1000)
  await page.clock.runFor(100)
  assert.ok((await read()).length>=6)
  await page.clock.fastForward(800)
  await page.clock.fastForward(1900)
  assert.equal((await records()).length,1)
  await key('Enter')
  await page.clock.fastForward(1237)
  await key('Space')
  await page.clock.runFor(165)
  const impact=(await read()).find(f=>f.contact)
  assert.ok(impact)
  const plate=projectPitch(lens,pitch.position(pitch.duration))
  for(const k of ['x','y','r'])assert.ok(Math.abs(plate[k]-impact[k])<.01)
  await page.clock.fastForward(4500)
  await page.clock.fastForward(600)
  const swing=(await records())[1]
  assert.ok(swing.result.contact)
  assert.equal(swing.result.timingMs,0)
  await key('g')
  assert.match(await text('#lesson'),/105.5/)
  await key('Escape')
  await key('b')
  assert.equal(await text('#mph'),'—')
  assert.equal(await text('#pitchName'),'Hidden pitch')
  await key('p')
  await page.focus('[data-key="extension"]')
  await key('ArrowRight')
  await key('Escape')
  assert.equal((await settings()).extension,6.5)
  await page.reload()
  assert.equal((await settings()).screenWidth,61)
  assert.equal((await settings()).camera,'Calibrated')
  await key('v')
  assert.match(await text('#panel'),/105.5 mph/)
  assert.deepEqual(failures,[])
  console.log({frames:frames.length,flightMs:pitch.duration*1000,impact,exitMph:swing.result.exitMph})
  console.log('Calibration, tracked release, frame positions, keyboard, gamepad, contact and stored replay passed.')
}finally{
  await browser.close()
}
