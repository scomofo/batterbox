import { plateScale } from './swing.js'
import { groundSpeed } from './physics.js'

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
  // The first 120 ms play at the physics rate. For long live drives,
  // ramp to the condensed outfield clock over the next 240 ms.
  function seconds(t){
    if(replay||end<=2.55)return t
    const ramp=clamp(t-.12,.24)
    return t+(end-2.55)/(2.55-.24)*(ramp*ramp/.48+Math.max(0,t-.36))
  }
  let time=seconds(elapsed)
  // Stay at the fence long enough to see whether the ball cleared it.
  if(r.clearsWall&&time>=r.wallTime){
    const pause=replay ? .72 : .46
    time=seconds(elapsed-pause)
    if(time<r.wallTime)return {time:r.wallTime,finished:false}
  }
  return {time:Math.min(end,time),finished:time>=end}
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

// Combine the catcher's 112-inch perspective with the much wider view of
// the field. Both reach exactly the same catch, turf or fence point. Use
// the same depth factor for the height, lateral motion, shadow and pan.
const flights=new WeakMap()
const grounder=r=>r.fair&&r.launchAngle<10&&r.distance<160&&!caught(r)
function perspective(u,range){
  const camera=112/12
  return lerp(1.15/(1+.15*u),(range+camera)/(range*u+camera),.37)
}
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
    return (high-lerp(startFt,endFt,u))*perspective(u,range)
  }
  let peak=0
  for(let i=1;i<40;i++){
    const p=result.flight(i*end/40)
    peak=Math.max(peak,rise((p.y+30)/12,distance(p)/range))
  }
  const frame={range,depth,lateral,endFt,peak,rise,finish}
  flights.set(result,frame)
  return frame
}

export function flightPoint(view, pitch, result, t){
  const end=flightEnd(result)
  const p=result.flight(Math.min(t,end))
  const {w,h,scale,center}=view
  const sideways=(p.x-pitch.target.x)/12
  const low=grounder(result)
  const roll=low?clamp(t-end,.46):0
  const d=Math.hypot(sideways,p.z)+(roll?roll*groundSpeed(result.exitMph,result.launchAngle):0)
  const high=Math.max(0,(p.y+30)/12)
  const {range,depth,lateral,endFt,peak,rise,finish}=flightFrame(result)
  const u=d/range
  // Continue a chopper along the same ground plane after first contact
  // with the dirt. Its measured carry still ends at the first bounce.
  const k=low?u*(finish.z+8)/(u*finish.z+8):u*perspective(u,range)
  const crop=w/h<.95?.094:0
  const plate=h*(.987-crop)
  const span=Math.max(w,h*1.58)
  const groundEnd=plate-h*.482*depth
  const ground=lerp(plate,groundEnd,k)
  // Narrow screens crop the sides of the park. Track part of the spray
  // from the outset so an opposite-field fly remains visible. Applying
  // the same progress to the camera and ball avoids a mid-flight kink.
  const follow=low?1:clamp(end/1.2)
  const pan=(span-w)*Math.max(-.5,Math.min(.5,.566*lateral*k))*follow
  // A roller may travel well beyond its first bounce. Its initial
  // offset from center decays with depth and never reverses sign.
  const offset=low?8/(u*finish.z+8):1-k
  const x=center.x+scale*pitch.target.x*offset+span*.566*lateral*k-pan
  const startY=center.y-scale*pitch.target.y
  const wallScale=h*.025/8
  const endY=groundEnd-endFt*wallScale
  const clearance=Math.min(startY,endY)-h*.15
  const arcScale=Math.min(wallScale,Math.max(0,clearance)/Math.max(1,peak))
  let y=lerp(startY,endY,k)-rise(high,u)*arcScale
  // A 2.9-inch ball recedes quickly at first. Keep a small visibility
  // floor for long shots without a jump in size at impact.
  const start=plateScale(view)*1.45
  const minimum=Math.min(start,Math.max(2.2,h*.0035))
  const r=Math.hypot(minimum,Math.sqrt(start**2-minimum**2)/(1+d/(view.behind?112/12:4.5)))
  if(roll){
    // Estimate the rebound from the incoming vertical speed. Keep a
    // shallow skip low, then let gravity bring it back to the turf.
    const dt=Math.min(.012,end)
    const fallSpeed=(result.flight(end-dt).y-finish.y)/(12*dt)
    const rebound=Math.min(7,fallSpeed*.32)
    const hop=roll*Math.max(0,rebound-16.087*roll)
    y=ground-r-hop*scale*12/(1+d/9)
  }else if(low)y-=k*r
  return {x,y,r,d,high,ground,pan}
}

function displayTime(game){
  const {result:r,flightTime}=game
  if(grounder(r)&&flightTime>=flightEnd(r))return Math.max(flightTime,game.t-game.pitch.duration)
  return flightTime
}

export function fieldPan(view,game){
  const {pitch,result,resetAt,t}=game
  if(!result?.contact || view.w>=view.h*1.58)return 0
  const reset=resetAt==null?0:clamp((t-resetAt)/.42)
  if(reset===1)return 0
  const frame=flightPoint(view,pitch,result,Math.min(displayTime(game),result.wallTime??Infinity))
  return frame.pan*(1-reset*reset*(3-2*reset))
}

function tracer(c,point,elapsed,trail){
  const duration=Math.min(elapsed,.32)
  if(duration<=0)return
  const head=point(elapsed)
  c.save()
  c.lineCap='round'
  // A short exposure along the actual path conveys speed at contact,
  // especially on hard liners. It disappears as screen velocity falls.
  const before=point(Math.max(0,elapsed-.008))
  if(Math.hypot(before.x-head.x,before.y-head.y)>2){
    const blur=c.createLinearGradient(before.x,before.y,head.x,head.y)
    blur.addColorStop(0,'#fff8e700')
    blur.addColorStop(1,'#fff9edb0')
    c.strokeStyle=blur
    c.lineWidth=head.r*1.55
    c.beginPath()
    c.moveTo(before.x,before.y);c.lineTo(head.x,head.y);c.stroke()
  }
  if(trail){
    let prev=point(elapsed-duration)
    for(let j=1;j<=26;j++){
      const next=point(elapsed-duration*(1-j/26))
      c.beginPath()
      c.moveTo(prev.x,prev.y);c.lineTo(next.x,next.y)
      c.globalAlpha=(j/26)**1.6*clamp(elapsed*10)
      c.strokeStyle='#11221169';c.lineWidth=4;c.stroke()
      c.strokeStyle='#d9ff6e';c.lineWidth=1+j/15;c.stroke()
      prev=next
    }
  }
  c.globalAlpha=trail?clamp((elapsed-.09)*5):0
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
  const visualTime=displayTime(game)
  const p=point(visualTime)
  if(t>0){
    const beyond=result.clearsWall&&t>result.wallTime
    if(!beyond){
      c.save()
      c.globalAlpha=.4*clamp(t*9)
      c.beginPath()
      c.ellipse(p.x,p.ground,p.r*1.7,p.r*.42,0,0,Math.PI*2)
      c.fillStyle='#08090c';c.fill()
      c.restore()
      tracer(c,point,visualTime,settings.trail)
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
