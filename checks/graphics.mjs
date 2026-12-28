// Exercise the bundled game offline, including settings saved across reloads.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  const graphics=page.getByLabel('Graphics',{exact:true})
  const lights=page.getByLabel('Stadium lights',{exact:true})
  const press=key=>page.keyboard.press(key)
  async function settings(mode,light){
    await press('o')
    assert.equal(await graphics.inputValue(),mode)
    assert.equal(await lights.inputValue(),light)
  }
  async function stadium(name){
    const layer=page.locator('#game .stadium canvas')
    await layer.waitFor({state:name==='Floodlights'?'visible':'hidden'})
    assert.equal(await layer.evaluate(c=>c.hidden),name==='Sunset')
    if(process.env.GRAPHICS_OUT)await page.screenshot({
      path:process.env.GRAPHICS_OUT+'/'+name+'.png',animations:'disabled',
    })
  }

  await page.goto(url)
  await settings('Auto','Sunset')
  await graphics.selectOption('Detail')
  await press('Escape')
  await settings('Detail','Sunset')
  await graphics.selectOption('Performance')
  await lights.selectOption('Floodlights')
  await press('Escape')
  await page.reload()
  await settings('Performance','Floodlights')
  await press('Escape')
  await stadium('Floodlights')
  await settings('Performance','Floodlights')
  await lights.selectOption('Sunset')
  await press('Escape')
  await stadium('Sunset')

  await press('Enter')
  await page.waitForSelector('#review')
  await settings('Performance','Sunset')
  await graphics.selectOption('Auto')
  await press('Escape')
  await page.reload()
  await settings('Auto','Sunset')
  const records=await page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records)
  assert.equal(records.length,1)
  assert.equal(records[0].pitch.display.graphics,'Performance')
  assert.equal(records[0].pitch.display.speed,1)
  assert.deepEqual(errors,[])
  console.log('Graphics, stadium lights, restored preferences and per-pitch graphics passed.')
}finally{await browser.close()}
