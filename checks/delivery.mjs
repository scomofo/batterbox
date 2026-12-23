// The standalone build draws onto a transparent field over the stadium.
// Compare its actual silhouettes with and without the background renderer.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,
  proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY,bypass:'localhost,127.0.0.1,[::1]'}:undefined,
})
const errors=[]
async function run(cache){
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  await page.clock.install()
  await page.addInitScript(cache=>{
    localStorage.setItem('batterbox.options',JSON.stringify({
      windup:1,volume:0,camera:'Eyes',bat:false,zone:false,aim:false,trail:false
    }))
    if(!cache)window.Worker=undefined
    else window.Worker=class extends Worker{
      constructor(...args){
        super(...args)
        this.addEventListener('message',({data})=>{
          if(data.bitmap&&data.index===35)window.ready=true
        })
      }
    }
    const draw=CanvasRenderingContext2D.prototype.drawImage
    window.crops=0
    CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
      if(source instanceof ImageBitmap&&this.canvas.id==='field')window.crops++
      return draw.call(this,source,...args)
    }
  },cache)
  const response=await page.goto(process.env.PAGES_URL||'http://localhost:3000/')
  assert.equal(response.status(),200)
  await page.waitForSelector('#simple[aria-pressed=true]')
  if(cache)await page.waitForFunction(()=>window.ready)
  await page.clock.pauseAt(new Date(Date.now()+60000))
  await page.keyboard.press('Enter')
  const poses=[]
  for(const ms of [500,360,140,150,100]){
    await page.clock.fastForward(ms)
    const stats=await page.evaluate(()=>{
      const c=document.querySelector('#field').getContext('2d')
      const d=c.getImageData(550,255,180,163).data
      let left=180,right=0,top=163,bottom=0,count=0
      for(let i=0;i<d.length;i+=4){
        if(d[i+3]<175)continue
        const x=(i/4)%180,y=Math.floor(i/720)
        left=Math.min(left,x);right=Math.max(right,x)
        top=Math.min(top,y);bottom=Math.max(bottom,y)
        count++
      }
      return {left,right,top,bottom,count,crops:window.crops}
    })
    assert.ok(stats.count>800&&stats.bottom>128)
    poses.push(stats)
  }
  await page.close()
  return poses
}
try{
  const a=await run(true),b=await run(false)
  assert.deepEqual(errors,[])
  assert.equal(a[2].crops,0)
  assert.equal(a[4].crops,2)
  assert.equal(b[4].crops,0)
  // The lifted knee now extends as far to the glove side as the hand
  // does at plant. Check the widening base and the drop down the slope.
  assert.ok(a[1].right-a[1].left>a[0].right-a[0].left+10)
  assert.ok(a[1].bottom>a[0].bottom+8)
  assert.ok(a[1].top>a[0].top+10)
  assert.ok(a[2].top<a[4].top-10)
  for(const [i,p] of a.entries()){
    for(const key of ['left','top','right','bottom'])assert.ok(Math.abs(p[key]-b[i][key])<=3)
    assert.ok(Math.abs(p.count/b[i].count-1)<.08)
  }
  console.log('Leg lift, stride, release and both follow-through render paths passed.')
}finally{
  await browser.close()
}
