import LoadWorker from './load.worker.js?worker&inline'
import { playerMaps, slowRenderer } from './player3d.js'
import { makePitch } from './physics.js'

let worker, batch, sent, busy=false, disabled=false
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
  const {count,duration,y,batter,scale,queue}=batch
  sent=batch
  busy=true
  worker.postMessage({index:queue.shift(),count,duration,y,batter,scale})
}
async function init(){
  try{
    worker=new LoadWorker()
    worker.onerror=event=>{event.preventDefault();stop()}
    const maps=await Promise.all(playerMaps().map(map=>createImageBitmap(map)))
    worker.postMessage({maps},maps)
    worker.onmessage=({data})=>{
      busy=false
      if(batch&&batch===sent)batch.frames.set(data.index,data)
      else data.image.close()
      next()
    }
    busy=false
    next()
  }catch{stop()}
}
function prepare({duration,target:{y}},batter,scale){
  if(batch&&batch.duration===duration&&batch.y===y&&batch.batter===batter&&batch.scale===scale){
    batch.paused=false
    next()
    return
  }
  clear()
  // Fill the largest time gaps first. Even a short windup gives the
  // renderer a useful spread of frames. At most 17 images are retained.
  const count=16,queue=[0,count]
  for(let step=count/2;step>=1;step/=2)
    for(let i=step;i<count;i+=2*step)queue.push(i)
  batch={count,queue,frames:new Map(),duration,y,batter,scale}
  if(!worker){busy=true;init()}
  else next()
}

export function drawLoad(c,game,scale){
  if(!slowRenderer()||disabled||!globalThis.OffscreenCanvas)return false
  const {pitch,t,swing,result}=game
  if(!pitch){
    // Warm up the worker and shaders while waiting for the first input.
    // Use only the visible manual settings, never consume a hidden pitch.
    if(!batch)prepare(makePitch({...game.pitchOptions,seed:.5}),game.settings.batter,Math.min(8,scale))
    return false
  }
  if(result||swing&&t>=swing.time-.12)return false
  if(t<-.12)prepare(pitch,game.settings.batter,Math.min(8,scale))
  if(!batch||batch.duration!==pitch.duration||batch.batter!==game.settings.batter||
    batch.y!==pitch.target.y||batch.scale!==Math.min(8,scale))return false
  // Don't compete for GPU time during delivery. Finish any remaining
  // frames on the next windup if the pitch settings stay the same.
  if(t>=-.12&&batch.frames.size>=3)batch.paused=true
  if(t<-.04||!batch.frames.size)return false
  const frame=t/pitch.duration*batch.count
  let chosen
  for(const entry of batch.frames.values()){
    if(!chosen||Math.abs(entry.index-frame)<Math.abs(chosen.index-frame))chosen=entry
  }
  const {image,frame:{x0,y0,w,h,density}}=chosen
  c.drawImage(image,0,image.height-h,w,h,x0/density,y0/density,w/density,h/density)
  return true
}
