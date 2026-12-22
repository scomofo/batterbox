import LoadWorker from './load.worker.js?worker&inline'
import { playerMaps, slowRenderer } from './player3d.js'
import { makePitch } from './physics.js'
import { impactTime } from './box.js'

let worker, batch, sent, busy=false, disabled=false
let previousTick,lateFrames=0
const loadStart=-.4

// GPU work can finish well after drawImage returns. Measure cadence too,
// so a backed-up compositor doesn't go undetected by the CPU draw timer.
function needsCache(now){
  const gap=now-previousTick
  previousTick=now
  if(lateFrames<5&&gap>0&&gap<500){
    lateFrames=Math.max(0,lateFrames+(gap>28?1:-1))
  }
  return lateFrames>=5||slowRenderer()
}
function clear(){
  batch?.frames.forEach(({image})=>image.close())
  batch?.frames.clear()
  batch=null
}
function stop(){
  disabled=true
  clear()
  worker?.terminate()
}
function next(){
  if(!batch?.queue.length||batch.paused||busy||disabled)return
  const {duration,y,batter,boxIn,boxUp,scale,queue}=batch
  sent=batch
  busy=true
  worker.postMessage({t:queue.shift(),duration,y,batter,boxIn,boxUp,scale})
}
async function init(){
  try{
    worker=new LoadWorker()
    worker.onerror=event=>{event.preventDefault();stop()}
    const maps=await Promise.all(playerMaps().map(map=>createImageBitmap(map)))
    worker.postMessage({maps},maps)
    worker.onmessage=({data})=>{
      busy=false
      if(batch&&batch===sent)batch.frames.set(data.t,data)
      else data.image.close()
      next()
    }
    busy=false
    next()
  }catch{stop()}
}
function matches(pitch,{batter,boxIn,boxUp},scale){
  return batch&&batch.duration===impactTime(pitch)&&
    batch.y===(pitch.contactPoint??pitch.target).y&&batch.scale===scale&&
    batch.batter===batter&&batch.boxIn===boxIn&&batch.boxUp===boxUp
}
function prepare(pitch,settings,scale){
  if(matches(pitch,settings,scale)){
    batch.paused=false
    next()
    return
  }
  clear()
  // Prepare the load as well as the stride so the GPU queue can drain
  // before release. Fill the largest gaps first. Cap the cache at 25 poses.
  const duration=impactTime(pitch)
  const queue=[0,duration,loadStart]
  for(let n=2;n<=16;n*=2){
    for(let i=1;i<n;i+=2){
      queue.push(duration*i/n)
      if(n<=8)queue.push(loadStart*i/n)
    }
  }
  const {batter,boxIn,boxUp}=settings
  const y=(pitch.contactPoint??pitch.target).y
  batch={queue,frames:new Map(),duration,y,batter,boxIn,boxUp,scale}
  if(!worker){busy=true;init()}
  else next()
}

export function drawLoad(c,game,scale,now){
  if(!needsCache(now)||disabled||!globalThis.OffscreenCanvas)return false
  const {pitch,t,swing,result,settings}=game
  const densityLimit=Math.min(8,scale)
  if(!pitch){
    // Warm up the worker and shaders while waiting for the first input.
    // Use only the visible manual settings, never consume a hidden pitch.
    if(!batch)prepare(makePitch({...game.pitchOptions,seed:.5}),settings,densityLimit)
    return false
  }
  if(result||swing&&t>=swing.time-.12)return false
  if(t<loadStart)prepare(pitch,settings,densityLimit)
  if(!matches(pitch,settings,densityLimit))return false
  // Don't compete for GPU time during delivery. Finish any remaining
  // frames on the next windup if the pitch settings stay the same.
  if(t<loadStart||!batch.frames.size)return false
  if(batch.frames.size>=3||t>=-.12)batch.paused=true
  let chosen
  for(const entry of batch.frames.values()){
    if(!chosen||Math.abs(entry.t-t)<Math.abs(chosen.t-t))chosen=entry
  }
  // During warm-up avoid snapping directly from the stance to the
  // raised knee if the worker hasn't supplied intermediate poses yet.
  if(t<-.12&&Math.abs(chosen.t-t)>.08)return false
  const {image,frame:{x0,y0,w,h,density}}=chosen
  c.drawImage(image,0,image.height-h,w,h,x0/density,y0/density,w/density,h/density)
  return true
}
