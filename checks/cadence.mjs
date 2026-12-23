// Measure real browser cadence on a cold start. Frame counts depend on
// the current renderer, display refresh rate and CPU load.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const html=await readFile(new URL('../dist/index.html',import.meta.url))
  const url='http://localhost/batterbox/'
  const rows=[]
  for(const windup of [1.6,1,1.6,1]){
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
    await page.addInitScript(windup=>localStorage.setItem('batterbox.options',JSON.stringify({windup})),windup)
    await page.goto(url)
    await page.keyboard.press('k')
    await page.click('[data-track="r-ff"]')
    for(let i=0;i<2;i++){
      await page.keyboard.press('Enter')
      await page.waitForFunction(n=>+document.querySelector('#pitches').textContent>n||
        document.querySelector('#actionText').textContent==='Retry Pitch',i)
      const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.session.v1')||'{}').records??[])
      assert.equal(records.length,i+1,'Repeated stalls prevented the pitch from being shown')
      const {pitch}=records[i]
      assert.equal(pitch.trackId,'r-ff')
      assert.equal(pitch.display.speed,1)
      assert.ok(pitch.display.frames>0)
      rows.push({windup,pitch:i+1,mph:pitch.mph,...pitch.display})
    }
    assert.deepEqual(errors,[])
    await page.close()
  }
  console.table(rows)
}finally{await browser.close()}
