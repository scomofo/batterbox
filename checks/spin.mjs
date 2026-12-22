// Compare the visible seams with a long series of short, sharp exposures.
// Serve the renderer modules in memory so no dev server is required.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage()
  const origin='http://localhost/'
  await page.route(origin,route=>route.fulfill({body:'<canvas width="80" height="80"></canvas>',contentType:'text/html'}))
  for(const file of ['ball.js','box.js','leather.js']){
    const path=fileURLToPath(new URL('../src/'+file,import.meta.url))
    await page.route(origin+file,route=>route.fulfill({path,contentType:'text/javascript'}))
  }
  await page.goto(origin)
  const results=await page.evaluate(async()=>{
    const {drawBaseball}=await import('/ball.js')
    const ctx=document.querySelector('canvas').getContext('2d',{willReadFrequently:true})
    const point={x:40,y:40,r:36,seconds:0}
    const cases=[
      ['four-seam',2350,345,.97,'R'],['two-seam',2250,310,.94,'L'],
      ['slider',2500,96,.31,'L'],['knuckleball',75,0,.25,'R']
    ]
    return cases.map(([id,rpm,effectiveAxis,efficiency,hand])=>{
      const pitch={id,rpm,effectiveAxis,efficiency,hand,duration:.388}
      const render=(time,exposure,hit=null)=>{
        ctx.clearRect(0,0,80,80)
        drawBaseball(ctx,point,pitch,time,false,exposure,hit,true)
        return ctx.getImageData(0,0,80,80).data
      }
      const dt=.006,at=pitch.duration
      const moving=render(at,dt)
      const sharp=render(at,0)
      const impact=render(at,0,{spin:2100,sprayAngle:34})
      const average=new Float64Array(80*80)
      const samples=90
      for(let i=0;i<samples;i++){
        const frame=render(at-dt*(i+.5)/samples,0)
        // The red thread absorbs green strongly even in the shadow.
        for(let j=0;j<average.length;j++)average[j]+=frame[4*j+1]/samples
      }
      let error=0,contrast=0,visible=0,outside=0,changed=0
      for(let j=0;j<average.length;j++){
        const radius=Math.hypot(j%80+.5-40,Math.floor(j/80)+.5-40)
        if(radius>point.r+1&&moving[4*j+3])outside++
        if(radius>=point.r-1)continue
        const k=4*j+1
        visible++
        error+=Math.abs(moving[k]-average[j])
        if(sharp[k]!==impact[k])changed++
        if(sharp[k]<sharp[k-1]-55)contrast++
      }
      return {id,error:error/visible,contrast,outside,changed}
    })
  })
  for(const row of results){
    console.log(row)
    assert.equal(row.outside,0,'paint outside calibrated radius')
    assert.equal(row.changed,0,'seams changed orientation at impact')
    assert.ok(row.contrast>40,'missing red stitches')
    assert.ok(row.error<3,'spin blur differs from sampled rotation')
  }
}finally{
  await browser.close()
}
