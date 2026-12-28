import { playerStyle } from './playerStyle.js'
import { batterRoutine } from './prePitch.js'
import { BALL_RADIUS } from './physics.js'
import { recoilLag } from './barrelPath.js'
import { crossingTime } from './box.js'

// Camera space is in inches, with positive Z pointing at the mound. The bat
// is a rigid rod. Projecting the knob, sweet spot and end separately gives
// foreshortening as the hands turn over, rather than stretching the barrel.
const BAT = 33
const SWEET = 26.5
const CAMERA = 54
// Centers of the lead and trail hands measured up the handle from the knob.
export const gripCenters = [2.35, 5.76]
const DEG = Math.PI / 180
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=v=>clamp(v)**2*(3-2*clamp(v))

// Monotone cubic interpolation keeps angular velocity continuous even at a
// reversal. Each key contains time in seconds, azimuth and elevation.
function angleAt(keys,t,component) {
  const slope=i=>(keys[i+1][component]-keys[i][component])/(keys[i+1][0]-keys[i][0])
  const tangent=i=>{
    if(i===0||i===keys.length-1)return 0
    const left=slope(i-1),right=slope(i)
    return (left*right<=0)?0:2*left*right/(left+right)
  }
  let i=0
  while(i<keys.length-2&&t>keys[i+1][0])i++
  const dt=keys[i+1][0]-keys[i][0],u=clamp((t-keys[i][0])/dt)
  return mix(keys[i][component],keys[i+1][component],smooth(u))+
    dt*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1))
}

// The ball, barrel and strike-zone guide share one scale at contact.
export const plateScale=view=>view.behind?view.scale:Math.min(view.h*.0205,view.w*.026)

export function swingPose(view, game, now=0) {
  const {w,h,center,aimCenter=center,aimScale=view.scale}=view
  const {swing,settings,pitch,t,result}=game
  // The close-up camera travels with the hitter. The apparent size of
  // the ball in the aiming plane gives the bat's scale at that depth.
  const scale=aimCenter.r?aimCenter.r/BALL_RADIUS:plateScale(view)
  const lens={x:center.x,y:center.y,f:scale*CAMERA,height:h}
  const hand=settings.batter==='R'?1:-1
  const {boxIn=0,boxUp=0}=settings
  const portrait=w/h<.95
  const load=smooth((t+.53)/.64)*smooth((.68-t)/.32)
  // Move the loaded bat with the shoulders. The same offset comes
  // towards the plate from either box, independent of the pitcher.
  const length=portrait?Math.min(h*.79,w*1.78):h*.957
  const spread=portrait?w*.59:Math.min(w*.433,length*1.07)
  const depth=aimScale/view.scale
  const idleLength=length*depth
  const idleX=center.x-hand*(spread-boxIn*view.scale)*depth
  // The open setup rests the hands lower. The upright setup raises the
  // grip and eases the barrel away from the edge of the eye camera.
  const setup=(settings.stance==='Open'?1:settings.stance==='High hands'?-1:0)*(1-load)
  const style=playerStyle(settings)
  const wait=1-smooth((t+.95)/.44)
  const idle=style.routine!=='Classic'&&wait?batterRoutine(now/1000,wait,style.routine):null
  const height=idle?.024*idle.drop+.034*idle.rock:0
  const waggle=idle?.043*idle.waggle-.068*idle.tuck:Math.sin(now*.0022)*.005*wait
  const idleY=(portrait?h*.94:center.y+idleLength*.51)+(setup*.057-load*.036+height)*idleLength
  const idleAngle=hand*(clamp((spread-w*.21)/length,.23,.35)+waggle-load*.085-.088*setup)
  const ready={style,lens,x:idleX,y:idleY,a:idleAngle,len:idleLength,width:idleLength*.084,handScale:idleLength/(BAT*23)}
  if(!swing)return ready

  const start=swing.time-.12
  // A miss passes through the aim point on the swing clock. Contact
  // follows the ball to the hitter's chosen depth in the box.
  const connects=!swing.swept&&(result?.contact??game.connects)
  const crossing=crossingTime(pitch)
  const hit=swing.impact
  const impact=hit?.time??(connects?crossing:swing.time)
  if(t<start)return ready
  let delta=t<impact?-.12*(impact-t)/(impact-start):t-impact
  if(hit&&delta>0)delta-=recoilLag(hit,swing.batMph,delta)
  const reset=Math.max(impact+.39,crossing+.27,result?.contact?(game.resetAt??Infinity):0)
  if(t>=reset){
    const v=smooth((t-reset)/.42)
    return {...ready,x:idleX-hand*(1-v)*(.72*idleLength+Math.max(0,Math.min(idleX,w-idleX)))}
  }

  // The eyes look down and across the plate. In that view the near knob
  // is below the distant barrel even when the shaft slopes down in world
  // space. Looking farther down in portrait keeps the wrists in the foreground.
  const down=clamp((1.52-w/h)/1.07)
  const pull=51+down*5+clamp((crossing-swing.time)*108,-8,8)+boxIn*.36
  const shaft=20+down*35+boxUp*.28+clamp(swing.y*.68,-10,10)
  const rise=clamp((swing.attack??8)-8,-27,27)
  // Load beside the shoulder, turn the hips, drive through the ball,
  // then wrap toward the lead shoulder with the barrel moving into depth.
  const keys=[
    [-.12,0,90-Math.abs(idleAngle)/DEG],
    [-.09,-8,49],[-.052,-12,shaft*.28],[-.024,pull-37,shaft-11-rise*.22],
    [0,pull,shaft],[.027,pull+37,shaft+.6+rise*.16],
    [.065,132,shaft+4+rise*.27],[.123,165,42+rise*.20],[.23,174,56],
    [.39,180,55]
  ]
  const yaw=angleAt(keys,delta,1)*DEG
  // As the handle comes back toward the body it drops below the eye line.
  // The barrel continues up and around the shoulder beyond the foreground.
  const tuck=smooth((delta-.023)/.094)
  const elevation=(angleAt(keys,delta,2)+tuck*(17-10*down))*DEG
  const direction=(az,el)=>[hand*Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)]
  const [dx,dy,dz]=direction(yaw,elevation)
  const [ix,iy,iz]=direction(pull*DEG,shaft*DEG)
  const v=smooth((delta+.12)/.12)
  const onward=smooth(delta/.079)
  const finish=smooth((delta-.056)/.204)

  // The barrel is below the ball at impact. Resolve the signed vertical
  // offset into the barrel's contact patch. Keep the sweet spot within wood.
  const target=connects?(pitch.contactPoint??pitch.target):swing
  const offset=connects?clamp((target.y-swing.y)*.26+.85,-1.8,2.1):0
  // The foreground lens looks down the bat, unlike the plate camera.
  // Register this rigid eye-space bat at the measured point on the wood.
  const patch=hit?.along??SWEET+clamp((target.x-swing.x)*hand*.5-boxIn*.34,-5,4.5)
  const ball=hit&&view.project(hit.origin,pitch)
  const unitsAtHit=ball?ball.r/BALL_RADIUS:scale
  const hitX=(ball?(ball.x-center.x)/unitsAtHit:(aimCenter.x-center.x+target.x*aimScale)/scale)-patch*ix
  const hitY=(ball?(center.y-ball.y)/unitsAtHit-hit.normal.y*2.75:(center.y-aimCenter.y+target.y*aimScale)/scale-offset)-patch*iy
  const hitZ=CAMERA*(scale/unitsAtHit-1)-patch*iz
  const z0=CAMERA*(scale*BAT/idleLength-1)
  const z=mix(z0,hitZ,smooth((delta+.12)/.096))+onward*14-finish*20
  const units=scale*CAMERA/(CAMERA+z)
  // Extend the hands toward the mound before wrapping across the shoulder.
  // As they move away from the eye they project closer to the sight line.
  const x=mix(idleX,center.x+scale*hitX*CAMERA/(CAMERA+hitZ),v)
    +hand*scale*6.4*onward-hand*finish*(w*.52+h*.16)
  const y=mix(idleY,center.y-scale*hitY*CAMERA/(CAMERA+hitZ),v)
    +scale*Math.sin(v*Math.PI)*1.7-onward*scale*(3.2+rise*.08)-finish*scale*7+tuck*scale*13.6
  function project(d) {
    const f=scale*CAMERA/(CAMERA+z+d*dz)
    return {x:center.x+((x-center.x)/units+d*dx)*f,y:center.y+((y-center.y)/units-d*dy)*f,units:f}
  }
  const tip=project(BAT)
  const sweet=project(patch)
  const len=Math.hypot(tip.x-x,tip.y-y)
  const width=2.77*sweet.units
  const facing=-(dz*CAMERA*scale+(x-center.x)*dx-(y-center.y)*dy)/
    Math.hypot(CAMERA*scale,x-center.x,y-center.y)
  return {style,lens,x,y,a:Math.atan2(tip.x-x,y-tip.y),len,width,handScale:units/23,
    hands:gripCenters.map(project),sweet,tip,facing,
    drive:v,depth:dz*BAT,turn:smooth((delta+.042)/.112),wristRoll:smooth((delta-.042)/.086)}
}
