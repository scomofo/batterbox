// Run against a local dev server or the single-file build served at PAGES_URL.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { ROSTER } from '../src/roster.js'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(15000)
  await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  await page.waitForSelector('#simple[aria-pressed=true]')
  const name=page.locator('#profileName')
  const starter=await name.textContent()
  const open=async()=>{
    await page.keyboard.press('r')
    await page.click('[data-action=study]')
    await page.locator('.study canvas').waitFor()
  }
  await open()
  const select=page.locator('.study select')
  const clock=page.locator('.study output')
  const range=page.locator('.study input')
  const play=page.locator('[data-study=play]')
  const grip=page.locator('[data-study=grip]')
  const face=page.locator('.study [data-profile]')
  const options=ROSTER.filter(p=>p.motion)
  assert.equal(await select.locator('option').count(),options.length)
  const silhouettes=new Set()
  for(const p of options){
    await select.selectOption(p.id)
    assert.equal(await face.getAttribute('data-profile'),p.id)
    assert.equal(await clock.textContent(),'0 ms')
    assert.equal(await page.textContent('.study .note'),p.cue)
    assert.equal(await grip.isVisible(),['phil-niekro','mariano-rivera'].includes(p.id))
    const pixels=await page.locator('.study canvas').evaluate(c=>{
      const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      let count=0
      for(let i=3;i<rgba.length;i+=4)if(rgba[i]>180)count++
      return count
    })
    assert.ok(pixels>8000,p.name+' is missing from study')
    silhouettes.add(pixels)
    if(process.env.STUDY_OUT)await page.locator('#panel').screenshot({path:process.env.STUDY_OUT+'/'+p.motion+'.jpg'})
  }
  assert.equal(silhouettes.size,options.length)
  await play.click()
  await page.waitForFunction(()=>document.querySelector('.study input').value<-300)
  await play.click()
  const at=await clock.textContent()
  await page.waitForTimeout(120)
  assert.equal(await clock.textContent(),at)
  await range.fill('-400')
  await range.press('ArrowRight')
  await select.selectOption('phil-niekro')
  await grip.click()
  assert.equal(await clock.textContent(),'65°')
  assert.equal(await play.isVisible(),false)
  if(process.env.STUDY_OUT)await page.locator('#panel').screenshot({path:process.env.STUDY_OUT+'/grip.jpg',quality:96})
  const pixels=()=>page.locator('.study canvas').evaluate(c=>c.toDataURL())
  const side=await pixels()
  await page.click('[data-angle="180"]')
  assert.equal(await clock.textContent(),'180°')
  assert.notEqual(await pixels(),side)
  await range.press('ArrowLeft')
  assert.equal(await clock.textContent(),'175°')
  await grip.click()
  assert.equal(await clock.textContent(),'-395 ms')
  await grip.click()
  await select.selectOption('mariano-rivera')
  assert.equal(await clock.textContent(),'-395 ms')
  assert.equal(await grip.textContent(),'View cutter grip')
  await grip.click()
  assert.equal(await page.textContent('.study-info'),'Cutter grip')
  if(process.env.STUDY_OUT)await page.locator('#panel').screenshot({path:process.env.STUDY_OUT+'/cutter.jpg',quality:96})
  await page.click('[data-angle="65"]')
  assert.notEqual(await pixels(),side)
  await select.selectOption('randy-johnson')
  assert.equal(await grip.isVisible(),false)
  assert.equal(await play.isVisible(),true)
  assert.equal(await clock.textContent(),'-395 ms')
  await page.click('[data-study=release]')
  assert.equal(await clock.textContent(),'0 ms')
  await page.click('[data-study=speed]')
  assert.equal(await page.textContent('[data-study=speed]'),'0.5×')
  await play.click()
  await page.keyboard.press('Escape')
  await page.locator('#panel').waitFor({state:'hidden'})
  assert.equal(await name.textContent(),starter)
  await open()
  await select.selectOption('sandy-koufax')
  await face.click()
  assert.equal(await name.textContent(),'Sandy Koufax')
  assert.equal(await page.getAttribute('#mix','aria-pressed'),'true')
  await open()
  assert.equal(await select.inputValue(),'sandy-koufax')
  await page.click('.tabs [data-action=aa]')
  await page.click('.tabs [data-action=roster]')
  await page.waitForSelector('[data-profile=sandy-koufax].chosen')
  await page.keyboard.press('Escape')
  // Navigate from the coach to the third tab using standard gamepad input.
  await page.evaluate(()=>{
    const pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[pad]
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    window.pressPad=async code=>{
      pad.buttons[code].pressed=true
      await frame()
      pad.buttons[code].pressed=false
      await frame()
    }
  })
  const tap=code=>page.evaluate(code=>window.pressPad(code),code)
  for(const code of [12,13,15,15,0,13])await tap(code)
  assert.equal(await select.evaluate(el=>el===document.activeElement),true)
  await tap(14)
  assert.notEqual(await select.inputValue(),'sandy-koufax')
  await tap(13)
  await tap(14)
  assert.equal(await clock.textContent(),'-5 ms')
  await tap(1)
  await page.locator('#panel').waitFor({state:'hidden'})
  assert.equal(await name.textContent(),'Sandy Koufax')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#review')
  const saved=await page.evaluate(()=>JSON.parse(localStorage['batterbox.session.v1']).records.at(-1))
  assert.equal(saved.pitch.motion,'koufax')
  assert.deepEqual(errors,[])
  console.log(options.length+' delivery studies passed, including playback, scrubbing and selection')
}finally{
  await browser.close()
}
