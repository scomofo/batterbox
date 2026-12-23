// Drive the real hitter cache on a manual clock. A controlled worker lets
// us change pitches with a pose in progress, regardless of machine speed.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try{
  const page=await browser.newPage()
  await page.route('http://localhost/**',route=>{
    const {pathname}=new URL(route.request().url())
    if(pathname==='/')return route.fulfill({body:'<canvas></canvas>',contentType:'text/html'})
    const contentType='text/javascript'
    if(pathname==='/load.worker.js')return route.fulfill({contentType,body:'export default window.MockRenderer'})
    if(!/^\/[A-Za-z0-9.]+\.js$/.test(pathname))return route.abort()
    return route.fulfill({contentType,path:fileURLToPath(new URL('../src'+pathname,import.meta.url))})
  })
  await page.goto('http://localhost/')
  const result=await page.evaluate(async()=>{
    const requests=[],used=[]
    let worker,started
    const init=new Promise((resolve,reject)=>{
      started=resolve
      setTimeout(()=>reject(Error('Worker did not start')),5000)
    })
    window.MockRenderer=class {
      constructor(){worker=this}
      postMessage(job){
        if(job.maps)return
        requests.push(job.t)
        this.job=job
        started()
      }
      finish(){
        const {t}=this.job
        this.job=null
        this.onmessage({data:{t,image:{t,height:1,close(){}},frame:{x0:0,y0:0,w:1,h:1,density:1}}})
      }
    }
    const {drawLoad}=await import('/loadFrames.js')
    const {makePitch}=await import('/physics.js')
    const c={drawImage(image){used.push(image.t)}}
    const settings={batter:'R',boxIn:0,boxUp:0}
    const pitchOptions={mph:85,seed:.3}
    const game={settings,pitchOptions}
    const draw=(t,now)=>drawLoad(c,{...game,t},6,now)
    // Simulate two late frames and start the real pitch before the worker
    // finishes the stance. It must retain that stance and skip its duplicate.
    for(const now of [0,90,180])draw(-1,now)
    await init
    game.pitch=makePitch({...pitchOptions,mph:105})
    draw(-1,200)
    worker.finish()
    const stance=draw(-.9,300)
    while(worker.job&&requests.length<8)worker.finish()
    const samples=[]
    for(let ms=-400;ms<=0;ms+=5){
      const t=ms/1000
      samples.push(draw(t,1200+ms)?Math.abs(used.at(-1)-t):1)
    }
    const armed=requests.length
    if(worker.job)worker.finish()
    const paused=requests.length===armed
    // A different pitch needs fresh in-flight frames, not a fresh load.
    const before=requests.slice()
    game.pitch=makePitch({...pitchOptions,mph:72})
    draw(-1,2000)
    while(worker.job&&requests.length<60)worker.finish()
    const next=requests.slice(before.length)
    // A stall can skip the entire preparation window of a new pitch.
    // Reuse only the stance, never the last pitch's head tracking.
    game.pitch=makePitch({...pitchOptions,mph:97})
    const late=draw(.01,3600)&&used.at(-1)===-.51
    const swing=drawLoad(c,{...game,t:.2,swing:{time:.3}},6,3616)
    settings.batter='L'
    const mirrored=draw(.02,3632)
    return {late,swing,mirrored,stance,before,paused,maxError:Math.max(...samples),next,
      total:new Set([...before.filter(t=>t<0&&t>-.51),...next]).size}
  })
  assert.ok(result.stance&&result.late)
  assert.equal(result.swing,false)
  assert.equal(result.mirrored,false)
  assert.equal(result.before.filter(t=>t===-.51).length,1)
  assert.ok(result.maxError<=.08,'fresh load should stay within the renderer’s 80 ms tolerance')
  assert.ok(result.paused,'no new GPU jobs during flight')
  assert.equal(result.next[0],0)
  assert.ok(result.next.includes(.5*result.next[1]))
  assert.ok(result.before.every(t=>t>=0||!result.next.includes(t)))
  assert.equal(result.total,25)
  console.log('Cold load, stance reuse, flight pause and fresh ball tracking passed.')
}finally{await browser.close()}
