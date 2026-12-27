// Exercise the released WebGL shaders and the Canvas2D fallback on the same
// visible playfield. The ballpark and HUD live outside this transparent canvas.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const url=process.env.PAGES_URL||'http://localhost:3000/'
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{
    if(msg.text().includes('Using the canvas hitter'))errors.push(msg.text())
  })
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type==='webgl2'&&sessionStorage.disableGL)return null
      const ctx=original.call(this,type,...args)
      if(type==='webgl2')window.hitterContext=ctx
      return ctx
    }
    window.inBox=left=>{
      const c=document.querySelector('#field')?.getContext('2d')
      if(!c||c.canvas.width!==1280)return false
      const data=c.getImageData(left?100:740,145,440,540).data
      let solid=0
      for(let i=3;i<data.length;i+=4)if(data[i]>250)solid++
      return solid>26000
    }
  })
  async function checkBoxClear(left){
    const controls=await page.locator('#roster,.setup-card,.stats-card').evaluateAll(nodes=>
      nodes.map(node=>node.getBoundingClientRect().toJSON()))
    assert.equal(controls.length,3)
    for(const rect of controls){
      assert.ok(left?rect.left>640:rect.right<640,'A control covers the hitter’s box')
    }
    controls.sort((a,b)=>a.top-b.top)
    for(let i=1;i<controls.length;i++)assert.ok(controls[i-1].bottom<=controls[i].top)
  }
  await page.goto(url)
  await page.waitForFunction(()=>window.inBox(true))
  await checkBoxClear(true)
  // A mip chain by itself can still snap the jersey number to the
  // nearest texel. Check the live atlas after the first draw.
  const filtered=await page.evaluate(()=>{
    const gl=window.hitterContext
    const previous=gl.getParameter(gl.ACTIVE_TEXTURE)
    gl.activeTexture(gl.TEXTURE0)
    const filter=gl.getTexParameter(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER)
    gl.activeTexture(previous)
    return filter===gl.LINEAR_MIPMAP_LINEAR
  })
  assert.ok(filtered,'Expected smooth jersey sampling within and between mip levels')
  assert.equal(await page.evaluate(()=>window.hitterContext?.getError()),0)
  await page.keyboard.press('o')
  await page.selectOption('select[data-key="batter"]','L')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>window.inBox(false)&&!window.inBox(true))
  await checkBoxClear(false)
  assert.equal(await page.evaluate(()=>window.hitterContext.getError()),0)
  await page.evaluate(()=>{sessionStorage.disableGL='1'})
  await page.reload()
  await page.waitForFunction(()=>window.inBox(false))
  assert.equal(await page.evaluate(()=>!!window.hitterContext),false)
  assert.deepEqual(errors,[])
  console.log('The 3D hitter renders in both boxes. The Canvas2D fallback also renders.')
}finally{
  await browser.close()
}
