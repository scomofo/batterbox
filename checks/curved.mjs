// Both swings start in fair territory. Check the keyboard, 3D collision,
// live and replay overlays, scorecard and the actual paths in Pitch review.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1440,height:1280},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(12000)
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0,bat:false}))
    window.directions=[]
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(label,...args){
      if(this.canvas.id==='field'&&label.includes(' → '))window.directions.push([label,this.fillStyle])
      return draw.call(this,label,...args)
    }
  })
  await page.goto(url)
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const finish=async()=>{
    for(let i=0;i<24&&await page.locator('#game.live').count();i++)await jump(500)
    assert.equal(await page.locator('#game.live').count(),0)
    assert.equal(await page.textContent('#result strong'),'Foul ball')
    const labels=await page.evaluate(()=>window.directions.splice(0))
    assert.ok(labels.length>0)
    for(const [label,color] of labels){
      assert.equal(label,labels[0][0])
      assert.equal(color,'#ffc16d')
    }
    return labels[0][0]
  }

  await press('q')
  await page.focus('[data-toggle=contactPhysics]')
  await press('Enter')
  await page.locator('#contact-hint').filter({hasText:/moving bat/}).waitFor()
  await press('Escape')
  await press('p')
  const flight=parseInt(await page.textContent('#breaks div:last-child b'),10)
  await press('Escape')
  for(const [index,late] of [19,-18].entries()){
    const side=Math.sign(late)
    await press('Enter')
    await jump(980)
    await page.clock.runFor(20+flight-120+late)
    await press('Space')
    await page.clock.runFor(170)
    assert.equal(await page.locator('#game.in-play').count(),1)
    const direction=await finish()
    const saved=await records()
    assert.equal(saved.length,index+1)
    const {pitch,swing,result:r,count}=saved[index]
    assert.equal(pitch.mph,95)
    assert.deepEqual(pitch.target,{x:0,y:0})
    assert.equal(swing.batter,'R')
    assert.equal(swing.batMph,74)
    assert.ok(swing.swept&&swing.impact&&r.contact)
    assert.equal(r.timingMs,late)
    const angle=a=>Number(Math.abs(a).toFixed(1))+'°'+(side>0?'R':'L')
    assert.equal(direction,angle(r.sprayAngle)+' → '+angle(r.fieldAngle))
    assert.ok(side*r.sprayAngle>0&&side*r.sprayAngle<45)
    assert.ok(side*r.bendFt>0&&side*r.fieldAngle>45)
    assert.ok(!r.fair&&!r.hit&&r.strike)
    assert.equal(count.strikes,index+1)
    assert.equal(await page.textContent('#hits'),'0')
    assert.equal(await page.locator('#count span:nth-child(2) .on').count(),count.strikes)

    await press('v')
    assert.equal(await page.textContent('.verdict'),'Foul ball')
    const chart=page.locator('#panel svg[role=img]')
    const heading=side>0?'first-base side':'third-base side'
    assert.ok((await chart.getAttribute('aria-label')).includes(heading))
    assert.ok((await chart.textContent()).includes(direction))
    // In the overhead SVG the two chalk lines are x = ±(-y).
    // A straight ray from the initial spray angle never crosses one.
    const path=chart.locator('g path[stroke="#ffbd62"]')
    const margin=await path.evaluate(p=>[.1,1].map(f=>{
      const {x,y}=p.getPointAtLength(p.getTotalLength()*f)
      return Math.abs(x)+y
    }))
    assert.ok(margin[0]<0&&margin[1]>0,'The plotted path must cross the chalk')
    if(process.env.CURVE_OUT)await page.screenshot({
      path:process.env.CURVE_OUT+'/'+(side>0?'slice':'hook')+'.png',
      clip:await page.locator('#panel').boundingBox(),animations:'disabled',
    })
    await page.focus('[data-action=replay]')
    await press('Enter')
    await jump(1000+2*flight+90)
    assert.equal(await page.locator('#game.in-play').count(),1)
    assert.equal(await finish(),direction)
    assert.deepEqual(await records(),saved)
    console.log(direction,r.exitMph+' mph',r.outcome,'·',count.strikes,count.strikes===1?'strike':'strikes')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
