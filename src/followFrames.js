import FollowWorker from './follow.worker.js?worker&inline'
import { followFrame, followPlan } from './followPlan.js'
import { pitcherFrame } from './pitcher.js'

// The first 100 ms depend on the actual release, including the path
// past the fingertips. The later arm sweep can be shared across pitches.
let worker,batch,job=0,disabled=false
const pending=new Map()
function clear(){
  if(batch)for(const {bitmap} of batch.frames.values())bitmap.close()
  batch=null
}
function stop(){
  clear()
  pending.clear()
  disabled=true
  worker?.terminate()
}
function request(){
  // Keep a little work ready when the main thread is busy with a full
  // windup pose. Bound the queue so changing pitchers stays responsive.
  while(batch?.queue.length&&!batch.paused&&pending.size<3){
    const index=batch.queue.shift()
    const {pitch,view,options,lens}=batch
    const pose=index<12?pitcherFrame(view,{pitch,coach:options.coach,t:index/120},0).p:null
    pending.set(++job,{batch,pitch,index})
    worker.postMessage({job,index,lens,options,pose})
  }
}
function init(){
  worker=new FollowWorker()
  worker.onerror=e=>{e.preventDefault();stop()}
  worker.onmessage=({data})=>{
    if(data.error)return stop()
    const sent=pending.get(data.job)
    pending.delete(data.job)
    if(sent?.batch===batch&&(data.index>=12||sent.pitch===batch.pitch))batch.frames.set(data.index,data)
    else data.bitmap.close()
    try{request()}catch{stop()}
  }
}

export function drawFollow(c,p,lens,aim,pitch){
  if(disabled||!globalThis.Worker||!globalThis.createImageBitmap)return false
  const {t,armSlot,coach,motion,grip,armRate}=p
  const {scale,side,depth,eye,releaseZ}=lens
  const dpi=lens.dpi??Math.min(2,globalThis.devicePixelRatio||1)
  const key=[motion,grip,armSlot,armRate,coach,side,scale,depth,eye,releaseZ,aim.x,aim.y,
    dpi,lens.night,p.radius,p.handDetail].join('/')
  if(t<-.08){
    try{
      if(!worker)init()
      if(batch?.key!==key){
        clear()
        batch={key,view:this,queue:followPlan(),lens:{...lens,x:0,y:0,dpi,fast:false},
          options:{motion,grip,armSlot,armRate,coach,aim,radius:p.radius,handDetail:p.handDetail},frames:new Map()}
      }
      // A different outgoing tangent changes the first part of the arm
      // sweep. Keep the later poses and replace only the affected frames.
      if(pitch&&batch.pitch!==pitch){
        batch.pitch=pitch
        for(let i=1;i<12;i++){
          batch.frames.get(i)?.bitmap.close()
          batch.frames.delete(i)
        }
        const ready=new Set(batch.frames.keys())
        for(const task of pending.values())if(task.batch===batch&&task.index>=12)ready.add(task.index)
        batch.queue=followPlan(true).filter(i=>!ready.has(i))
      }
      batch.paused=false
      request()
    }catch{stop()}
    return false
  }
  if(!batch)return false
  batch.paused=true
  if(t<.008||t>.6||p.play||key!==batch.key)return false
  const frame=followFrame(batch.frames,t,lens.fast)
  if(!frame)return false
  // Check the chosen sample, not the requested time. A soft toss can
  // still be in the whip as the nearest frame crosses the 100 ms boundary.
  if(frame.index<12?pitch!==batch.pitch:p.armTime<.09)return false
  c.drawImage(frame.bitmap,lens.x+frame.left,lens.y+frame.top,frame.width,frame.height)
  return true
}
