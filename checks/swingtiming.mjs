// Use one real keyboard input at quarter speed, then change playback.
// History and replay must still show the original input clock.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const url=process.env.PAGES_URL||'http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  if(!process.env.PAGES_URL){
    const html=await readFile(new URL('../dist/index.html',import.meta.url))
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  }
  await page.clock.install()
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({volume:0,bat:false,boxUp:8,speed:.25,windup:1}))
  })
  await page.goto(url,{timeout:45000})
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const select=async selector=>{await page.focus(selector);await press('Enter')}
  const records=()=>page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  const finish=async()=>{
    for(let i=0;i<24&&await page.locator('#game.live').count();i++)await jump(500)
    assert.ok(await page.isVisible('#review'))
  }
  const timing=()=>page.textContent('.swing-timing')
  await press('c')
  assert.match(await page.textContent('#panel'),/0.25×.*480 ms/)
  await press('Escape')
  await press('Enter')
  await jump(1200)
  await finish()
  const [{pitch}]=await records()
  const arrival=Math.round(pitch.contactPoint.time*4000)
  const target=arrival-480
  await press('v')
  assert.match(await timing(),/Take/)
  assert.equal(await page.locator('.swing-start').count(),0)
  assert.ok((await timing()).includes(target+' ms'))
  assert.ok((await timing()).includes(arrival+' ms'))
  await press('Escape')

  await press('Enter')
  await jump(1000+target+80)
  await press('Space')
  await finish()
  const [,hit]=await records()
  assert.equal(hit.swing.triggerMs,target+80)
  assert.equal(hit.result.timingMs,20)
  const banner=await page.textContent('#result')
  assert.match(banner,/80 ms late · 0.25×/)
  await press('o')
  await page.selectOption('[data-key=speed]','0.5')
  await press('Escape')
  await press('Enter')
  await jump(650)
  await press('Space')
  await jump(500)
  await finish()
  const saved=await records()
  assert.equal(saved[2].swing.triggerMs,-350)
  await press('v')
  assert.ok((await timing()).includes('-350 ms'))
  await press('Escape')

  await press('h')
  assert.match(await page.textContent('[data-review="1"]'),/80 ms late · 0.25×/)
  await select('[data-review="1"]')
  assert.match(await timing(),/0.25×.*80 ms late/)
  assert.ok((await timing()).includes((target+80)+' ms'))
  for(const [width,height] of [[1280,800],[320,640]]){
    await page.setViewportSize({width,height})
    const start=await page.locator('.swing-track .swing-start').boundingBox()
    const goal=await page.locator('.swing-track .swing-target').boundingBox()
    assert.ok(start.x>goal.x)
    assert.ok(await page.locator('.panel-body').evaluate(el=>el.scrollWidth<=el.clientWidth))
    if(process.env.TIMING_OUT)await page.locator('#panel').screenshot({
      path:process.env.TIMING_OUT+'/timing-'+width+'.png',animations:'disabled',
    })
  }
  await select('[data-action=replay]')
  await finish()
  assert.equal(await page.textContent('#result'),banner)
  assert.deepEqual(await records(),saved)
  assert.deepEqual(errors,[])
  console.log('Original swing timing, takes, pre-release input, history and replay passed.')
}finally{await browser.close()}
