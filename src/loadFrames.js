import LoadWorker from './load.worker.js?worker&inline'
import { playerMaps, slowRenderer } from './player3d.js'
import { makePitch } from './physics.js'
import { impactTime } from './box.js'

let worker, batch, sent, busy=false, disabled=false
let previousTick,lateFrames=0,stalls=0,stance,idleFrame
const loadStart=-.4,ready=-.51

// GPU work can finish well after drawImage returns. Measure cadence too,
// so a backed-up compositor doesn't go undetected by the CPU draw timer.
function needsCache(now){
  const gap=now-previousTick
  previousTick=now
  if(gap>0&&gap<2500&&lateFrames<5){
    stalls=gap<=28?Math.max(0,stalls-1):stalls+Number(gap>65)
    lateFrames=Math.max(0,lateFrames+(gap>28?1:-1))
  }
  // On a cold software renderer, waiting for five stalls can cost the
  // entire first windup. Start the worker after two long frames.
  if(stalls>=2)lateFrames=5
  return lateFrames>=5||slowRenderer()
}
function clear(){
  idleFrame?.image.close()
  idleFrame=null
  batch?.frames.forEach(({image})=>image.close())
  batch?.frames.clear()
  batch=null
}
function stop(){
  disabled=true
  clear()
  stance?.image.close()
  stance=null
  worker?.terminate()
}
function request(t,idleTime){
  const {duration,pitch,batter,boxIn,boxUp,scale}=batch
  sent=batch
  busy=true
  const sight=t>0?pitch.position(t):null
  worker.postMessage({t,duration,sight,batter,boxIn,boxUp,scale,idleTime})
}
function next(){
  if(!batch?.queue.length||batch.paused||busy||disabled)return
  request(batch.queue.shift())
}
async function init(){
  try{
    worker=new LoadWorker()
    worker.onerror=event=>{event.preventDefault();stop()}
    const maps=await Promise.all(playerMaps().map(map=>createImageBitmap(map)))
    worker.postMessage({maps},maps)
    worker.onmessage=({data})=>{
      busy=false
      // A pitch can be selected while the worker is still preparing the
      // stance. Keep frames before release when the box has not changed.
      const usable=batch&&(batch===sent||data.t<0&&sameBox(sent,batch,batch.scale))
      if(usable&&data.idleTime!=null){
        idleFrame?.image.close()
        idleFrame=data
      }else if(usable&&data.t===ready){
        stance?.image.close()
        const {batter,boxIn,boxUp,scale}=batch
        stance={...data,batter,boxIn,boxUp,scale}
      }else if(usable){
        batch.frames.get(data.t)?.image.close()
        batch.frames.set(data.t,data)
      }else data.image.close()
      next()
    }
    busy=false
    next()
  }catch{stop()}
}
function sameBox(saved,{batter,boxIn,boxUp},scale){
  return saved&&saved.scale===scale&&saved.batter===batter&&
    saved.boxIn===boxIn&&saved.boxUp===boxUp
}
function matches(pitch,settings,scale){
  if(!sameBox(batch,settings,scale))return false
  const b=batch.pitch
  // Keep the prepared stride for repeated manual pitches. The head now
  // follows the actual flight, even for pitches sharing a target.
  return pitch===b||(!pitch.savant&&!b.savant&&pitch.id!=='knuckleball'&&
    pitch.id===b.id&&batch.duration===impactTime(pitch)&&
    pitch.target.x===b.target.x&&pitch.target.y===b.target.y&&
    pitch.release.x===b.release.x&&pitch.release.y===b.release.y&&
    pitch.breakX===b.breakX&&pitch.breakY===b.breakY)
}
function prepare(pitch,settings,scale){
  if(matches(pitch,settings,scale)){
    batch.paused=false
    next()
    return
  }
  // Until release the load is identical for a new pitch from this
  // stance. Recycle only those images. The head will follow the new
  // trajectory from the first airborne frame on.
  const frames=new Map()
  if(sameBox(batch,settings,scale)){
    for(const [t,frame] of batch.frames)if(t<0){
      frames.set(t,frame)
      batch.frames.delete(t)
    }
  }
  clear()
  // Prepare the load as well as the stride so the GPU queue can drain
  // before release. Fill the largest gaps first. Cap the cache at 25 poses.
  const duration=impactTime(pitch)
  const queue=[0,duration,loadStart]
  // With very slow software WebGL, each idle draw can leave several
  // hundred milliseconds of work queued at release. Share a single
  // neutral stance across pitches until the stride starts.
  if(stalls>=2&&!sameBox(stance,settings,scale))queue.unshift(ready)
  for(let n=2;n<=16;n*=2){
    for(let i=1;i<n;i+=2){
      queue.push(duration*i/n)
      if(n<=8)queue.push(loadStart*i/n)
    }
  }
  const {batter,boxIn,boxUp}=settings
  batch={queue:queue.filter(t=>!frames.has(t)),frames,duration,pitch,batter,boxIn,boxUp,scale}
  if(!worker){busy=true;init()}
  else next()
}

function composite(c,{image,frame:{x0,y0,w,h,density}}){
  c.drawImage(image,0,image.height-h,w,h,x0/density,y0/density,w/density,h/density)
  return true
}

export function drawLoad(c,game,scale,now){
  if(!needsCache(now)||disabled||!globalThis.OffscreenCanvas)return false
  const {pitch,t,swing,result,settings}=game
  const densityLimit=Math.min(8,scale)
  if(!pitch){
    // Warm up the worker and shaders while waiting for the first input.
    // Use only the visible manual settings, never consume a hidden pitch.
    if(!sameBox(batch,settings,densityLimit))prepare(makePitch({...game.pitchOptions,seed:.5}),settings,densityLimit)
    if(!sameBox(stance,settings,densityLimit))return false
    // When a slow GPU has finished preparing the stride, let the worker
    // refresh one idle image. Never queue a backlog behind a live pitch.
    if(!busy&&(!idleFrame||now-idleFrame.idleTime>=40))request(-1,now)
    return composite(c,idleFrame??stance)
  }
  if(result||swing&&t>=swing.time-.12)return false
  if(t<loadStart){
    prepare(pitch,settings,densityLimit)
    if(sameBox(stance,settings,densityLimit)){
      if(t<ready&&idleFrame&&now-idleFrame.idleTime<500){
        if(!busy&&now-idleFrame.idleTime>=40)request(t,now)
        return composite(c,idleFrame)
      }
      return composite(c,stance)
    }
    return false
  }
  if(!matches(pitch,settings,densityLimit))return false
  // Don't compete for GPU time during delivery. Finish any remaining
  // frames on the next windup if the pitch settings stay the same.
  if(!batch.frames.size||(t>=0&&!batch.frames.has(0)))return false
  const prepared=batch.frames.has(0)&&batch.frames.has(batch.duration)&&batch.frames.has(loadStart)
  if(prepared||t>=-.12)batch.paused=true
  let chosen
  for(const entry of batch.frames.values()){
    if(!chosen||Math.abs(entry.t-t)<Math.abs(chosen.t-t))chosen=entry
  }
  // During warm-up avoid snapping directly from the stance to the
  // raised knee if the worker hasn't supplied intermediate poses yet.
  if(t<-.12&&Math.abs(chosen.t-t)>.08)return false
  return composite(c,chosen)
}
