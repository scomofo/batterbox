// The panorama and the animated overlay must remain aligned when the phone
// rotates. Check the actual painted pixels in the offline build.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const html=await readFile(new URL('../dist/index.html',import.meta.url))
const url='http://localhost/batterbox/'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
  await page.clock.install()
  await page.goto(url,{timeout:60000})
  await page.waitForSelector('.park-air')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const press=key=>page.keyboard.press(key)
  const jump=ms=>page.clock.fastForward(ms)
  const input=name=>page.getByLabel(name,{exact:true})
  const air=page.locator('.park-air')
  const weather=input('Weather')
  const lights=input('Stadium lights')
  const park=input('Ballpark')
  async function close(){
    await press('Escape')
    await jump(200)
  }
  async function pixels(x,y,w,h){
    return air.evaluate((el,box)=>{
      const rgba=el.getContext('2d').getImageData(...box).data
      return rgba.reduce((acc,v)=>Math.imul(acc,31)+v|0,0)
    },[x,y,w,h])
  }
  async function alignment(){
    const a=await air.boundingBox()
    const b=await page.locator('.stadium canvas:first-child').boundingBox()
    assert.ok(Math.abs(a.x-b.x)<1&&Math.abs(a.y-b.y)<1&&Math.abs(a.width-b.width)<1)
    assert.ok(Math.abs(a.height-b.height*(await air.evaluate(el=>el.height))/941)<1)
  }
  const moving=async()=>{
    const prev=await pixels(0,0,400,300)
    await jump(370)
    return prev!==await pixels(0,0,400,300)
  }
  await press('o')
  assert.equal(await park.inputValue(),'Classic')
  await park.selectOption('Harbor')
  await lights.selectOption('Floodlights')
  await weather.selectOption('Rain')
  await input('Graphics').selectOption('Detail')
  await close()
  await alignment()
  assert.ok(await moving())
  await page.emulateMedia({reducedMotion:'reduce'})
  await jump(250)
  assert.equal(await moving(),false)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await press('o')
  await input('Graphics').selectOption('Performance')
  await close()
  assert.equal(await moving(),false)
  await press('o')
  await input('Graphics').selectOption('Detail')
  await weather.selectOption('Mist')
  await close()
  const seats=await pixels(200,425,200,17)
  await jump(530)
  assert.notEqual(seats,await pixels(200,425,200,17))
  await page.setViewportSize({width:390,height:844})
  await jump(100)
  await alignment()
  await press('o')
  await park.selectOption('Toronto')
  assert.equal(await weather.inputValue(),'Clear')
  assert.ok(await weather.isDisabled()&&await lights.isDisabled())
  await close()
  assert.ok(await page.isVisible('.stadium canvas.dome'))
  const mask=await page.locator('.stadium canvas.dome').evaluate(roof=>{
    const c=roof.getContext('2d')
    const alpha=(x,y)=>c.getImageData(x,y,1,1).data[3]
    return [alpha(836,145),alpha(836,428),alpha(32,440)]
  })
  assert.deepEqual(mask,[255,0,0],'The roof should leave the batter’s eye and field clear')
  await alignment()
  await press('o')
  await park.selectOption('Harbor')
  assert.equal(await weather.inputValue(),'Mist')
  assert.equal(await lights.inputValue(),'Floodlights')
  await close()
  assert.equal(await page.isVisible('.stadium canvas.dome'),false)
  assert.deepEqual(errors,[])
  console.log('Harbor, dome, weather, crowd animation, reduced motion and portrait alignment passed.')
}finally{await browser.close()}
