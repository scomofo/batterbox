// Read the visible playing surface so this covers the standalone build,
// including the bat, glove layer, depth test and left-handed canvas flip.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { makePitch } from '../src/physics.js'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
const errors=[]
async function swing(batter,gloves){
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',err=>errors.push(err.message))
  await page.clock.install()
  await page.addInitScript(options=>localStorage.setItem('batterbox.options',JSON.stringify(options)),
    {windup:1,volume:0,camera:'Eyes',batter,gloves})
  const response=await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  assert.equal(response.status(),200)
  await page.waitForSelector('#simple[aria-pressed=true]')
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const sample=()=>page.evaluate(batter=>{
    const ctx=document.querySelector('#field').getContext('2d')
    const data=ctx.getImageData(batter==='R'?0:640,540,640,180).data
    let white=0,navy=0,wood=0
    const cuffs=[]
    for(let i=0;i<data.length;i+=4){
      const r=data[i],g=data[i+1],b=data[i+2]
      if(data[i+3]<230)continue
      if(r>155&&g>150&&b>140&&Math.abs(r-b)<42)white++
      if(r>120&&r>g*1.12&&g>b*1.17)wood++
      if(b>r*1.8&&b>g*1.35&&b>39){
        navy++
        if(i>=data.length-4*640)cuffs.push(i/4%640)
      }
    }
    return {white,navy,wood,edges:cuffs.length?[cuffs[0],cuffs.at(-1)]:[]}
  },batter)
  await page.keyboard.press('Enter')
  await page.clock.fastForward(1000+Math.round(makePitch().duration*1000)-120)
  await page.keyboard.press('Space')
  await page.clock.fastForward(121)
  assert.equal(await page.locator('#game.in-play').count(),1)
  const impact=await sample()
  await page.clock.runFor(48)
  const extension=await sample()
  await page.close()
  return {impact,extension}
}
try{
  const right=await swing('R',true)
  const left=await swing('L',true)
  const bare=await swing('R',false)
  assert.deepEqual(errors,[])
  for(const phase of ['impact','extension']){
    const r=right[phase],l=left[phase],bat=bare[phase]
    for(const view of [r,l]){
      assert.ok(view.white>2500&&view.navy>1800&&view.wood>300)
      assert.ok(view.edges[1]-view.edges[0]>130)
    }
    // Allow small lighting and browser frame differences between swings.
    assert.ok(Math.abs(r.edges[0]+l.edges[1]-639)<32)
    assert.ok(Math.abs(r.edges[1]+l.edges[0]-639)<32)
    assert.ok(bat.wood>300&&bat.white<50&&bat.navy<50)
  }
  console.log('Both first-person grips and the bat-only setting passed at impact and extension.')
}finally{
  await browser.close()
}
