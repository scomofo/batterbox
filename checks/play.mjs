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
  page.setDefaultTimeout(10000)
  await page.addInitScript(()=>{
    window.testPad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[window.testPad]
    window.tapKey=i=>{window.testPad.buttons[i].pressed=true;setTimeout(()=>window.testPad.buttons[i].pressed=false,150)}
  })
  await page.goto('http://127.0.0.1:'+server.address().port+'/batterbox/')
  await page.waitForSelector('.connected')
  await page.click('#field',{position:{x:100,y:180}})
  await page.evaluate(()=>window.tapKey(6))
  await page.waitForSelector('#hard[aria-pressed="true"]')
  await page.evaluate(()=>{
    const pad=window.testPad
    pad.axes=[.37,0,0,-.83]
    window.tapKey(0)
    const start=setInterval(()=>{
      if(!document.querySelector('.live'))return
      clearInterval(start)
      setTimeout(()=>window.tapKey(7),1275)
    },4)
  })
  await page.waitForSelector('#review')
  const {swing,pitch,result}=await page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records[0])
  console.log({swing, timing:result.timingMs, outcome:result.outcome, launch:result.launchAngle})
  assert.equal(pitch.mode,'Hard')
  assert.ok(swing.x>3&&swing.x<5)
  assert.ok(swing.attack>26)
  assert.ok(result.contact)
  assert.ok(result.launchAngle>33)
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
  assert.deepEqual(failures,[])
  console.log('Controller path, replay, blind pitch and standalone build passed.')
}finally{
  await browser?.close()
  server.close()
}
