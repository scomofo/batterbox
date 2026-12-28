import { FRONT, RAD, ZONE_HEIGHT } from './aero.js'
import { playPosition } from './battedFlight.js'
import { base } from './infield.js'
import { outfielders, fielderAt, runnerAt, throwAt } from './outfield.js'
import { fenceRadius } from './outfieldPath.js'

const lime='#c0fa37', blue='#81d6ff', amber='#ffc16d', ink='#091521'
const clock=t=>t.toFixed(2)+' s'
const scale=.354
const fence=Array.from({length:61},(_,i)=>{
  const angle=i*1.5-45,r=fenceRadius(angle)*scale
  return [Math.sin(angle*RAD)*r,-Math.cos(angle*RAD)*r]
})

// Keep the exact instant of the bounce in both projections. Resampling
// across the corner would cut the path short of the wall.
const traces=new WeakMap()
function trace(r,t){
  const {time}=r.fielding, {reboundTime}=r.outfield
  function sample(s){
    const p=playPosition(r,s)
    return {t:s,x:p.x/12,z:p.z+FRONT,h:Math.max(0,(p.y+ZONE_HEIGHT)/12)}
  }
  if(!traces.has(r)){
    const times=Array.from({length:81},(_,i)=>time*(i/80))
    for(const s of [r.flightTime,reboundTime])if(s>0&&s<time)times.push(s)
    const all=times.sort((a,b)=>a-b).map(sample)
    traces.set(r,{all,height:52/Math.max(18,...all.map(p=>p.h))})
  }
  const {all,height}=traces.get(r),head=sample(Math.min(t,time))
  const points=[]
  for(const p of all){
    if(p.t>=head.t)break
    points.push(p)
  }
  points.push(head)
  return {points,head,height}
}

function dot(c,x,y,r,color){
  c.beginPath()
  c.arc(x,y,r,0,2*Math.PI)
  c.fillStyle=color
  c.fill()
  c.strokeStyle=ink
  c.lineWidth=1.35
  c.stroke()
}

function park(c){
  c.beginPath()
  c.moveTo(0,0)
  for(const [x,y] of fence)c.lineTo(x,y)
  c.closePath()
  c.fillStyle='#214d46'
  c.fill()
  c.strokeStyle='#d4e4e6'
  c.lineWidth=1.3
  c.stroke()
  c.save()
  c.clip()
  // Mown stripes and the warning track end at the curved fence.
  c.strokeStyle='#e6ffd412'
  c.lineWidth=13
  c.beginPath()
  for(let x=-224;x<108;x+=32){c.moveTo(x,0);c.lineTo(x+142,-142)}
  c.stroke()
  c.beginPath()
  for(const [x,y] of fence)c.lineTo(x,y)
  c.lineWidth=10
  c.strokeStyle='#d8a27391'
  c.stroke()
  c.lineWidth=2.8
  c.strokeStyle=amber
  c.stroke()
  c.restore()

  const b=base*scale
  c.beginPath()
  c.moveTo(0,0);c.lineTo(-b,-b);c.lineTo(0,-2*b);c.lineTo(b,-b);c.closePath()
  c.fillStyle='#317652';c.fill()
  c.strokeStyle='#af805b';c.lineWidth=7;c.stroke()
  c.strokeStyle='#fff9';c.lineWidth=1;c.stroke()
  c.fillStyle='white'
  for(const [x,y] of [[0,0],[-b,-b],[0,-2*b],[b,-b]])c.fillRect(x-2,y-2,4,4)
}

function diamond(c,r,t,points,defender,runner){
  const {start,reboundTime,throws}=r.outfield
  const ball=throwAt(r,t)??points.at(-1)
  const mark=(p,size,color)=>dot(c,p.x*scale,-p.z*scale,size,color)
  function line(from,to){
    c.moveTo(from.x*scale,-from.z*scale)
    c.lineTo(to.x*scale,-to.z*scale)
  }
  c.save()
  c.translate(106,158)
  park(c)
  for(const f of outfielders)if(f.position!==r.fielding.position)mark(f,3,'#a1bdc9')
  mark(start,3,blue)
  c.beginPath()
  line(start,defender)
  c.setLineDash([3,3])
  c.strokeStyle=blue;c.lineWidth=2;c.stroke()
  c.setLineDash([])
  c.beginPath()
  for(const p of points)c.lineTo(p.x*scale,-p.z*scale)
  c.strokeStyle=lime;c.lineWidth=2.5;c.stroke()
  if(reboundTime!=null&&t>=reboundTime){
    const wall=points.find(p=>p.t===reboundTime)
    if(wall)mark(wall,4,amber)
  }
  mark(defender,6.5,blue)
  for(const leg of throws){
    if(t<leg.release)break
    c.beginPath()
    line(leg.from,t<leg.arrival?ball:leg.to)
    c.strokeStyle=blue;c.lineWidth=2.5;c.stroke()
    if(t>=leg.arrival)mark(leg.to,6.5,blue)
  }
  if(runner)mark(runner,5,amber)
  // Leave both colors visible when the tag and runner reach the same bag.
  mark(ball,runner&&runner.x===ball.x&&runner.z===ball.z?2.65:3.85,'white')
  c.restore()
}

function profile(c,points,head,height){
  const x=p=>232+.48*Math.hypot(p.x,p.z)
  const y=p=>124-p.h*height
  c.fillStyle='#ffffff38';c.fillRect(232,124,196,1)
  c.beginPath()
  for(const p of points)c.lineTo(x(p),y(p))
  c.strokeStyle=lime;c.lineWidth=2.4;c.stroke()
  dot(c,x(head),y(head),4,'white')
}

// All labels, including the relay splits, use the actual play clock.
// The condensed live clock and a full-speed replay can skip different frames.
function status(r,t){
  const {reboundTime,throws,base}=r.outfield
  if(t<r.fielding.time){
    if(reboundTime!=null&&t>=reboundTime)return 'OFF THE WALL'
    return t<r.flightTime?'BALL FLIGHT':'ON THE GRASS'
  }
  if(r.catchTime!=null)return 'CAUGHT'
  if(!throws.length||t<throws[0].release)return 'PICKUP'
  if(t>=throws.at(-1).arrival)return base===3?'AT THIRD':'AT SECOND'
  return throws.length>1&&t>=throws[0].arrival?'RELAY':'THROW'
}

export function outfieldInset(c,view,game,seconds,opacity){
  const {w,h}=view,{result:r,settings}=game
  const {position,distance,time}=r.fielding
  const {start,throws}=r.outfield
  const {points,head,height}=trace(r,seconds)
  const defender=fielderAt(r,seconds), runner=r.catchTime==null?runnerAt(r,seconds):null
  const run=Math.hypot(defender.x-start.x,defender.z-start.z)
  const fielded=seconds>=time
  const beside=w/h>=1.2
  const margin=Math.min(w,h)*.035
  const width=beside?Math.min(690,w*.44,h*.99):Math.min(540,w-2*margin)
  const k=width/448
  const left=beside?(settings.batter==='L'?margin:w-margin-width):(w-width)/2
  c.save()
  c.translate(left,h-margin-k*176)
  c.scale(k,k)
  c.globalAlpha=opacity
  c.lineJoin=c.lineCap='round'
  c.beginPath()
  if(c.roundRect)c.roundRect(0,0,448,176,16)
  else c.rect(0,0,448,176)
  c.fillStyle='#091521f5';c.fill()
  c.lineWidth=1;c.strokeStyle='#ffffff52';c.stroke()
  c.fillStyle='#ffffff26';c.fillRect(212,16,1,144)
  diamond(c,r,seconds,points,defender,runner)

  function text(label,x,y,color,align='left'){
    c.fillStyle=color
    c.textAlign=align
    c.fillText(label,x,y)
  }
  c.font='800 20px Barlow, sans-serif'
  text(status(r,seconds),232,33,lime)
  c.font='650 14px Inter, sans-serif'
  text(clock(r.catchTime!=null&&fielded?time:seconds),428,32,'white','right')
  const origin=points[0]
  const feet=fielded?distance:Math.hypot(head.x-origin.x,head.z-origin.z)
  const detail=fielded&&throws.length?' at pickup':'   ·   '+head.h.toFixed(1)+' ft high'
  const atBag=throws.length && seconds>=r.outfield.endTime
  const held=r.outfield.bases<r.outfield.base
  const runnerCall=(held?'Held at ':'Safe at ')+['','first','second','third'][r.outfield.bases]
  text(atBag?runnerCall:Math.round(feet)+' ft out'+detail,232,54,atBag?amber:'#dce5f0')
  if(fielded&&throws.length){
    function split(label,y,t){
      text(label,232,y,'#dce5f0')
      text(t<=seconds?clock(t):'—',428,y,'white','right')
    }
    split(position+' pickup',80,time)
    for(const [i,leg] of throws.entries()){
      const last=i===throws.length-1
      split(last?(r.outfield.base===3?'Third base':'Second base'):leg.position+' relay',102+i*22,leg.arrival)
    }
  }else profile(c,points,head,height)
  c.fillStyle='#ffffff26';c.fillRect(232,136,196,1)
  c.font='650 13px Inter, sans-serif'
  dot(c,237,155,5,blue)
  text(position+' run  '+Math.round(run)+' ft',248,159,blue)
  if(runner){
    dot(c,363,155,5,amber)
    text('Runner',374,159,amber)
  }
  c.restore()
}
