// Shared swing in the hitting zone. World inches, +X first base, +Y up,
// +Z toward the pitcher. Neither the ball location nor a predicted score
// can steer the bat once the player has committed to an aim point.
import { add, cross, mul, pt, unit } from './mesh.js'
import { batRadius } from './batProfile.js'
import { BALL_RADIUS } from './physics.js'

const rad=Math.PI/180
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const SWEEP_WINDOW=.048
export const MPH=17.6 // inches per second per mph

// Lock the grip against reach corrections throughout the collision
// window, then gradually allow the arms to round the end of the swing.
export function pathWeight(delta){
  const a=clamp((Math.abs(delta)-SWEEP_WINDOW)/.043,0,1)
  return 1-a*a*(3-2*a)
}

export function recoilLag(hit,batMph,elapsed){
  return elapsed*Math.min(.85,hit.recoil/(batMph??74))*Math.exp(-elapsed/.016)
}

export function barrelPath(pitch,swing){
  const hand=(swing.batter??pitch.batter)==='L'?-1:1
  const x=swing.x*hand-(pitch.boxIn??0), y=swing.y
  const attack=clamp(swing.attack??8,-19,35)
  const speed=clamp(swing.batMph??74,45,90)
  const high=clamp(y/16,0,1)
  const inside=clamp(-x/14,0,1)
  const tilt=clamp(28-y*1.3,3,45)*rad
  // Keep the hands inside, reaching the far corner with the end of
  // the bat. Aim a fraction below center for a level line drive.
  const along=clamp(27+x*.32-inside**3*(1+high*3)-high*high*1.3,15,31)
  const azimuth=.82*x*rad
  const loft=(10+.37*(attack-8)-.1*y)*rad
  const yaw=Math.asin(Math.tan(tilt)*Math.tan(loft))-azimuth
  const axis=pt(hand*Math.cos(tilt)*Math.cos(yaw),-Math.sin(tilt),Math.cos(tilt)*Math.sin(yaw))
  const normal=pt(hand*Math.sin(azimuth)*Math.cos(loft),Math.sin(loft),Math.cos(azimuth)*Math.cos(loft))
  const target=pt(swing.x,y,pitch.boxUp??0)
  const center=add(target,normal,-(BALL_RADIUS+batRadius(along)))
  // The velocity of a rotating shaft is perpendicular to its length.
  // Rotate about a point four inches behind the knob. Bat speed is
  // specified at the usual measurement point six inches from the end.
  const lift=clamp(Math.sin(attack*rad)/Math.cos(tilt),-.99,.99)
  const side=pt(-hand*Math.sin(yaw),0,Math.cos(yaw))
  const up=unit(cross(side,axis))
  const tangent=add(mul(side,Math.sqrt(1-lift*lift)),up,hand*lift)
  const pivot=add(center,axis,-along-4)
  const omega=speed*MPH/31
  function at(t,recoil=true){
    let delta=t-swing.time
    // An impulsive loss of bat speed followed by the hands continuing
    // to drive through. The angular lag decays into the follow-through.
    const hit=swing.impact
    if(recoil&&hit&&t>hit.time)delta-=recoilLag(hit,speed,t-hit.time)
    // Limit the turn as it blends into the loaded and finish poses.
    const a=omega*delta
    const angle=a/Math.pow(1+(a/1.72)**4,.25)
    const dir=add(mul(axis,Math.cos(angle)),tangent,Math.sin(angle))
    const knob=add(pivot,dir,4)
    // As the barrel loads and extends the hands move with the torso.
    // Ease into a compact grip behind the shoulder and clear the hips
    // on the way out. The slope is zero in the measurement plane.
    const u=clamp((Math.abs(delta)-.009)/.052,0,1)
    const progress=u*u*(3-2*u)
    const forward=delta>0
    knob.x+=progress*((forward?-24:-20)*hand+(pitch.boxIn??0)*hand-knob.x)
    knob.y+=progress*((forward?14:18)-knob.y)
    knob.z+=progress*progress*((forward?7:-13)+(pitch.boxUp??0)-knob.z)
    // Even on the steepest upswing the wood must clear the dirt.
    const floor=-27-33*Math.min(dir.y,0)
    if(knob.y<floor+1)knob.y=floor+Math.max(0,knob.y-floor+1)**2/4
    return {knob,dir}
  }
  return at
}
