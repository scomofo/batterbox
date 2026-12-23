// Run against the Vite server or a standalone build at PAGES_URL.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.clock.install()
  await page.addInitScript(()=>{
    if(!localStorage.getItem('batterbox.options')){
      localStorage.setItem('batterbox.options',JSON.stringify({windup:1,volume:0}))
    }
    window.pad={connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
    navigator.getGamepads=()=>[window.pad]
    // The stadium and HUD are outside the field canvas. Ignore the middle
    // strip with the pitcher, strike zone and reticle when locating the hitter.
    window.hitterX=()=>{
      const data=document.querySelector('#field').getContext('2d').getImageData(0,150,1280,470).data
      let sum=0,n=0
      for(let i=3;i<data.length;i+=4){
        const x=(i>>2)%1280
        if(data[i]>200&&Math.abs(x-640)>100){sum+=x;n++}
      }
      return n>15000?sum/n:null
    }
  })
  const key=k=>page.keyboard.press(k)
  const advance=ms=>page.clock.fastForward(ms)
  const pad=async i=>{
    await page.evaluate(i=>window.pad.buttons[i].pressed=true,i)
    await advance(32)
    await page.evaluate(i=>window.pad.buttons[i].pressed=false,i)
    await advance(32)
  }
  const shots=async name=>{
    if(process.env.BOX_OUT)await page.screenshot({path:process.env.BOX_OUT+'/'+name+'.png'})
  }
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.options')))
  const records=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('batterbox.session.v1')).records)
  const stance=({batter,boxIn,boxUp})=>[batter,boxIn,boxUp]
  const panel=page.locator('#panel[open][data-view="box"]')
  const check=async (...expected)=>{
    assert.ok(await panel.isVisible())
    assert.deepEqual(await panel.evaluate(el=>['batter','boxIn','boxUp'].map(k=>{
      const value=el.querySelector('[data-key="'+k+'"]').value
      return k==='batter'?value:Number(value)
    })),expected)
    assert.deepEqual(stance(await saved()),expected)
  }
  await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  await page.waitForFunction(()=>window.hitterX()!==null)
  await page.clock.pauseAt(new Date(Date.now()+60000))
  const initial=await page.evaluate(()=>window.hitterX())
  assert.ok(initial<540)
  await key('j')
  await check('R',0,0)
  const {x,y,unit}=await panel.locator('[data-feet]').evaluate(el=>{
    const m=el.getScreenCTM()
    return {x:m.e,y:m.f,unit:m.a}
  })
  await page.mouse.move(x,y)
  await page.mouse.down()
  await page.mouse.move(x+4*unit,y+6*unit)
  await page.mouse.up()
  await check('R',4,-6)
  await key('x')
  await check('R',0,0)
  for(let i=0;i<10;i++)await key('ArrowRight')
  await check('R',8,0)
  await key('Enter')
  await advance(32)
  assert.ok(!await panel.isVisible())
  assert.equal(await page.locator('#game.live').count(),0)
  assert.ok(await page.evaluate(()=>window.hitterX())>initial+35)

  // L3 opens the diagram. Screen-left is toward the plate for a lefty.
  await pad(10)
  await pad(2)
  await pad(3)
  await pad(14)
  await pad(12)
  await check('L',1,1)
  await pad(15)
  await pad(13)
  await check('L',0,0)
  for(let i=0;i<10;i++)await key('ArrowUp')
  await key('ArrowLeft')
  await check('L',1,8)
  await shots('position')
  await pad(0)
  assert.ok(!await panel.isVisible())
  assert.ok(await page.evaluate(()=>window.hitterX())>740)
  await shots('lefty')

  // Take a strike. The same pitch will reach the shifted swing plane
  // before it reaches home plate. Keep that distinction in saved plays.
  await key('Enter')
  await key('j')
  await pad(10)
  assert.ok(!await panel.isVisible())
  // Show the pitch in flight. Skipping from the windup straight to the
  // catch now voids the delivery and is covered by checks/skipped.mjs.
  await advance(1060)
  await advance(440)
  const [take]=await records()
  assert.ok(take.pitch.display.frames>0)
  assert.equal(take.result.outcome,'Called strike')
  assert.deepEqual(stance(take.pitch),['L',1,8])
  const {time,z}=take.pitch.contactPoint
  assert.ok(time<take.pitch.duration&&Math.abs(z-8/12)<1e-5)
  await key('Enter')
  await advance(1000+Math.round(time*1000)-120)
  await key('Space')
  await advance(135)
  assert.ok(await page.locator('#game.in-play').isVisible())
  await shots('impact')
  await advance(6000)
  await advance(600)
  const hit=(await records())[1]
  assert.ok(hit.result.contact&&Math.abs(hit.result.timingMs)<=1)
  assert.deepEqual(stance(hit.pitch),['L',1,8])

  // Switch sides and reload. The replay must still draw the original
  // left-handed batter and leave the player's current stance untouched.
  await key('o')
  await page.focus('[data-action="box"]')
  await key('Enter')
  await key('x')
  await pad(3)
  for(let i=0;i<14;i++)await key('ArrowDown')
  for(let i=0;i<10;i++)await key('ArrowLeft')
  await check('R',-8,-12)
  await key('Enter')
  await page.reload()
  await page.evaluate(()=>document.fonts.ready)
  await advance(80)
  await key('j')
  await check('R',-8,-12)
  await key('Enter')
  await advance(32)
  const right=await page.evaluate(()=>window.hitterX())
  assert.ok(right!==null&&right<540)
  await shots('righty')
  await key('v')
  await page.focus('[data-action="replay"]')
  await key('Enter')
  await advance(100)
  assert.ok(await page.evaluate(()=>window.hitterX())>740)
  await advance(1000)
  await advance(800)
  assert.ok(await page.locator('#game.in-play').isVisible())
  assert.deepEqual(stance(await saved()),['R',-8,-12])
  assert.equal((await records()).length,2)
  assert.deepEqual(errors,[])
  console.log('Batter position, mirrored controls, reach limits, timed contact and saved replay passed.')
}finally{
  await browser.close()
}
