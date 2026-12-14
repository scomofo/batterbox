// Reproduce foul contact on the built site with real keyboard events.
// Capture the rendered baseball's transform to check live and replay timing.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { makePitch } from '../src/physics.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({volume:0,windup:1}))
    window.samples=[]
    const gradient=CanvasRenderingContext2D.prototype.createRadialGradient
    CanvasRenderingContext2D.prototype.createRadialGradient=function(...args){
      const [x,y,,,,r]=args
      if(this.canvas.id==='field'&&x===-r*.4&&y===-r*.48&&document.querySelector('#game.in-play')){
        const m=this.getTransform()
        window.samples.push({x:m.e,y:m.f,r})
      }
      return gradient.apply(this,args)
    }
  })
  const response=await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  assert.equal(response.status(),200)
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const records=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.session.v1')).records)
  const read=()=>page.evaluate(()=>window.samples.splice(0))
  const duration=Math.round(makePitch().duration*1000)
  async function foul(ms){
    await press('Enter')
    await page.clock.fastForward(1000+duration-120+ms)
    await press('Space')
    await page.clock.runFor(120-ms+570)
    await page.clock.fastForward(1200)
    const {result}= (await records()).at(-1)
    assert.equal(result.outcome,'Foul ball')
    assert.equal(result.timingMs,ms)
    return read()
  }
  const chop=await foul(-65)
  assert.ok(chop.length>15)
  assert.ok(chop[3].y>chop[0].y+110&&chop.at(-1).y<chop[3].y-65)
  assert.ok(chop.at(-1).x<140,'The ball needs to roll past first dirt contact')
  const back=await foul(86)
  assert.ok(back.length>=4&&back.length<=9)
  assert.ok(back.at(-1).r>2*back[0].r,'Back foul should grow toward the camera')
  assert.match(await page.innerText('#result'),/straight back/)
  const before=await records()
  assert.equal(before.length,2)
  assert.equal(before[1].count.strikes,2)
  await press('v')
  assert.match(await page.getAttribute('#panel svg[role=img]','aria-label'),/Foul behind home/)
  await page.focus('[data-action=replay]')
  await press('Enter')
  await page.clock.fastForward(1000+duration*2-48)
  await page.clock.runFor(950)
  const replay=await read()
  const moving=frames=>frames.filter(p=>p.r>frames[0].r+.1)
  assert.ok(moving(replay).length>moving(back).length*3,'Slow replay should expose more frames of the nick')
  await page.clock.fastForward(2000)
  await page.clock.fastForward(2200)
  assert.deepEqual(await records(),before)
  assert.deepEqual(errors,[])
  console.log('Live chopper, backward foul, strike count, chart and replay passed.',{
    live:moving(back).length,replay:moving(replay).length,
  })
}finally{
  await browser.close()
}
