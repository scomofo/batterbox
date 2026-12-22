import FollowWorker from './follow.worker.js?worker&inline'

// Draw the initial whip on the live clock. Once the arm slows,
// use prepared poses for the finish. Never cache the ball.
let worker,batch,sent,disabled=false
function clear(){
  if(batch)for(const {bitmap} of batch.frames.values())bitmap.close()
  batch=null
}
function stop(){
  clear()
  disabled=true
  worker?.terminate()
}
function request(){
  if(!batch?.queue.length||batch.paused||sent)return
  sent=batch
  worker.postMessage({index:batch.queue.shift(),lens:batch.lens,options:batch.options})
}
function init(){
  worker=new FollowWorker()
  worker.onerror=e=>{e.preventDefault();stop()}
  worker.onmessage=({data})=>{
    if(data.error)return stop()
    if(sent===batch)batch.frames.set(data.index,data)
    else data.bitmap.close()
    sent=null
    request()
  }
}

export function drawFollow(c,p,lens,aim){
  if(disabled||!globalThis.Worker||!globalThis.createImageBitmap)return false
  const {t,armSlot,coach,motion,grip,armRate}=p
  const {scale,side,depth,eye,releaseZ}=lens
  const dpi=Math.min(2,globalThis.devicePixelRatio||1)
  const key=[motion,grip,armSlot,armRate,coach,side,scale,depth,eye,releaseZ,aim.x,aim.y,dpi].join('/')
  if(t<-.08){
    try{
      if(!worker)init()
      if(batch?.key!==key){
        clear()
        const queue=Array.from({length:61},(_,i)=>i+12)
        batch={key,queue,lens:{...lens,x:0,y:0,dpi},options:{motion,grip,armSlot,armRate,coach,aim},frames:new Map()}
      }
      batch.paused=false
      request()
    }catch{stop()}
    return false
  }
  if(!batch)return false
  batch.paused=true
  if(t<.10||p.armTime<.09||t>.6||p.step||p.play||key!==batch.key)return false
  const frame=batch.frames.get(Math.round(t*120))
  if(!frame)return false
  c.drawImage(frame.bitmap,lens.x+frame.left,lens.y+frame.top,frame.width,frame.height)
  return true
}
