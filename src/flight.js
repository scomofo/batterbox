import { plateScale } from './swing.js'

// Samples from the same physics integration are used for the sky, inset and
// scoring. In particular, do not project a non-clearing ball through the wall.
export const offWall=r=>r.wallTime!=null&&!r.clearsWall
export const flightEnd=r=>offWall(r)?r.wallTime:r.flightTime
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

export function flightPoint(view, pitch, result, t){
  const p=result.flight(t)
  const {w,h,scale,center}=view
  const sideways=(p.x-pitch.target.x)/12
  const d=Math.hypot(sideways,p.z)
  const high=Math.max(0,(p.y+30)/12)
  // The chalk lines in the stadium meet at the point of home plate.
  // Project from forward depth, not radial distance. A foul past third
  // must run out of frame rather than bending back in toward shortstop.
  const crop=w/h<.95?.094:0
  const base=h*(.505-crop)
  const plate=h*(.987-crop)
  const span=Math.max(w,h*1.58)
  const wall=(result.wallDistance||398)*Math.cos(result.sprayAngle*Math.PI/180)
  const k=p.z/(p.z+8)*(1+8/Math.max(wall,200))
  const ground=lerp(plate,base,k)
  const shift=scale*pitch.target.x*Math.exp(-d/4)
  const x=center.x+shift+sideways/(p.z+8)*span*.566*(1+8/Math.max(wall,200))
  // The same plate and wall anchors apply for all aspect ratios. The
  // soft cap keeps the peak of a high fly visible under the header.
  const drop=plate-center.y
  const initial=drop/2.5
  const atWall=h*.025/8
  const scaleY=initial/(1+d/(result.wallDistance||398)*(initial/atWall-1))
  const dy=high*scaleY+(scale*30-drop)*pitch.target.y/30*Math.exp(-d/4)
  const cap=ground-h*.15
  const y=ground-(dy<=cap*.76?dy:cap*(.76+.24*Math.tanh((dy-cap*.76)/(.24*cap))))
  const r=lerp(plateScale(view)*1.45,Math.max(3.4,h*.005),d/(d+8))
  return {x,y,r,d,high,ground}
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

function inset(c,view,result,elapsed,point){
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
  c.globalAlpha=clamp(elapsed/Math.min(.12,end))
  c.fillStyle='#08121eec'
  c.beginPath()
  if(c.roundRect)c.roundRect(0,0,500,127,14)
  else c.rect(0,0,500,127)
  c.fill()
  c.strokeStyle='#ffffff45';c.stroke()
  c.textAlign='left'
  c.font='700 13px Inter, sans-serif'
  const reached=result.wallTime!=null&&elapsed>=result.wallTime-1e-8
  const label=reached?(result.clearsWall?'OVER THE FENCE':'OFF THE WALL')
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
    if(t>=Math.min(.065,flightEnd(result)*.6))inset(c,view,result,t,point)
    if(beyond)return null
  }
  return p
}
