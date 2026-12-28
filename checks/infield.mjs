// Play three shots to the left side in the offline build. Compare the
// live ball's last distance with the saved play, Pitch review and replay.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:1280},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(12000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0,bat:false}))
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(label,...args){
      const match=this.canvas.id==='field'&&/^(\d+) ft out/.exec(label)
      if(match)window.lastDistance=Number(match[1])
      return draw.call(this,label,...args)
    }
  })
  // Allow a cold browser to unpack the full standalone game before
  // starting the controlled pitch clock.
  await page.goto(url,{timeout:45000})
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const finish=async()=>{
    assert.equal(await page.locator('#game.in-play').count(),1)
    for(let i=0;i<40&&await page.locator('#game.live').count();i++)await jump(250)
    assert.equal(await page.locator('#game.live').count(),0)
    const distance=await page.evaluate(()=>{
      const value=window.lastDistance
      delete window.lastDistance
      return value
    })
    return {distance,banner:await page.textContent('#result'),score:await page.textContent('#counts'),
      count:await page.getAttribute('#count','aria-label')}
  }
  await press('p')
  const flight=parseInt(await page.textContent('#breaks div:last-child b'),10)
  await press('Escape')
  const plays=[
    {ms:-15,outcome:'Lineout',position:'SS',name:'Shortstop'},
    {ms:-60,outcome:'Groundout',position:'3B',name:'Third base'},
    {ms:-32,outcome:'Single',batMph:88},
  ]
  for(const [i,{ms,outcome,position,name,batMph=74}] of plays.entries()){
    if(batMph===88){
      await press('o')
      await page.focus('[data-key=batMph]')
      await press('End')
      await press('ArrowLeft')
      await press('ArrowLeft')
      await press('Escape')
    }
    await press('Enter')
    await jump(980)
    await page.clock.runFor(20+flight-120+ms)
    await press('Space')
    await page.clock.runFor(200)
    const live=await finish()
    const saved=await records()
    assert.equal(saved.length,i+1)
    const {pitch,swing,result:r,count}=saved[i]
    assert.equal(pitch.contactModel,6)
    assert.equal(pitch.mode,'Simple')
    assert.equal(pitch.mph,95)
    assert.deepEqual(pitch.target,{x:0,y:0})
    assert.equal(swing.batter,'R')
    assert.equal(swing.batMph,batMph)
    assert.ok(!swing.swept&&r.contact&&r.fair)
    assert.equal(r.timingMs,ms)
    assert.equal(r.outcome,outcome)
    assert.equal(await page.textContent('#result strong'),outcome)
    assert.equal(r.hit,outcome==='Single')
    assert.deepEqual(count,{balls:0,strikes:0,outs:Math.min(2,i+1),inning:1})
    assert.equal(await page.locator('#count span:nth-child(3) .on').count(),count.outs)
    assert.equal(await page.textContent('#hits'),position?'0':'1')
    await press('v')
    assert.equal(await page.textContent('.verdict'),outcome)
    if(process.env.INFIELD_OUT)await page.screenshot({
      path:process.env.INFIELD_OUT+'/infield-'+outcome+'.png',
      clip:await page.locator('#panel').boundingBox(),animations:'disabled',
    })
    const chart=await page.textContent('#panel svg[role=img]')
    if(position){
      const field=r.fielding
      assert.equal(field.position,position)
      assert.ok(live.banner.includes(name),live.banner)
      assert.ok(chart.includes(name),chart)
      assert.equal(live.distance,Math.round(field.distance))
      assert.ok(chart.includes(field.time.toFixed(2)+' s'),chart)
      assert.ok(chart.includes(Math.round(field.distance*10)/10+' ft out'),chart)
      if(position==='SS'){
        // The UI rounds the 412.109 ms flight to 412 ms. Triggering
        // against that clock puts the barrel 15.109 ms early.
        assert.equal(r.distance,131)
        assert.equal(field.time,r.catchTime)
        assert.ok(r.catchTime<r.flightTime&&field.distance<r.distance)
        assert.ok(chart.includes('Projected carry '+r.distance+' ft'),chart)
      }else{
        assert.ok(r.rollTime>.46&&field.distance>r.distance)
        assert.ok(Math.abs(field.time-r.flightTime-r.rollTime)<1e-8)
        assert.ok(field.firstTime>field.time&&field.firstTime<4.25)
        assert.ok((await page.textContent('#panel')).includes('Defense '+field.firstTime.toFixed(2)+' s'))
        assert.match(chart,/First bounce/)
      }
    }else{
      assert.equal(r.fielding.position,'LF')
      assert.equal(live.distance,Math.round(r.fielding.distance))
      assert.ok(r.fielding.distance>165 && r.rollTime>0)
      assert.equal(r.outfield.throws.at(-1).position,'2B')
      assert.ok(chart.includes(r.outfield.throws.at(-1).arrival.toFixed(2)+' s'),chart)
      assert.ok(chart.includes((r.flightTime+r.rollTime).toFixed(2)+' s'),chart)
      assert.match(chart,/First bounce/)
    }
    await page.focus('[data-action=replay]')
    await press('Enter')
    await jump(1000+2*flight+90)
    assert.deepEqual(await finish(),live)
    assert.deepEqual(await records(),saved)
    console.log(ms+' ms',outcome,name??'through the gap',live.distance+' ft out')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
