// Move the ball through a sequence of short, nearly linear sweeps in
// the rotating bat frame. This clock is independent of animation frames.
import { barrelPath, MPH, SWEEP_WINDOW } from './barrelPath.js'
import { BALL_RADIUS } from './physics.js'
import { add, cross, dot, length, mul, pt, sub, unit } from './mesh.js'
import { resolveImpact } from './impact.js'

const inches=p=>pt(p.x,p.y,p.z*12)
// 3.2 kHz keeps rotation below one degree per segment even at 90 mph.
const step=1/3200
function frame(bat){
  const {dir}=bat
  const z=unit(pt(-dir.z,0,dir.x))
  const y=cross(z,dir)
  return {
    local:p=>{
      const v=sub(p,bat.knob)
      return pt(dot(v,dir),dot(v,y),dot(v,z))
    },
    world:v=>add(add(mul(dir,v.x),y,v.y),z,v.z),
  }
}
function pitchSpin(pitch){
  const a=pitch.effectiveAxis*Math.PI/180, e=pitch.efficiency
  return mul(pt(e*Math.cos(a),-e*Math.sin(a),(pitch.hand==='L'?1:-1)*Math.sqrt(1-e*e)),pitch.rpm)
}
function impactAt(time,hit,pitch,batAt){
  const bat=batAt(time), normal=unit(frame(bat).world(hit.normal))
  const origin=pitch.position(time)
  const surface=add(inches(origin),normal,-BALL_RADIUS)
  const along=Math.min(33,Math.max(0,dot(sub(surface,bat.knob),bat.dir)))
  // Differentiate the actual ball and wood paths, including the velocity
  // of the surface around the shaft. No velocity is inferred from FPS.
  const h=.00005, rate=1/(2*h*MPH)
  const incoming=mul(sub(inches(pitch.position(time+h)),inches(pitch.position(time-h))),rate)
  const before=batAt(time-h), after=batAt(time+h)
  const angular=cross(bat.dir,mul(sub(after.dir,before.dir),rate))
  const barrel=add(mul(sub(after.knob,before.knob),rate),cross(angular,sub(surface,bat.knob)))
  const response=resolveImpact({incoming,barrel,normal,along,spin:pitchSpin(pitch)})
  if(!response)return null
  return {...response,time,origin,along,batSpeed:length(barrel),normal}
}

// A box around the whole profile, expanded by one baseball radius.
// Pad coarse segments for curvature, then cast at full resolution.
function nearBat(a,b,pad){
  const r=2.8+pad
  return Math.max(a.x,b.x)>=-1.5-pad&&Math.min(a.x,b.x)<=34.5+pad&&
    Math.min(a.y,b.y)<=r&&Math.max(a.y,b.y)>=-r&&
    Math.min(a.z,b.z)<=r&&Math.max(a.z,b.z)>=-r
}

export function sweepContact(pitch,swing,castBarrel){
  const begin=Math.max(0,swing.time-SWEEP_WINDOW)
  const end=Math.min(pitch.catchTime,swing.time+SWEEP_WINDOW)
  if(end<=begin)return null
  const batAt=barrelPath(pitch,{...swing,impact:null})
  const local=t=>frame(batAt(t)).local(inches(pitch.position(t)))
  // Skip distant parts of the pitch eight segments at a time. At the
  // fastest supported swing the bat turns < 7.4° in 2.5 ms. The extra
  // inch covers the curved path between these coarse samples.
  let start=local(begin)
  for(let t=begin;t<end;){
    const stop=Math.min(t+8*step,end)
    const finish=local(stop)
    if(nearBat(start,finish,1)){
      let a=start
      for(let i=0;i<8;i++){
        const t0=t+i*step, t1=Math.min(stop,t+(i+1)*step)
        const b=t1===stop?finish:local(t1)
        const hit=nearBat(a,b,0)&&castBarrel(a,b)
        if(hit){
          const result=impactAt(t0+(t1-t0)*hit.fraction,hit,pitch,batAt)
          if(result)return result
        }
        if(t1===stop)break
        a=b
      }
    }
    t=stop
    start=finish
  }
  return null
}
