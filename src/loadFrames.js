import {samePlayer,playerSettings} from './playerStyle.js'
import LoadWorker from './load.worker.js?worker&inline'
import { drawStance, playerMaps, slowRenderer } from './player3d.js'
import { makePitch } from './physics.js'
import { impactTime } from './box.js'

let worker, batch, sent, busy=false, disabled=false
let previousTick,lateFrames=0,stalls=0,readyFrame,idleFrame
const loadStart=-.4,ready=-.51

export const slowHitter=()=>lateFrames>=5||slowRenderer()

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
  return slowHitter()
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
  readyFrame?.image.close()
  readyFrame=null
  worker?.terminate()
}
function request(t,idleTime){
  const {duration,pitch,batter,boxIn,boxUp,scale,lights,stance,player}=batch
  sent=batch
  busy=true
  const sight=t>0?pitch.position(t):null
  worker.postMessage({t,duration,sight,batter,boxIn,boxUp,scale,lights,stance,player,idleTime})
}
function next(){
  if(!batch?.queue.length||batch.paused||busy||disabled)return
  // An in-flight pose can finish after a change of pitch. Its new
  // owner may already have queued a replacement. Skip that duplicate.
  while(batch.queue.length){
    const t=batch.queue.shift()
    if(t===ready?sameBox(readyFrame,batch,batch.scale):batch.frames.has(t))continue
    request(t)
    return
  }
}
async function init(){
  busy=true
  try{
    worker=new LoadWorker()
    worker.onerror=event=>{event.preventDefault();stop()}
    const number=batch?.player.jerseyNumber
    const maps=await Promise.all(playerMaps(number).map(map=>createImageBitmap(map)))
    worker.postMessage({maps,number},maps)
    worker.onmessage=({data})=>{
      busy=false
      // A pitch can be selected while the worker is still preparing the
      // stance. Keep frames before release when the box has not changed.
      const usable=batch&&(batch===sent||data.t<0&&sameBox(sent,batch,batch.scale))
      if(usable&&data.idleTime!=null){
        idleFrame?.image.close()
        idleFrame=data
      }else if(usable&&data.t===ready){
        readyFrame?.image.close()
        const {batter,boxIn,boxUp,scale,lights,stance,player}=batch
        readyFrame={...data,batter,boxIn,boxUp,scale,lights,stance,player}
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
function sameBox(saved,settings,scale){
  const {batter,boxIn,boxUp,lights,stance='Balanced'}=settings
  return saved&&saved.scale===scale&&saved.lights===lights&&saved.batter===batter&&
    saved.boxIn===boxIn&&saved.boxUp===boxUp&&saved.stance===stance&&samePlayer(saved.player,settings.player??settings)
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
  // Cover the load with three reusable poses first. The largest gap
  // from the start of the load to release is 150 ms, so the closest
  // sample stays inside the 80 ms tolerance even during a cold start.
  const duration=impactTime(pitch)
  const queue=[loadStart,0,-.25,duration,-.1,duration/2]
  // With very slow software WebGL, each idle draw can leave several
  // hundred milliseconds of work queued at release. Share a single
  // neutral stance across pitches until the stride starts.
  if(!sameBox(readyFrame,settings,scale))queue.unshift(ready)
  // Refine to the same 50 ms load grid and 16 stride intervals.
  const detail=[-.35,-.15,-.3,-.2,-.05]
  for(let n=4;n<=16;n*=2){
    for(let i=1;i<n;i+=2){
      queue.push(duration*i/n)
      if(detail.length)queue.push(detail.shift())
    }
  }
  const {batter,boxIn,boxUp,lights}=settings
  batch={queue,frames,duration,pitch,batter,boxIn,boxUp,scale,lights,stance:settings.stance??'Balanced',player:playerSettings(settings)}
  if(!worker)init()
  else next()
}

function composite(c,{image,frame:{x0,y0,w,h,density}}){
  c.drawImage(image,0,image.height-h,w,h,x0/density,y0/density,w/density,h/density)
  return true
}

export function drawLoad(c,game,scale,now){
  if(disabled||!globalThis.OffscreenCanvas||!globalThis.Worker)return false
  if(!needsCache(now)&&!game.fast){
    // Compile worker shaders after the first long frame. Only use the
    // prepared poses if the renderer continues to miss deadlines.
    if(stalls===1&&!worker&&(!game.pitch||game.t<ready))init()
    return false
  }
  const {pitch,t,swing,result,settings}=game
  // Small camera and viewport changes can share the same pose textures.
  const densityLimit=Math.min(8,Math.ceil(scale))
  if(!pitch){
    // Warm up the worker and shaders while waiting for the first input.
    // Use only the visible manual settings, never consume a hidden pitch.
    if(!sameBox(batch,settings,densityLimit))prepare(makePitch({...game.pitchOptions,seed:.5}),settings,densityLimit)
    if(!sameBox(readyFrame,settings,densityLimit))return drawStance(c,settings)
    // When a slow GPU has finished preparing the stride, let the worker
    // refresh one idle image. Never queue a backlog behind a live pitch.
    if(!busy&&(!idleFrame||now-idleFrame.idleTime>=40))request(-1,now)
    return composite(c,idleFrame??readyFrame)
  }
  if(result||swing&&t>=swing.time-.12)return false
  if(t<loadStart){
    prepare(pitch,settings,densityLimit)
    if(sameBox(readyFrame,settings,densityLimit)){
      if(t<ready&&idleFrame&&now-idleFrame.idleTime<500){
        if(!busy&&now-idleFrame.idleTime>=40)request(t,now)
        return composite(c,idleFrame)
      }
      return composite(c,readyFrame)
    }
    return drawStance(c,settings)
  }
  // A short windup can reach the load before the second slow frame.
  // Pause the previous job and hold only a matching neutral stance.
  // A previous pitch's tracking poses would follow the wrong ball.
  if(!matches(pitch,settings,densityLimit)){
    if(batch)batch.paused=true
    return sameBox(readyFrame,settings,densityLimit)?composite(c,readyFrame):drawStance(c,settings)
  }
  // Don't compete for GPU time during delivery. Finish any remaining
  // frames on the next windup if the pitch settings stay the same.
  // Allow a longer drain on short windups when the renderer has
  // only managed the two endpoints of the stride.
  const endpoints=batch.frames.has(0)&&batch.frames.has(batch.duration)
  if(t>=-.12||endpoints&&(batch.frames.has(batch.duration/2)||t>=-.25))batch.paused=true
  // Never start a fresh full-resolution render for a missing cached
  // load pose on the release frame. A swing still renders live above.
  let chosen
  for(const entry of batch.frames.values()){
    // If intermediate poses are still missing, hold the nearest earlier
    // pose instead of jumping forward to the raised knee and back.
    if(t<-.12&&entry.t>t+.08)continue
    if(!chosen||Math.abs(entry.t-t)<Math.abs(chosen.t-t))chosen=entry
  }
  if(chosen)return composite(c,chosen)
  return sameBox(readyFrame,settings,densityLimit)?composite(c,readyFrame):drawStance(c,settings)
}
