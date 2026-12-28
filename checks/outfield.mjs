// Drive real swings on the bundled game. Capture the text actually drawn
// to the playfield, then compare the calls, timestamps and saved replay.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const out=process.env.OUTFIELD_OUT
  const url='http://localhost/batterbox/'
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1,lights:'Floodlights',volume:0}))
    window.calls=[]
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(text,...args){
      if(this.canvas.id==='field')window.calls.push(text)
      return draw.call(this,text,...args)
    }
  })
  await page.goto(url)
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const shot=async name=>page.screenshot({path:out+'/'+name+'.png',animations:'disabled'})
  await press('p')
  const flight=parseInt(await page.textContent('#breaks div:last-child b'),10)
  await press('Escape')
  async function finish(capture){
    assert.equal(await page.locator('#game.in-play').count(),1)
    await page.evaluate(()=>{window.calls=[]})
    const wanted=new Set(['OFF THE WALL','RELAY','AT THIRD'])
    for(let i=0;i<70 && await page.locator('#game.live').count();i++){
      await jump(capture&&i===10?100:250)
      if(out&&capture&&wanted.size){
        const calls=await page.evaluate(()=>window.calls.slice(-12))
        for(const label of wanted)if(calls.includes(label)){
          await shot(label.toLowerCase().replaceAll(' ','-'))
          wanted.delete(label)
        }
      }
    }
    assert.equal(await page.locator('#game.live').count(),0)
    return {calls:await page.evaluate(()=>window.calls),banner:await page.textContent('#result')}
  }
  for(const [index,[ms,outcome,fielder,base]] of [[30,'Flyout','RF',null],[8,'Double','CF',3],[-10,'Double','CF',2]].entries()){
    await press('Enter')
    await jump(1000+flight-120+ms)
    await press('Space')
    await jump(140)
    const live=await finish(ms===8)
    const saved=await records()
    assert.equal(saved.length,index+1)
    const {result:r}=saved[index]
    assert.equal(r.outcome,outcome)
    assert.equal(r.fielding.position,fielder)
    assert.equal(r.outfield.base,base)
    const label=base===3?'AT THIRD':base===2?'AT SECOND':'CAUGHT'
    const times=[r.fielding.time,...r.outfield.throws.map(leg=>leg.arrival)].map(t=>t.toFixed(2)+' s')
    if(ms===8){
      assert.ok(live.calls.includes('OFF THE WALL'))
      await page.reload()
      await page.waitForSelector('#simple[aria-pressed=true]')
    }
    await press('v')
    const chart=await page.textContent('#panel svg[role=img]')
    if(base)assert.match(chart,/Cutoff/)
    if(r.outfield.reboundTime!=null)assert.ok(chart.includes(r.outfield.reboundTime.toFixed(2)+' s'))
    for(const time of times)assert.ok(chart.includes(time),chart)
    if(out&&ms===8)await shot('outfield-review')
    await page.focus('[data-action=replay]')
    await press('Enter')
    await jump(1000+flight*2+100)
    const replay=await finish(false)
    for(const {calls} of [live,replay]){
      assert.ok(calls.includes(label))
      assert.ok(calls.some(s=>s.startsWith(Math.round(r.fielding.distance)+' ft out')))
      for(const time of times)assert.ok(calls.includes(time),time)
      if(base)assert.ok(calls.includes('RELAY'))
      if(base)assert.ok(calls.includes(base===3?'Held at second':'Safe at second'))
    }
    assert.equal(replay.banner,live.banner)
    assert.deepEqual(await records(),saved)
    console.log(outcome,fielder,label,times.join(' → '))
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
