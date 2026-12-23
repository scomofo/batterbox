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
  const finish=async()=>{
    for(let i=0;i<16&&await page.locator('#game.live').count();i++)await page.clock.fastForward(250)
    assert.equal(await page.locator('#game.live').count(),0)
    assert.equal(await page.textContent('#result strong'),'Foul ball')
  }
  async function foul(ms){
    await press('Enter')
    await page.clock.fastForward(1000+duration-120+ms)
    await press('Space')
    await page.clock.runFor(120-ms+570)
    await page.clock.fastForward(1200)
    if(ms===-65){
      // This chop bounces fair, then rolls foul before third base. The
      // count must stay unchanged while the ball is still approaching it.
      assert.equal(await page.locator('#game.in-play').count(),1)
      assert.equal(await page.textContent('#pitches'),'0')
      assert.equal(await page.locator('#count .on').count(),0)
    }
    await finish()
    const {result}= (await records()).at(-1)
    assert.equal(result.outcome,'Foul ball')
    assert.equal(result.timingMs,ms)
    return read()
  }
  const chop=await foul(-65)
  assert.ok(chop.length>15)
  assert.ok(chop[3].y>chop[0].y+110&&chop.at(-1).y<chop[3].y-65)
  assert.ok(chop.at(-1).x<140&&chop.at(-1).x>0,'The roll must stay in frame out to third')
  const [{result:roller,count}]=await records()
  assert.equal(count.strikes,1)
  const {x,z}=roller.fieldPoint
  const forward=z+17/12, left=-x/12
  assert.ok(left>forward&&Math.abs((forward+left)/Math.SQRT2-90)<.01,'Foul at third')
  await press('v')
  const chart=page.locator('#panel svg[role=img]')
  assert.match(await chart.textContent(),/First bounce 4 ft/)
  // At 5% of the plotted roll, the bounce is still inside the line.
  // At the end, the ball must have crossed the third-base chalk.
  const margins=await chart.locator('g path[stroke="#ffbd62"]').evaluate(path=>[.05,1].map(f=>{
    const point=path.getPointAtLength(f*path.getTotalLength())
    return point.x-point.y
  }))
  assert.ok(margins[0]>0&&margins[1]<0,'The plotted roll must cross the foul line')
  await press('Escape')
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
  await finish()
  assert.deepEqual(await records(),before)
  assert.deepEqual(errors,[])
  console.log('Live chopper, backward foul, strike count, chart and replay passed.',{
    live:moving(back).length,replay:moving(replay).length,
  })
}finally{
  await browser.close()
}
