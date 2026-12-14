import { plateScale } from './swing.js'

// Samples from the same physics integration are used for the sky, inset and
// scoring. In particular, do not project a non-clearing ball through the wall.
export const offWall=r=>r.wallTime!=null&&!r.clearsWall
export const caught=r=>r.wallTime==null && (r.outcome==='Flyout'||r.outcome==='Lineout'||r.outcome==='Popout')
// The scoring model measures projected carry to the turf. Only the visible
// flight ends at the fielder's glove, on the descending side of the arc.
const catches=new WeakMap()
export function flightEnd(r){
  if(offWall(r))return r.wallTime
  if(!caught(r))return r.flightTime
  if(catches.has(r))return catches.get(r)
  let lo=r.flightTime/2, hi=r.flightTime
  const height=t=>(r.flight(t).y+30)/12
  // Field low liners below chest level if they never climb that high.
  const glove=Math.min(r.outcome==='Lineout'?4:5.5,height(lo)*.9)
  for(let i=0;i<24;i++){
    const mid=(lo+hi)/2
    if(height(mid)>glove)lo=mid
    else hi=mid
  }
  catches.set(r,hi)
  return hi
}
export const distanceLabel=r=>offWall(r)?'To wall':caught(r)?'Proj. carry':'Carry'
export const playDistance=r=>offWall(r)?Math.round(r.wallDistance):r.distance
export function flightClock(r,elapsed,replay){
  const end=flightEnd(r)
  const speed=replay?1:Math.max(1,end/2.55)
  // Stay at the fence long enough to see whether the ball cleared it.
  if(r.clearsWall&&elapsed>=r.wallTime/speed){
    const pause=replay ? .72 : .46
    if(elapsed<r.wallTime/speed+pause)return {time:r.wallTime,finished:false}
    elapsed-=pause
  }
  return {time:Math.min(end,elapsed*speed),finished:elapsed>=end/speed}
}
export function sprayLabel(angle){
  const degrees=Math.abs(angle)
  if(degrees<.5)return 'Center'
  const side=angle<0?'left':'right'
  // Do not print a rounded 45° on a ball that just missed the line.
  if(Math.abs(degrees-45)<.05&&degrees!==45){
    return (degrees>45?'>45° ':'<45° ')+side
  }
  return Number(degrees.toFixed(1))+'° '+side
}
const clamp=(x,hi=1)=>Math.min(hi,Math.max(0,x))
const lerp=(x,y,k)=>x+(y-x)*k

// Match the photographed field at contact and at the catch, landing spot
// or fence. Use one perspective transform along the line of flight between
// those anchors. A near-eye lens applied to the entire park spends almost
// all the lateral travel in the first few feet, then drops the ball vertically.
const flights=new WeakMap()
const perspective=.36
function flightFrame(result){
  if(flights.has(result))return flights.get(result)
  const end=result.wallTime??flightEnd(result)
  const start=result.flight(0), finish=result.flight(end)
  const distance=p=>Math.hypot((p.x-start.x)/12,p.z)
  const range=Math.max(.0001,distance(finish))
  const wallDepth=(result.wallDistance||398)*Math.cos(result.sprayAngle*Math.PI/180)
  const fieldScale=(1+8/Math.max(wallDepth,200))/(finish.z+8)
  const depth=finish.z*fieldScale
  const lateral=(finish.x-start.x)/12*fieldScale
  const startFt=(start.y+30)/12, endFt=(finish.y+30)/12
  // Relative to the chord, genuine curvature comes from the simulated
  // height at each distance. Fit the whole arc once so no pixels are
  // clipped or flattened over the apex, even on a towering pop-up.
  function rise(high,u){
    return (high-lerp(startFt,endFt,u))*(1+perspective)/(1+perspective*u)
  }
  let peak=0
  for(let i=1;i<40;i++){
    const p=result.flight(i*end/40)
    peak=Math.max(peak,rise((p.y+30)/12,distance(p)/range))
  }
  const frame={range,depth,lateral,endFt,peak,rise}
  flights.set(result,frame)
  return frame
}

export function flightPoint(view, pitch, result, t){
  const end=flightEnd(result)
  const p=result.flight(Math.min(t,end))
  const {w,h,scale,center}=view
  const sideways=(p.x-pitch.target.x)/12
  const d=Math.hypot(sideways,p.z)
  const high=Math.max(0,(p.y+30)/12)
  const {range,depth,lateral,endFt,peak,rise}=flightFrame(result)
  const u=d/range
  const k=u*(1+perspective)/(1+perspective*u)
  const crop=w/h<.95?.094:0
  const plate=h*(.987-crop)
  const span=Math.max(w,h*1.58)
  const groundEnd=plate-h*.482*depth
  const ground=lerp(plate,groundEnd,k)
  // Narrow screens crop the sides of the park. Track part of the spray
  // from the outset so an opposite-field fly remains visible. Applying
  // the same progress to the camera and ball avoids a mid-flight kink.
  const follow=clamp(end/1.2)
  const pan=(span-w)*Math.max(-.5,Math.min(.5,.566*lateral))*Math.min(k,1)*follow
  const x=center.x+lerp(scale*pitch.target.x,span*.566*lateral,k)-pan
  const startY=center.y-scale*pitch.target.y
  const wallScale=h*.025/8
  const endY=groundEnd-endFt*wallScale
  const clearance=Math.min(startY,endY)-h*.15
  const arcScale=Math.min(wallScale,Math.max(0,clearance)/Math.max(1,peak))
  const y=lerp(startY,endY,k)-rise(high,u)*arcScale
  const r=lerp(plateScale(view)*1.45,Math.max(3.4,h*.005),d/(d+16))
  return {x,y,r,d,high,ground,pan}
}

export function fieldPan(view,game){
  const {pitch,result,resetAt,t,flightTime}=game
  if(!result?.contact || view.w>=view.h*1.58)return 0
  const reset=resetAt==null?0:clamp((t-resetAt)/.42)
  if(reset===1)return 0
  const frame=flightPoint(view,pitch,result,Math.min(flightTime,result.wallTime??Infinity))
  return frame.pan*(1-reset*reset*(3-2*reset))
}

function tracer(c,point,elapsed,trail){
  const duration=Math.min(elapsed,.53)
  if(duration<=0)return
  const head=point(elapsed)
  c.save()
  c.lineCap='round'
  if(trail){
    let prev=point(elapsed-duration)
    for(let j=1;j<=26;j++){
      const next=point(elapsed-duration*(1-j/26))
      c.beginPath()
      c.moveTo(prev.x,prev.y);c.lineTo(next.x,next.y)
      c.globalAlpha=(j/26)**1.6
      c.strokeStyle='#11221169';c.lineWidth=4;c.stroke()
      c.strokeStyle='#d9ff6e';c.lineWidth=1+j/15;c.stroke()
      prev=next
    }
  }
  c.globalAlpha=clamp(elapsed*6)
  c.beginPath()
  c.arc(head.x,head.y,head.r+4,0,Math.PI*2)
  c.lineWidth=2
  c.shadowColor='#071004';c.shadowBlur=4
  c.strokeStyle='#ccff41';c.stroke()
  c.restore()
}

// A fixed overhead diamond keeps the foul lines and landing direction
// visible when a pulled or sliced ball leaves the batter's field of view.
function overhead(c,result,d){
  const angle=result.sprayAngle*Math.PI/180
  const color=result.fair?'#c0fa37':'#ffbd62'
  const r=Math.min(57,Math.max(7,61*d/Math.max(150,result.distance)))
  const x=Math.sin(angle)*r, y=-Math.cos(angle)*r
  c.save()
  c.translate(427,99)
  c.lineWidth=1.25
  c.beginPath()
  c.moveTo(0,0);c.lineTo(-43,-43)
  c.quadraticCurveTo(0,-79,43,-43);c.closePath()
  c.fillStyle='#41816b72';c.fill()
  c.strokeStyle='#f0f4ffbd';c.stroke()
  c.beginPath();c.moveTo(0,0);c.lineTo(-14,-14);c.lineTo(0,-28);c.lineTo(14,-14);c.closePath()
  c.strokeStyle='#ffffff80';c.stroke()
  for(const [bx,by] of [[-14,-14],[0,-28],[14,-14],[0,0]]){
    c.fillStyle='#fff';c.fillRect(bx-1.5,by-1.5,3,3)
  }
  c.lineWidth=2.3;c.strokeStyle=color
  c.beginPath();c.moveTo(0,0);c.lineTo(x,y);c.stroke()
  c.beginPath();c.arc(x,y,3.5,0,Math.PI*2)
  c.fillStyle='#fff';c.fill()
  c.textAlign='center';c.fillStyle=color
  c.font='700 12px Inter, sans-serif'
  c.fillText(sprayLabel(result.sprayAngle),0,20)
  c.restore()
}

function inset(c,view,result,elapsed,point,opacity){
  const {w,h}=view
  const width=Math.min(w*.94,h*.938,690)
  const k=width/500
  const top=h*(w/h<.95?.65:.735)
  const end=flightEnd(result)
  const showWall=result.fair&&result.distance>result.wallDistance*.66
  const span=Math.max(60,result.distance,showWall?result.wallDistance+20:0)
  const peak=Math.max(15, ...Array.from({length:17},(_,j)=>point(end*j/16).high))
  const x=d=>20+321*d/span
  const y=height=>102-62*height/peak
  const current=point(elapsed)
  c.save()
  c.translate((w-width)*.5,top)
  c.scale(k,k)
  c.globalAlpha=opacity
  c.fillStyle='#08121eec'
  c.beginPath()
  if(c.roundRect)c.roundRect(0,0,500,127,14)
  else c.rect(0,0,500,127)
  c.fill()
  c.strokeStyle='#ffffff45';c.stroke()
  c.textAlign='left'
  c.font='700 13px Inter, sans-serif'
  const reached=result.wallTime!=null&&elapsed>=result.wallTime-1e-8
  const label=caught(result)&&elapsed>=end?'CAUGHT   ·   Projected carry '+playDistance(result)+' ft'
    :reached?(result.clearsWall?'OVER THE FENCE':'OFF THE WALL')
    :result.fair?'BALL FLIGHT':'FOUL TERRITORY'
  c.fillStyle=result.fair?'#c0fa37':'#ffbd62'
  c.fillText(label,19,24)
  c.fillStyle='#f5f8ff'
  c.textAlign='right'
  c.fillText(Math.round(current.d)+' ft out   ·   '+current.high.toFixed(1)+' ft high',480,24)
  c.fillStyle='#fff2'
  c.fillRect(20,101,321,1.5)
  c.fillRect(358,37,1,80)
  overhead(c,result,current.d)
  c.font='600 11px Inter, sans-serif'
  c.textAlign='left';c.fillStyle='#bfc6d4'
  c.fillText('Home',20,118)
  if(showWall){
    const at=x(result.wallDistance)
    c.strokeStyle='#ffd06c96';c.setLineDash([3,4])
    c.beginPath();c.moveTo(at,38);c.lineTo(at,102);c.stroke()
    c.setLineDash([])
    c.fillStyle='#ffcc60'
    c.fillRect(at-2,y(result.wallHeight),4,102-y(result.wallHeight))
    c.textAlign='right'
    c.fillText(Math.round(result.wallDistance)+' ft fence',at+6,118)
  }else{
    c.textAlign='right'
    c.fillText(span+' ft',341,118)
  }
  c.beginPath()
  for(let i=0;i<=60;i++){
    const p=point(elapsed*i/60)
    c.lineTo(x(p.d),y(p.high))
  }
  c.strokeStyle=result.fair?'#c0fa37':'#ffbd62';c.lineWidth=2.25;c.stroke()
  c.beginPath();c.arc(x(current.d),y(current.high),4.75,0,Math.PI*2)
  c.fillStyle='#ffffff';c.fill()
  c.restore()
}

export function drawFlight(c,view,game){
  const {result,pitch,flightTime,settings}=game
  const point=t=>flightPoint(view,pitch,result,t)
  const t=clamp(flightTime,flightEnd(result))
  const p=point(t)
  if(t>0){
    const beyond=result.clearsWall&&t>result.wallTime
    if(!beyond){
      c.save()
      c.globalAlpha=.4*clamp(t*9)
      c.beginPath()
      c.ellipse(p.x,p.ground,p.r*1.7,p.r*.42,0,0,Math.PI*2)
      c.fillStyle='#08090c';c.fill()
      c.restore()
      tracer(c,point,t,settings.trail)
    }
    // Leave the feet and follow-through visible before bringing up the chart.
    // Short grounders still get the whole chart by the end of the play.
    const elapsed=game.t-pitch.duration
    const progress=t/flightEnd(result)
    const opacity=clamp(Math.max((elapsed-.26)/.14,(progress-.44)/.34))
    if(opacity>0)inset(c,view,result,t,point,opacity)
    if(beyond)return null
  }
  return p
}
