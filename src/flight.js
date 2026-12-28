import { contactInset, traceField } from './contactInset.js'
import { plateScale } from './swing.js'
import { FRONT, G, ZONE_HEIGHT, groundSpeed } from './aero.js'
import { fielders } from './infield.js'
import { impactTime } from './box.js'
import { playPosition } from './battedFlight.js'
import { outfieldInset } from './outfieldInset.js'
import { fielderAt, throwAt } from './outfield.js'
import { drawOutfielder } from './outfielder.js'

// Samples from the same physics integration are used for the sky, inset and
// scoring. In particular, do not project a non-clearing ball through the wall.
export const offWall=r=>r.wallTime!=null&&!r.clearsWall
export const caught=r=>r.wallTime==null && (r.outcome==='Flyout'||r.outcome==='Lineout'||r.outcome==='Popout')
// The scoring model measures projected carry to the turf. Only the visible
// flight ends at the fielder's glove, even on a rising liner.
const catches=new WeakMap()
export function flightEnd(r){
  if(r.catchTime!=null)return r.catchTime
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
export const distanceLabel=r=>offWall(r)?'To wall':caught(r)||!r.fair?'Proj. carry':'Carry'
export const playDistance=r=>offWall(r)?Math.round(r.wallDistance):r.distance
// In a foul replay, stretch the first 150 ms after contact to 600 ms,
// then ease the hitter, ball and bounce back to the natural clock together.
export function foulReplaySeconds(elapsed){
  const ramp=clamp(elapsed-.6,.32)
  return .25*elapsed+.75*(ramp*ramp/.64+Math.max(0,elapsed-.92))
}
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

// Keep the original airborne timing. After a bounce or a carom, continue
// the same play through the return throw. Replays use regulation seconds.
export function playClock(r,elapsed,replay){
  const flight=flightClock(r,elapsed,replay)
  if(!r.outfield||!flight.finished)return flight
  const end=r.outfield.endTime
  const airborne=replay?flight.time:Math.min(2.55,flight.time)
  const time=flight.time+Math.max(0,elapsed-airborne)*(replay?1:1.8)
  return {time:Math.min(end,time),finished:time>=end}
}
export function sprayLabel(angle){
  const degrees=Math.abs(angle)
  if(degrees<.5)return 'Center'
  if(degrees>=179.5)return 'Straight back'
  const side=angle<0?'left':'right'
  // Do not print a rounded 45° on a ball that just missed the line.
  if(Math.abs(degrees-45)<.05&&degrees!==45){
    return (degrees>45?'>45° ':'<45° ')+side
  }
  return Number(degrees.toFixed(1))+'° '+side
}
// New calls use the two lines that meet at the *back* point of home.
// Older recordings measured both directions from the contact itself.
export function fieldOffset(result,p,origin){
  return result.fieldAngle==null
    ? {across:(p.x-origin.x)/12,forward:p.z-origin.z}
    : {across:p.x/12,forward:p.z+FRONT}
}
export function directionLabel(result){
  const {sprayAngle:start,fieldAngle:end}=result
  if(end==null)return sprayLabel(start)
  const turn=Math.abs(((end-start+540)%360)-180)
  if(turn<1&&((Math.abs(start)<=45)===result.fair))return sprayLabel(start)
  function short(angle){
    const a=Math.abs(angle)
    if(a<.05)return '0°'
    const value=Math.abs(a-45)<.05&&a!==45?(a>45?'>45':'<45'):Number(a.toFixed(1))
    return value+'°'+(angle<0?'L':'R')
  }
  return short(start)+' → '+short(end)
}
const clamp=(x,hi=1)=>Math.min(hi,Math.max(0,x))
const lerp=(x,y,k)=>x+(y-x)*k

// A batted ball can leave through either sideline or come straight back.
// Project nearby deflections by signed depth. Only use the wider field
// framing for forward drives, where the entire path is in front of us.
const fields=[new WeakMap(),new WeakMap()]
export const grounder=r=>!!r.roll||r.launchAngle<10&&r.distance<160&&!caught(r)
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
// Half-width of the painted fair wedge as a fraction of the panorama.
const chalkAtHome=.5-(.987-.563)/1.055, chalkSlope=.482/1.055
function flightFrame(result,behind){
  const cache=fields[behind?1:0]
  if(cache.has(result))return cache.get(result)
  const end=result.wallTime??flightEnd(result)
  const start=result.flight(0), finish=result.flight(end)
  const distance=p=>Math.hypot((p.x-start.x)/12,p.z-start.z)
  const finishZ=finish.z-start.z
  const range=Math.max(.0001,distance(finish))
  const degrees=Math.abs(result.sprayAngle)
  const angle=(result.rollAngle??result.sprayAngle)*Math.PI/180
  const wallDepth=(result.wallDistance??330)*Math.cos((result.fieldAngle??result.sprayAngle)*Math.PI/180)
  const camera=(behind?112/12:4.5)+start.z
  const startFt=Math.max(.01,(start.y+30)/12), endFt=(finish.y+30)/12
  const low=grounder(result)||result.infieldEnd!=null
  const close=low?1:smooth((degrees-48)/30)
  const direct=low?1:smooth((degrees-70)/16)
  const depth=lerp(8,camera,close)
  let fieldScale=(1+depth/Math.max(wallDepth,200))/(Math.max(0,finishZ)+depth)
  // The same perspective drives the ball, its shadow and the pan. The
  // normalization cancels out for a side shot, even at exactly 90°.
  function lens(u,z){
    const wide=lerp(1.15/(1+.15*u),(range+112/12)/(range*u+112/12),.37)
    const local=(Math.max(0,finishZ)+camera)/Math.max(.08*camera,camera+z)
    return lerp(wide,local,close)
  }
  // Fit a forward arc using the simulated height above its chord.
  // A pop-up over the plate needs a different scale from a distant fly.
  let peak=0,spread=0
  if(direct<1)for(let i=1;i<=40;i++){
    const p=result.flight(i*end/40)
    const u=distance(p)/range
    const perspective=lens(u,p.z-start.z)
    peak=Math.max(peak,((p.y+30)/12-lerp(startFt,endFt,u))*perspective)
    spread=Math.max(spread,Math.abs(p.x-start.x)/12*perspective)
  }
  // A slice may be widest before landing. Fit the whole arc once, with
  // one scale for both field axes, so the camera never abruptly pans
  // or straightens out the bend as the ball approaches a line.
  let fit=fieldScale
  if(result.roll&&degrees<70){
    // Keep a bounding ball in view through the decision at first or third.
    const last=result.roll(result.rollTime??.46)
    const z=last.z-start.z
    const side=Math.abs(last.x/12)
    if(z>0&&side>0){
      const width=.47*(last.z+FRONT)/side
      const limit=Math.max(.39,(width-chalkAtHome)/chalkSlope)
      fit=Math.min(fieldScale,limit/(z*lens(1,z)))
    }
  }else if(result.fieldAngle!=null&&!low&&spread>0){
    fit=Math.min(fieldScale,.44/(.566*spread))
  }
  fieldScale=lerp(fit,fieldScale,smooth((degrees-55)/15))
  const dt=Math.min(.012,end)
  const fallSpeed=low?(result.flight(end-dt).y-finish.y)/(12*dt):0
  const frame={range,fieldScale,startFt,endFt,peak,lens,start,finishZ,close,direct,low,camera,
    across:Math.sin(angle),along:Math.cos(angle),rebound:Math.min(7,fallSpeed*.32)}
  cache.set(result,frame)
  return frame
}

export function flightPoint(view, pitch, result, t){
  const end=flightEnd(result)
  if(result.outfield&&!result.roll&&t>end){
    const seconds=Math.min(t,result.fielding.time)
    if(seconds>end){
      const q=playPosition(result,seconds)
      return fieldPoint(view,result,{x:q.x/12,z:q.z+FRONT},(q.y+ZONE_HEIGHT)/12,seconds)
    }
  }
  const {w,h,scale,center}=view
  const {range,fieldScale,startFt,endFt,peak,lens,start:origin,finishZ,close,direct,low,camera,
    across,along,rebound}=flightFrame(result,view.behind)
  // Keep moving after a chop. Carry still ends at the first bounce.
  const roll=grounder(result)?clamp(t-end,result.rollTime??.46):0
  const p=playPosition(result,Math.min(t,end)+roll)
  const run=roll&&!result.roll?roll*(groundSpeed(result.exitMph,result.launchAngle)-3*roll):0
  const high=run?roll*Math.max(0,rebound-16.087*roll):Math.max(0,(p.y+30)/12)
  const sideways=(p.x-origin.x)/12+run*across
  const z=p.z-origin.z+run*along
  const field=fieldOffset(result,p,origin)
  field.across+=run*across
  field.forward+=run*along
  const d=Math.hypot(sideways,z)
  const u=d/range
  const plate=h*(w/h<.95?.893:.987)
  const span=Math.max(w,h*1.58)
  const impact=origin.z?view.project(origin,pitch):null
  const startY=impact?.y??center.y-scale*origin.y
  const zoom=camera/Math.max(.08*camera,camera+z)
  // Use one projection for both axes and the ball's ground shadow. The
  // chalk stays at 45 degrees. A shot past the camera never wraps around.
  const perspective=lens(u,z)
  const k=u*perspective
  const factor=fieldScale*perspective
  const depth=z*factor
  const ground=plate-h*.482*depth
  // The actual chalk meets the batter's box at (274,568) and the left
  // border at (0,405) on the 1280×720 park. Blend from the contact lens
  // to that line by the time a roller leaves the box. The shadow and
  // the ball share this correction on both sides of the diamond.
  const track=result.fieldAngle!=null
    ? smooth(depth/(low?.39:.8))*smooth(field.forward/6)
    : low?smooth(depth/.39):0
  const halfWidth=chalkAtHome+chalkSlope*depth
  const chalk=field.across*halfWidth/Math.max(field.forward,.001)
  const lateral=lerp(sideways*factor*.566,chalk,track)
  const follow=low?1:clamp(end/1.2)
  const pan=(span-w)*Math.max(-.5,Math.min(.5,lateral))*follow
  const startX=impact?impact.x-center.x:scale*origin.x
  const x=center.x+startX*lerp(1-k,zoom,close)*(1-track)+span*lateral-pan

  const start=impact?.r??plateScale(view)*1.45
  const minimum=Math.min(start,Math.max(2.2,h*.0035))
  const size=lerp(camera/(camera+d),zoom,close)
  const r=Math.hypot(minimum,Math.sqrt(start**2-minimum**2)*size)
  // Project the contact height and the dirt at the same depth. This keeps
  // the first frame on the barrel and the bottom of the ball on the dirt.
  const local=ground-r-(plate-startY-start)*zoom*high/startFt
  let y=local
  if(direct<1){
    const wallScale=h*.025/8
    const groundEnd=plate-h*.482*finishZ*fieldScale
    const endY=groundEnd-endFt*wallScale
    const clearance=Math.min(startY,endY)-h*.15
    const vertical=Math.max(wallScale,(plate-startY)/startFt*camera/(camera+finishZ))
    const arcScale=Math.min(vertical,Math.max(0,clearance)/Math.max(1,peak))
    const rise=(high-lerp(startFt,endFt,u))*perspective
    const field=lerp(startY,endY,k)-rise*arcScale
    y=lerp(field,local,direct)
  }
  // Fade the physical contact-plane shadow into the park's painted dirt.
  const shadow=view.lens?lerp(impact?.ground??center.y+30*scale,ground,smooth(d/8)):ground
  return {x,y,r,d,high,...field,ground:shadow,pan,seconds:Math.min(t,end)+roll,behindCamera:z<=-.92*camera}
}

function displayTime(game){
  const {result:r,flightTime}=game
  if(r.outfield)return flightTime
  if(game.runPlay?.endTime&&grounder(r))return game.runTime
  if(grounder(r)&&flightTime>=flightEnd(r))return Math.max(flightTime,game.t-impactTime(game.pitch))
  return flightTime
}

export function trackedBall(game){
  const t=displayTime(game)??game.t-impactTime(game.pitch)
  const ball=game.result.outfield&&throwAt(game.result,t)
  if(ball)return {x:ball.x*12,y:throwHeight(game.result,t)*12-ZONE_HEIGHT,z:ball.z-FRONT}
  return playPosition(game.result,t)
}

export function fieldPan(view,game){
  const {pitch,result,resetAt,t}=game
  if(!result?.contact || view.w>=view.h*1.58)return 0
  const reset=resetAt==null?0:clamp((t-resetAt)/.42)
  if(reset===1)return 0
  const time=displayTime(game)
  const ball=result.outfield&&throwAt(result,time)
  const frame=ball?fieldPoint(view,result,ball,0,time)
    :flightPoint(view,pitch,result,result.outfield?time:Math.min(time,result.wallTime??Infinity))
  return frame.pan*(1-reset*reset*(3-2*reset))
}

// Continue on the same ground plane at the end of the camera's flight
// arc. Perspective depends on field depth, even if the ball reverses.
function fieldPoint(view,result,q,high,seconds){
  const {w,h,center}=view, span=Math.max(w,1.58*h)
  const {start,finishZ,fieldScale,camera,direct}=flightFrame(result,view.behind)
  const z=q.z-FRONT-start.z, side=q.x-start.x/12
  const perspective=(finishZ+camera)/(z+camera)
  // Ease the return throw back to the painted bags. The flight lens
  // alone would put third base past the left edge of the panorama.
  const radius=Math.hypot(q.x,q.z)
  const nearBase=smooth((160-radius)/70)
  const depth=lerp(z*fieldScale*perspective,(.987-.546)/.482,nearBase)
  const track=smooth(depth/(direct?.39:.8))
  const width=lerp(chalkAtHome+chalkSlope*depth,.49,nearBase)
  const lateral=lerp(side*fieldScale*perspective*.566,q.z?width*q.x/q.z:0,track)
  const pan=(span-w)*clamp(lateral+.5)-(span-w)/2
  const ground=h*((w/h<.95?.893:.987)-.482*depth)
  const scale=h*.025/8*Math.min(2.6,(result.wallDistance+camera)/(radius+camera))
  const r=Math.max(2.2,h*.0035)
  return {x:center.x+span*lateral-pan,y:ground-r*direct-high*scale,r,high,ground,pan,scale,
    d:Math.hypot(side,z),across:q.x,forward:q.z,seconds}
}

function throwHeight(result,t){
  const {throws}=result.outfield
  if(t<throws[0].release){
    const pickup=result.fielding.time
    const high=(playPosition(result,pickup).y+ZONE_HEIGHT)/12
    return lerp(high,5,smooth((t-pickup)/(throws[0].release-pickup)))
  }
  const leg=throws.find(l=>t>=l.release&&t<=l.arrival)
  return leg?5+G/2*(t-leg.release)*(leg.arrival-t):5
}

export function drawDefense(c,view,game,pan){
  const {result:r,flightTime:t}=game
  if(!r?.outfield||game.resolved||t<=.12)return
  const {start,glove,throws}=r.outfield
  function player(from,to,pos,arrival,high,next,side){
    const at=fieldPoint(view,r,pos,0,t)
    const reach=smooth(1+(t-arrival)/.35)*(1-smooth((t-arrival)/.38))
    const run=Math.hypot(pos.x-from.x,pos.z-from.z)
    const remaining=Math.hypot(pos.x-to.x,pos.z-to.z)
    drawOutfielder(c,{x:at.x+at.pan-pan-2*side*at.scale*reach,y:at.ground,
      scale:at.scale,run,speed:clamp(Math.min(run,remaining)/5),side,reach,high,
      throwing:next?t-next.release:null,night:game.settings.lights==='Floodlights'})
  }
  c.save()
  c.globalAlpha=clamp((t-.12)/.25)
  const high=(playPosition(r,r.fielding.time).y+ZONE_HEIGHT)/12
  player(start,glove,fielderAt(r,t),r.fielding.time,high,throws[0],glove.x<start.x?-1:1)
  // The cutoff and covering infielder move into line before the throw.
  for(const [i,leg] of throws.entries()){
    if(leg.position==='C')continue // The catcher is behind the camera.
    const from=fielders.find(f=>f.position===leg.position)
    const {to,arrival}=leg
    const d=Math.hypot(to.x-from.x,to.z-from.z)
    const u=clamp((t-.4)/Math.min(arrival-.55,d/21))
    const pos={x:lerp(from.x,to.x,u),z:lerp(from.z,to.z,u)}
    const facing=u<1||leg.position==='3B'?to.x-from.x:leg.from.x-to.x
    player(from,to,pos,arrival,5,throws[i+1],facing<0?-1:1)
  }
  c.restore()
}

function tracer(c,point,elapsed,trail,fair){
  const duration=Math.min(elapsed,fair?.29:.15)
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
    // Limit the tail in screen space too. A nick coming toward the lens
    // should not draw a stripe all the way across the field.
    let prev=head,length=0
    const limit=Math.max(90,head.r*6)
    for(let j=1;j<=24;j++){
      const next=point(elapsed-duration*j/24)
      length+=Math.hypot(next.x-prev.x,next.y-prev.y)
      if(length>=limit)break
      const fade=(1-j/25)*(1-length/limit)
      c.beginPath()
      c.moveTo(prev.x,prev.y);c.lineTo(next.x,next.y)
      c.globalAlpha=fade*clamp(elapsed*14)
      c.strokeStyle='#12213188';c.lineWidth=4;c.stroke()
      c.strokeStyle=fair?'#dbfca0':'#ffda9d';c.lineWidth=1+fade*2;c.stroke()
      prev=next
    }
    // The ring only helps once the ball has receded into the field.
    c.globalAlpha=clamp((elapsed-.09)*5)*clamp((7-head.r)/3)
    c.beginPath()
    c.arc(head.x,head.y,head.r+4,0,Math.PI*2)
    c.lineWidth=1.6
    c.shadowColor='#071004';c.shadowBlur=4
    c.strokeStyle=fair?'#ccff41':'#ffc16d';c.stroke()
  }
  c.restore()
}

// A fixed overhead diamond keeps the foul lines and landing direction
// visible when a pulled or sliced ball leaves the batter's field of view.
function overhead(c,result,points){
  const color=result.fair?'#c0fa37':'#ffbd62'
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
  traceField(c,points,57/Math.max(150,result.distance+4),color)
  c.textAlign='center';c.fillStyle=color
  c.font='700 12px Inter, sans-serif'
  c.fillText(directionLabel(result),0,20,130)
  c.restore()
}

function inset(c,view,result,elapsed,point,opacity,settings){
  const {w,h}=view
  // Leave the hips, pivot foot and front leg visible during the finish.
  // A low grounder or a foul has a separate inset opposite the ball.
  const beside=settings?.camera==='Plate'&&settings.bat&&w>=950&&w/h>=1.2
  const width=Math.min(w*(beside?.405:.94),h*.938,690)
  const k=width/500
  const margin=Math.min(w*.025,h*.036)
  const left=beside?(settings.batter==='L'?margin:w-width-margin):(w-width)*.5
  const top=beside?h-margin-127*k:h*(w/h<.95?.65:.735)
  const end=flightEnd(result)
  const wall=result.wallCarry??result.wallDistance
  const showWall=result.fair&&wall!=null&&result.distance>wall*.66
  const span=Math.max(60,result.distance,showWall?wall+20:0)
  const peak=Math.max(15, ...Array.from({length:17},(_,j)=>point(end*j/16).high))
  const x=d=>20+321*d/span
  const y=height=>102-62*height/peak
  const points=Array.from({length:61},(_,i)=>point(elapsed*i/60))
  const current=points.at(-1)
  c.save()
  c.translate(left,top)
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
  overhead(c,result,points)
  c.font='600 11px Inter, sans-serif'
  c.textAlign='left';c.fillStyle='#bfc6d4'
  c.fillText('Home',20,118)
  if(showWall){
    const at=x(wall)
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
  for(const p of points)c.lineTo(x(p.d),y(p.high))
  c.strokeStyle=result.fair?'#c0fa37':'#ffbd62';c.lineWidth=2.25;c.stroke()
  c.beginPath();c.arc(x(current.d),y(current.high),4.75,0,Math.PI*2)
  c.fillStyle='#ffffff';c.fill()
  c.restore()
}

// A chopped ball kicks up loose dirt at the first bounce, with the
// particles anchored to the turf rather than following the ball.
function kickDirt(c,impact,age,side){
  const size=impact.r
  c.save()
  c.translate(impact.x,impact.ground)
  c.scale(size,size)
  const fade=clamp(age/.024)*(1-age/.26)**2
  const haze=c.createRadialGradient(0,0,0,0,0,2+age*14)
  haze.addColorStop(0,'#deb0828a');haze.addColorStop(1,'#d2915600')
  c.globalAlpha=fade
  c.save()
  c.translate(side*age*10,-age*4)
  c.scale(1,.48)
  c.fillStyle=haze;c.fillRect(-6,-6,12,12)
  c.restore()
  for(let i=1;i<=16;i++){
    const y=age*(12+11*Math.sin(i*7)-124*age)
    if(y<=0)continue
    const x=age*(side*13+22*Math.sin(i*2.4))
    c.fillStyle=i%3?'#6a331f':'#f2bb81'
    c.fillRect(x,-y,.15+(i%4)*.04,.18)
  }
  c.restore()
}

export function drawFlight(c,view,game){
  const {result,pitch,flightTime,settings}=game
  if(game.runPlay&&!result.outfield&&game.runTime>(result.fielding?.time??result.catchTime))return null
  if(result.outfield&&flightTime>result.fielding.time){
    const leg=result.outfield.throws.find(l=>flightTime>=l.release&&flightTime<l.arrival)
    if(!leg)return null
    const point=t=>fieldPoint(view,result,throwAt(result,t),throwHeight(result,t),t)
    tracer(c,dt=>point(leg.release+dt),flightTime-leg.release,settings.trail,true)
    return point(flightTime)
  }
  const point=t=>flightPoint(view,pitch,result,t)
  const seconds=displayTime(game)
  const p=point(seconds)
  if(flightTime===0)return p
  if((result.clearsWall&&flightTime>result.wallTime)||p.behindCamera)return null
  const age=seconds-flightEnd(result)
  if(grounder(result)&&age>0&&age<.26&&result.distance<9){
    kickDirt(c,point(flightEnd(result)),age,Math.sign(result.sprayAngle))
  }
  const pad=p.r+16
  if(p.x < -pad||p.x>view.w+pad||p.y < -pad||p.y>view.h+pad)return null
  c.save()
  c.globalAlpha=clamp(flightTime*26)*(.14+.72/(1+p.high*.82))
  if(p.high<4){
    c.shadowColor='#180e0caa'
    c.shadowBlur=p.r*(.55+.35*p.high)
  }
  c.beginPath()
  c.ellipse(p.x,p.ground,p.r*1.55,p.r*.50,0,0,Math.PI*2)
  c.fillStyle='#08090c';c.fill()
  c.restore()
  tracer(c,point,seconds,settings.trail,result.fair)
  return p
}

export function drawFlightChart(c,view,game){
  const {result,pitch,flightTime}=game
  if(flightTime<=0)return
  const point=t=>flightPoint(view,pitch,result,t)
  const elapsed=game.t-impactTime(pitch)
  if(result.outfield){
    const opacity=clamp((elapsed-.16)/.13)
    if(opacity>0)outfieldInset(c,view,game,flightTime,opacity)
    return
  }
  const end=flightEnd(result)
  if(!result.fair||grounder(result)||result.infieldEnd!=null){
    const opacity=clamp((elapsed-.16)/.13)
    const stop=end+(grounder(result)?(result.rollTime??.46):0)
    if(opacity>0)contactInset(c,view,result,Math.min(stop,displayTime(game)),point,
      stop,opacity,directionLabel(result))
    return
  }
  const t=clamp(flightTime,end)
  const opacity=clamp(Math.max((elapsed-.26)/.14,(t/end-.44)/.34))
  if(opacity>0)inset(c,view,result,t,point,opacity,game.settings)
}
