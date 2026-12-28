import { pitchingSole as sole } from './cleats.js'
import { groundShadow } from './groundShadow.js'
import { releasePoint as physicalRelease, RUBBER_TO_FRONT, MOUND_HEIGHT } from './physics.js'
import { Mesh,pt,add,cross,unit,sub,lerp,basis,mul,dot } from './mesh.js'
import { rotation, SPIN_UP } from './leather.js'
import { impactTime } from './box.js'
import { trackedBall } from './flight.js'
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

// The lamp bank casts up the slope. The lower sunset rays run down
// toward home and fade out on the grass beyond the mound. Directions
// match the key and rim lights in moundLight, in stadium coordinates.
function castShadow(c,p,lens){
  const parts=[
    [2.8,p.driveAnkle,p.driveKnee,p.driveHip],[2.8,p.leadAnkle,p.leadKnee,p.leadHip],
    [6.8,p.hip,p.chest],[4.2,p.chest,p.head],
    [2.15,p.wrist,p.elbow,p.shoulder,p.gloveShoulder,p.gloveElbow,p.glove]
  ]
  function cast(x,y,z,fadeAt=Infinity){
    return q=>{
      // Intersect the ray with the seven percent grade, clamping it
      // to the flat rubber and the field ten inches below the rubber.
      const t=Math.max(0,Math.max(q.y/y,Math.min((q.y+10)/y,(q.y+.07*q.z)/(y-.07*z))))
      const a=moundPoint(lens,pt(q.x+lens.side*x*t,q.y-y*t,q.z+z*t))
      a.edge=(.55+.056*y*t)*a.k
      a.faded=a.x>=fadeAt
      return a
    }
  }
  groundShadow(c,parts,cast(.60,.70,-.38),.36,'#281221',.31,lens.fast)
  if(lens.fast)return
  if(lens.night)return groundShadow(c,parts,cast(.60,.58,.55),.36,'#0b1831',.29)
  const fadeAt=lens.x+125*lens.scale
  const ink=c.createLinearGradient(lens.x,lens.y,fadeAt,lens.y)
  ink.addColorStop(0,'#0c1633')
  ink.addColorStop(.38,'#151530b5')
  ink.addColorStop(1,'#15153000')
  groundShadow(c,parts,cast(.7,.28,.66,fadeAt),.36,ink,.23)
}

const footprints=[
  [sole.heel,2.92],[sole.arch,2.96],[sole.ball,3],
  [sole.front,sole.frontDepth],[sole.tip,sole.tipDepth]
]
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
  castShadow(c,p,lens)
  for(const leg of ['drive','lead']){
    const foot=p[leg+'Ankle'],toe=p[leg+'Toe']
    const floor=-Math.max(0,foot.z)*.07
    const {x,y,k}=moundPoint(lens,pt(foot.x,floor,foot.z))
    const lift=Math.max(0,foot.y-3-floor)
    shade(x+1.3*k,y,k*8.8,k*2.1,.57-lift*.045)
    // Ground the front spikes independently of the heel as it rises.
    const up=cross(toe,p[leg+'Right'])
    for(const [along,h] of footprints){
      const point=add(add(foot,toe,along),up,-h)
      const dirt=-.07*point.z
      const gap=Math.max(0,point.y-dirt)
      const a=moundPoint(lens,pt(point.x,dirt,point.z))
      shade(a.x,a.y,k*(3.55+.42*gap),k*(.89+.31*gap),.79-gap*.17)
      if(gap<1.05){
        const edge=moundPoint(lens,point)
        shade(edge.x,edge.y-.06*k,2.52*k,.44*k,.96-.53*gap)
      }
    }
  }
}

// Pack the clay up against the studs. Displace the same small rim at
// plant and throughout the follow-through, including on replay.
function scuff(c,p,lens){
  if(p.t<p.plant||p.play)return
  const right=p.leadRight,up=cross(p.leadToe,right)
  const foot=add(add(p.leadAnkle,p.leadToe,(sole.ball+sole.front)/2),up,-2.94)
  const pressure=Math.max(0,1-Math.max(0,foot.y+.07*foot.z-1)*2)
  if(!pressure)return
  c.save()
  c.globalAlpha*=Math.min(1,24*(p.t-p.plant))*pressure
  for(let i=0;i<29;i++){
    const angle=i*2.4,across=Math.sin(angle)
    const q=add(add(foot,right,across*(2.05+.33*Math.cos(i*7))),p.leadToe,Math.cos(angle)*2.5)
    const {x,y,k}=moundPoint(lens,q)
    const h=k*(.22+.14*Math.cos(i*11))
    c.fillStyle=i%3?'#50261b':'#9d5332'
    c.fillRect(x-.32*k,y-h,.69*k,h)
    c.fillStyle=i%2?'#9a5031':'#c2774e'
    c.fillRect(x-.23*k,y-h,.37*k,h*.4)
  }
  c.restore()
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

// Before the fingers unload, the leather moves with the hand. Ease
// out of that frame over the last 9 ms and integrate a linear spin-up
// so both angle and angular speed meet the airborne cover at release.
function heldCover(p,pitch,side){
  const ref=p.releaseGrip
  const u=Math.max(0,1+p.t/SPIN_UP)
  const blend=u*u*(3-2*u)
  const along=unit(lerp(unit(sub(p.ball,p.wrist)),ref.along,blend))
  const [normal,thumb]=basis(along,lerp(p.throwPalm,ref.normal,blend))
  const angle=pitch.rpm*Math.PI/60*SPIN_UP*(u*u-1)
  return rotation(pitch,angle).map(([x,y,z])=>{
    // The renderer mirrors the whole rig for a left-handed throw.
    const axis=pt(side*x,y,z)
    const plane=add(mul(along,dot(axis,ref.along)),normal,dot(axis,ref.normal))
    return add(plane,thumb,dot(axis,ref.thumb))
  })
}

// Project the actual release through the selected camera, including a
// measured extension when available. Do not generate a practice pitch
// just to draw the player at rest.
export function pitcherFrame(view,game,now,pan=0){
  const {pitch,result,coach}=game
  const {id,hand,armSlot,stature,extension,release,releaseFit,savant,motion,mph,delivery:form,rhythm}=pitch||game.pitchOptions
  const start=release??{
    ...physicalRelease(hand,armSlot,stature,releaseFit),
    z:extension==null?54.5:RUBBER_TO_FRONT-extension
  }
  const origin=view.project(start,{release:start})
  const side=hand==='L'?-1:1
  const mound=releaseFit||savant?MOUND_HEIGHT:0
  const depth=(112+12*start.z)/stature,eye=(39-mound)/stature
  // Keep the rubber fixed. Fit the projected player between that anchor
  // and the release height so changing extension never stretches the arm.
  const rubber=view.ground-mound*view.ph/72
  const scale=stature*(view.lens?(rubber-origin.y)/(start.y+30-mound):view.ph/72)
  const offset=savant?.rubber??releaseFit?.rubber??0
  const x=view.w/2-side*offset*scale/stature
  const aim=pt((origin.x-x)*side/scale,(rubber-origin.y)/scale,0)
  const t=pitch?game.t:-Infinity
  let velocity
  if(pitch&&t>-.061&&t<.125){
    // Undo the perspective contribution before driving the hand in 3D.
    const pos=pitch.position(.001)
    const next=view.project(pos,pitch)
    const vz=(start.z-pos.z)*12000/stature
    velocity=pt((next.x-origin.x)*side*1000/scale-aim.x*vz/depth,
      (origin.y-next.y)*1000/scale+(eye-aim.y)*vz/depth,vz)
    // Movement along this ray leaves the projected release tangent fixed.
    velocity.ray=pt(-aim.x/depth,(eye-aim.y)/depth,1)
  }
  const follow=result?.distance>90||result?.infieldEnd!=null
  const impact=!motion&&result?.fair&&follow&&result.flight?impactTime(pitch):null
  const tracking=impact!=null&&impact<.94?{
    side:result.sprayAngle<0?side:-side,
    impact,since:t-impact,
    returning:game.resetAt!=null?t-game.resetAt:0
  }:null
  if(tracking){
    // The flight uses plate-relative inches in X/Y and feet in Z. The
    // unmirrored rig looks toward +Z, with the rubber at the origin.
    const ball=trackedBall(game)
    tracking.ball=pt((side*ball.x+offset)/stature,(ball.y+30-mound)/stature,
      (RUBBER_TO_FRONT-ball.z)*12/stature)
  }
  const grip=id==='knuckleball'||(motion==='rivera'&&id==='cutter')?id:null
  const armRate=mph==null?undefined:armRateFor(mph,stature)
  // Only slow the walk back uphill. The ball, swing and next pitch
  // stay on their original clocks. A live play has its own return.
  const walk=tracking?0:Math.max(0,t-.94)
  const pose=t-.5*(walk-.08*(1-Math.exp(-walk/.08)))
  const p=delivery(pose,{armSlot,motion,form,rhythm,grip,armRate,idle:now/1000,coach,radius:origin.r/scale,aim,velocity,tracking})
  if(p.releaseGrip&&pitch?.rpm!=null){
    p.cover=heldCover(p,pitch,side)
    if(p.gripLag&&t>-SPIN_UP){
      // During seam spin-up let the ball settle up to 0.4 in deeper
      // into the grip. tanh has unit slope at release, restoring the
      // launch tangent without lengthening the arm or shifting the
      // plate view. Recompute the sight line at the moving hand.
      const u=1+t/SPIN_UP
      const roll=-.4*Math.tanh(p.gripLag/.4)*u*u*(3-2*u)
      const q=p.ball,d=depth+p.releaseZ-q.z
      p.heldCenter=add(q,pt(-q.x/d,(eye-q.y)/d,1),roll)
    }
  }
  if(pitch&&t>=0&&t<.035&&!grip){
    const pos=pitch.position(t)
    p.departing=pt(aim.x+(pos.x-start.x)*side/stature,aim.y+(pos.y-start.y)/stature,
      p.releaseZ+(start.z-pos.z)*12/stature)
  }
  p.handDetail=!grip&&origin.r>=8
  const lens={x:x-pan,y:rubber,scale,side,depth,eye,releaseZ:p.releaseZ,dpi:view.dpi,
    night:game.settings?.lights==='Floodlights',fast:!!game.fast}
  return {p,lens,aim}
}

let mesh
export function drawPitcher(c,view,game,now,pan){
  const {p,lens,aim}=pitcherFrame(view,game,now,pan)
  shadows(c,p,lens)
  if(!view.drawFollow?.(c,p,lens,aim,game.pitch)){
    mesh??=new Mesh()
    renderMound(c,buildPitcher(mesh,p),lens)
  }
  scuff(c,p,lens)
  clay(c,p,lens)
}
