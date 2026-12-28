// Count actual playfield redraws on the release bundle. The browser
// clock gives the same sequence to a software renderer and a real GPU.
import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { fieldPixels } from '../src/renderQuality.js'

const html=await readFile(process.env.BUILD_PATH||new URL('../dist/index.html',import.meta.url))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
const url='http://localhost/batterbox/'
try{
  for(const [width,height,dpr] of [[390,844,3],[1440,900,2]]){
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,offline:true})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:html}))
    await page.addInitScript(()=>{
      localStorage.setItem('batterbox.options',JSON.stringify({volume:0,windup:1,graphics:'Performance'}))
      const clear=CanvasRenderingContext2D.prototype.clearRect
      window.draws=0
      CanvasRenderingContext2D.prototype.clearRect=function(...a){
        if(this.canvas.id==='field')window.draws++
        return clear.apply(this,a)
      }
    })
    await page.clock.install()
    await page.clock.pauseAt(new Date(Date.now()+60000))
    await page.goto(url,{timeout:60000})
    const jump=ms=>page.clock.fastForward(ms)
    const frames=async n=>{
      const start=await page.evaluate(()=>window.draws)
      for(let i=0;i<n;i++)await jump(17)
      return await page.evaluate(()=>window.draws)-start
    }
    const field=page.locator('#field')
    const size=()=>field.evaluate(c=>[c.width,c.height])
    await jump(200)
    const actual=await size()
    const budget=fieldPixels(width,height,dpr,'Performance')
    assert.deepEqual(actual,[budget.width,budget.height])
    const idle=await frames(16)
    assert.ok(idle>=7&&idle<=9,'Resting redraws should be near 30 Hz')
    await page.keyboard.press('Enter')
    await jump(980)
    const live=await frames(16)
    assert.equal(live,16,'All frames during delivery must be rendered')
    assert.deepEqual(await size(),actual)
    await page.setViewportSize({width:height,height:width})
    await jump(32)
    assert.deepEqual(await size(),[budget.height,budget.width])
    assert.deepEqual(errors,[])
    console.log(width+'×'+height+' at DPR '+dpr, {buffer:actual,idle,live})
    await page.close()
  }
}finally{await browser.close()}
