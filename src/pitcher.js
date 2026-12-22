import { releasePoint as physicalRelease, BALL_RADIUS, RUBBER_TO_FRONT, MOUND_HEIGHT } from './physics.js'
import { Mesh,pt,add,cross } from './mesh.js'
import { impactTime } from './box.js'
import { armRateFor, delivery } from './delivery.js'
import { sculptUniform } from './moundUniform.js'
import { sculptLower } from './moundLegs.js'
import { sculptArms } from './moundArms.js'
import { renderMound } from './moundLight.js'

export function releasePoint(leftHanded=false,armSlot=55){
  const {x,y}=physicalRelease(leftHanded?'L':'R',armSlot)
  return {x:x/72,y:-(y+30)/72}
}

export function buildPitcher(m,p){
  m.clear()
  sculptLower(m,p)
  sculptUniform(m,p)
  sculptArms(m,p)
  return m
}

export function moundPoint({x,y,depth,releaseZ,scale,side,eye},p){
  const k=scale*depth/(depth+releaseZ-p.z)
  return {x:x+side*p.x*k,y:y-eye*scale+(eye-p.y)*k,k}
}

function shadows(c,p,lens){
  function shade(x,y,w,h,opacity){
    if(opacity<=0)return
    c.save()
    c.translate(x,y)
    c.scale(w,h)
    const g=c.createRadialGradient(0,0,0,0,0,1)
    g.addColorStop(0,'#1f0c14')
    g.addColorStop(.4,'#25101a9f')
    g.addColorStop(1,'#25101a00')
    c.globalAlpha*=opacity
    c.fillStyle=g
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  const base=moundPoint(lens,pt(p.hip.x,-p.hip.z*.07,p.hip.z))
  shade(base.x+base.k*16,base.y,base.k*39,base.k*3.4,.55)
  for(const leg of ['drive','lead']){
    const foot=p[leg+'Ankle'],toe=p[leg+'Toe']
    const floor=-Math.max(0,foot.z)*.07
    const {x,y,k}=moundPoint(lens,pt(foot.x,floor,foot.z))
    const lift=Math.max(0,foot.y-3-floor)
    shade(x+3*k,y,k*12,k*2.6,.86-lift*.045)
    // Ground the front spikes independently of the heel as it rises.
    const up=cross(toe,p[leg+'Right'])
    for(const [along,h] of [[-1,3],[3,2.9],[8.12,2.8],[9.35,1.67]]){
      const sole=add(add(foot,toe,along),up,-h)
      const dirt=-.07*sole.z
      const gap=Math.max(0,sole.y-dirt)
      const a=moundPoint(lens,pt(sole.x,dirt,sole.z))
      shade(a.x,a.y,k*(4+.42*gap),k*(1+.31*gap),.86-gap*.16)
    }
  }
}

// Deterministic flecks of clay come off the planted cleat and dragging
// toe. Vertical motion uses inches per second and the replay clock.
function clay(c,p,lens){
  if(p.t<p.plant||p.t>.21)return
  c.save()
  for(let i=0;i<32;i++){
    const rear=i>=16,u=(i%16)/16
    const t=p.t-(rear?p.plant*(1-u):p.plant+.017*u)
    const height=t*(23+17*Math.sin(i*17)-193*t)
    if(t<=0||height<=0)continue
    // Use fixed points along the scrape so airborne grains stay behind
    // when the leg kicks up. The far end is the toe at ball release.
    const x=rear?p.dragEnd.x:p.leadAnkle.x
    const z=rear?p.dragEnd.z*(.25+.75*u):p.leadAnkle.z+4
    const a=moundPoint(lens,pt(x+(1.5+28*t)*Math.cos(i*2.4),
      height-.07*z,z+(2+18*t)*Math.sin(i*2.4)))
    const size=a.k*(.08+.11*u)
    c.globalAlpha=Math.min(.76,height*.87)
    c.fillStyle=i%3?'#bb794c':'#5d3023'
    c.fillRect(a.x-size,a.y-size,size*2,size*1.6)
  }
  c.restore()
}

// Project the actual release through the selected camera, including a
// measured extension when available. Do not generate a practice pitch
// just to draw the player at rest.
export function pitcherFrame(view,game,now,pan=0){
  const {pitch,result,coach}=game
  const {id,hand,armSlot,stature,extension,release,releaseFit,savant,motion,mph}=pitch||game.pitchOptions
  const start=release??{
    ...physicalRelease(hand,armSlot,stature,releaseFit),
    z:extension==null?54.5:RUBBER_TO_FRONT-extension
  }
  const origin=view.project(start,{release:start})
  const side=hand==='L'?-1:1
  const mound=releaseFit||savant?MOUND_HEIGHT:0
  const depth=(112+12*start.z)/stature,eye=(39-mound)/stature
  const scale=stature*(view.lens?origin.r/BALL_RADIUS:view.ph/72)
  const offset=savant?.rubber??0
  const x=view.w/2-side*offset*scale/stature
  const rubber=origin.ground-mound*scale/stature
  const aim=pt((origin.x-x)*side/scale,(rubber-origin.y)/scale,0)
  const t=pitch?game.t:-Infinity
  let velocity
  if(pitch&&Math.abs(t)<.03){
    // Undo the perspective contribution before driving the hand in 3D.
    const pos=pitch.position(.001)
    const next=view.project(pos,pitch)
    const vz=(start.z-pos.z)*12000/stature
    velocity=pt((next.x-origin.x)*side*1000/scale-aim.x*vz/depth,
      (origin.y-next.y)*1000/scale+(eye-aim.y)*vz/depth,vz)
  }
  const impact=result?.fair&&result.distance>90?impactTime(pitch):null
  const tracking=impact!=null?{
    side:result.sprayAngle<0?side:-side,
    impact,since:t-impact,
    returning:game.resetAt!=null?t-game.resetAt:0
  }:null
  if(tracking&&!motion&&!coach&&result.flight){
    // The flight uses plate-relative inches in X/Y and feet in Z. The
    // unmirrored rig looks toward +Z, with the rubber at the origin.
    const ball=result.flight(game.flightTime??tracking.since)
    tracking.ball=pt((side*ball.x+offset)/stature,(ball.y+30-mound)/stature,
      (RUBBER_TO_FRONT-ball.z)*12/stature)
  }
  const grip=id==='knuckleball'||(motion==='rivera'&&id==='cutter')?id:null
  const armRate=mph==null?undefined:armRateFor(mph,stature)
  const p=delivery(t,{armSlot,motion,grip,armRate,idle:now/1000,coach,radius:origin.r/scale,aim,velocity,tracking})
  const lens={x:x-pan,y:rubber,scale,side,depth,eye,releaseZ:p.releaseZ}
  return {p,lens,aim}
}

let mesh
export function drawPitcher(c,view,game,now,pan){
  const {p,lens,aim}=pitcherFrame(view,game,now,pan)
  shadows(c,p,lens)
  if(!view.drawFollow?.(c,p,lens,aim)){
    mesh??=new Mesh()
    renderMound(c,buildPitcher(mesh,p),lens)
  }
  clay(c,p,lens)
}
