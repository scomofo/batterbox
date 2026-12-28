// Play the final plate appearances in the offline release. Swing triggers
// are milliseconds after release with the default 120 ms barrel lead.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { momentById } from '../src/momentCatalog.js'

const games=[
  ['la2024',[303],'Los Angeles won 6–3'],
  ['tampa2020',[null,161,148,290],'Tampa Bay won 9–7'],
  ['texas2023',[null,null,138,null,282],'Texas won 6–5'],
  ['la2018',[null,null,null,284],'Los Angeles won 3–2'],
  ['stl2011',[null,null,null,300],'St. Louis won 10–9'],
  ['az2001',[315],'Arizona won 6–2'],
  ['toronto1993',[null,null,null,193,322],'Toronto won 8–6'],
]
const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const desktop={width:1366,height:768}
  const p=await browser.newPage({offline:true,viewport:desktop})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  p.setDefaultTimeout(10000)
  await p.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await p.clock.install()
  await p.addInitScript(()=>{
    if(!localStorage['batterbox.options'])localStorage['batterbox.options']=JSON.stringify({windup:1,volume:0})
  })
  await p.goto(url+'#moments/la2024',{timeout:60000})
  await p.waitForSelector('.moment-ticket')
  await p.clock.pauseAt(new Date(Date.now()+60000))
  const press=k=>p.keyboard.press(k)
  const tick=async ms=>{await p.clock.fastForward(ms);assert.deepEqual(errors,[])}
  const choose=async sel=>{await p.focus('#panel[open] '+sel);await press('Enter');await tick(48)}
  const saved=id=>p.evaluate(id=>localStorage['batterbox.'+id+'.v1'],id)
  const shot=async name=>{
    if(process.env.HISTORY_OUT)await p.screenshot({path:process.env.HISTORY_OUT+'/'+name+'.png',animations:'disabled'})
  }
  const finish=async()=>{
    for(let i=0;i<56&&await p.isVisible('#game.live:not(.walkoff)');i++)await tick(500)
    assert.ok(!await p.isVisible('#game.live:not(.walkoff)'))
  }
  const logs=new Map()
  for(const [id,triggers,score] of games){
    if(logs.size){
      await choose('.panel-bottom [data-action=moments]')
      await choose('[data-moment='+id+']')
    }
    const m=momentById(id)
    assert.equal(await p.getAttribute('[data-moment='+id+']','aria-pressed'),'true')
    assert.ok((await p.textContent('.moment-intro')).includes(m.venue))
    await shot(id+'-intro')
    if(id==='toronto1993'){
      await p.setViewportSize({width:390,height:844})
      await tick(90)
      assert.ok(await p.locator('.panel-body').evaluate(el=>el.scrollWidth<=el.clientWidth))
      await shot(id+'-phone')
      await p.setViewportSize(desktop)
      await tick(90)
    }
    await choose('[data-action=playMoment]')
    const board=await p.textContent('#situationBoard .sb-spoken')
    assert.ok(board.includes(m.awayName+' '+m.away+', '+m.homeName+' '+m.home))
    assert.equal(await p.getAttribute('#game','data-hitter'),m.batter)
    await shot(id+'-field')
    for(const ms of triggers){
      assert.ok((await p.textContent('#momentStatus')).includes(m.tracked?'Recorded':'Simulated'))
      await press('Enter')
      await tick(1000+(ms??120))
      if(ms!=null)await press('Space')
      await tick(320)
      await finish()
    }
    assert.ok(await p.isVisible('#game.walkoff'))
    await tick(970)
    await shot(id+'-walkoff')
    const log=await saved(id)
    assert.equal(JSON.parse(log).length,triggers.length)
    logs.set(id,log)
    await press('Enter')
    await tick(48)
    assert.ok((await p.textContent('.moment-compare')).includes(score))
    assert.ok((await p.textContent('.moment-compare')).includes(m.historyTitle))
    await shot(id+'-recap')
  }

  await p.reload({timeout:60000})
  await p.waitForSelector('[data-action=resumeMoment]')
  assert.match(await p.textContent('.moment-progress'),/7 \/ 8 won/)
  for(const [id,triggers,score] of games){
    if(id!=='la2024')await choose('.panel-bottom [data-action=moments]')
    await choose('[data-moment='+id+']')
    await choose('[data-action=resumeMoment]')
    assert.ok((await p.textContent('.moment-compare')).includes(score))
    await choose('[data-index="'+(triggers.length-1)+'"]')
    await finish()
    assert.equal(await p.locator('.sb-replay').count(),triggers.length)
    assert.equal(await saved(id),logs.get(id))
  }
  assert.equal(await saved('game7'),undefined)
  assert.equal(await saved('session'),undefined)
  assert.deepEqual(errors,[])
  console.log('Seven World Series wins, phone layout, independent saves and replays passed.')
}finally{await browser.close()}
