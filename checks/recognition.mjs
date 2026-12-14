// Run against the built game, including its Pages project URL.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pitchNames } from '../src/practice.js'
import { LESSONS } from '../src/tips.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined
})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0,batter:'L'}))
    const buttons=Array.from({length:17},()=>({pressed:false,value:0}))
    navigator.getGamepads=()=>[{connected:true,axes:[0,0,0,0],buttons}]
    window.tap=async i=>{
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()))
      buttons[i].pressed=true
      await frame()
      buttons[i].pressed=false
      await frame()
    }
  })
  const response=await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  assert.equal(response.status(),200)
  await page.waitForSelector('.connected')
  const press=key=>page.keyboard.press(key)
  const tap=code=>page.evaluate(i=>window.tap(i),code)
  const current=()=>page.getAttribute('.lesson-list [aria-pressed=true]','data-lesson')
  const text=selector=>page.textContent(selector,{timeout:3500})
  await tap(13)
  assert.equal(await current(),'four-seam')
  await tap(13)
  assert.equal(await current(),'two-seam')
  await tap(15)
  assert.ok(await page.locator('#lesson [data-lesson]:focus').count())
  await tap(0)
  assert.equal(await current(),LESSONS['two-seam'].compare)
  await tap(1)
  await press('g')
  assert.equal(await current(),'four-seam')
  await press('ArrowUp')
  assert.equal(await current(),'eephus')
  await press('ArrowRight')
  await press('Enter')
  assert.equal(await current(),LESSONS.eephus.compare)
  const ids=Object.keys(pitchNames)
  assert.equal(await page.locator('.lesson-list button').count(),ids.length)
  for(const id of ids){
    await page.locator('.lesson-list [data-lesson="'+id+'"]').click()
    assert.equal(await text('#lesson-name'),pitchNames[id])
    assert.equal(await page.getAttribute('#lesson [data-lesson]','data-lesson'),LESSONS[id].compare)
    assert.match(await page.getAttribute('.break-chart','aria-label'),/relative to gravity/)
    assert.ok((await text('.lesson-drill')).includes(LESSONS[id].drill))
    assert.ok(await page.locator('#lesson').evaluate(el=>el.scrollWidth<=el.clientWidth))
  }
  await page.click('.lesson-list [data-lesson="slider"]')
  await page.click('#lesson [data-pitch]')
  assert.equal(await text('#pitchName'),'Slider')
  await press('b')
  await press('g')
  assert.equal(await current(),'slider')
  assert.match(await text('.lesson-drill'),/Turns off Blind Mix/)
  await press('Escape')
  await press('Enter')
  assert.equal(await text('#pitchName'),'Hidden pitch')
  await press('g')
  assert.equal(await page.isVisible('#panel'),false)
  await page.waitForSelector('#review')
  const pitch=await page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.session.v1')).records[0].pitch)
  assert.ok((await text('#read small')).includes(Math.round(pitch.duration*1000)+' ms'))
  await page.click('#read')
  assert.equal(await current(),pitch.id)
  assert.match(await text('.lesson-heading'),/Recorded pitch/)
  assert.match(await text('.lesson-heading'),/Left-handed/)
  if(process.env.GUIDE_SCREENSHOT)await page.locator('#panel').screenshot({path:process.env.GUIDE_SCREENSHOT})
  await press('Escape')
  await press('v')
  await page.click('[data-action=guide]')
  assert.equal(await current(),pitch.id)
  await tap(1)
  assert.equal(await page.getAttribute('#panel','data-view'),'record')
  await press('Escape')
  await press('g')
  assert.equal(await current(),pitch.id)
  await page.click('#lesson [data-pitch]')
  assert.equal(await text('#pitchName'),pitchNames[pitch.id])
  assert.deepEqual(errors,[])
  console.log('17 lessons, gamepad and keyboard navigation, hidden pitches, recorded comparison and repeat passed.')
}finally{
  await browser.close()
}
