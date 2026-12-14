// Camera space is in inches, with positive Z pointing at the mound. The bat
// is a rigid rod. Projecting the knob, sweet spot and end separately gives
// foreshortening as the hands turn over, rather than stretching the barrel.
const BAT = 33
const SWEET = 26.5
const CAMERA = 88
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

// The barrel and ball are much closer to the batter's eye than the
// strike-zone guide. They share this magnification at contact.
export const plateScale=({w,h})=>Math.min(h*.0215,w*.026)

export function swingPose(view, game, now) {
  const {w,h,center}=view
  const scale=plateScale(view)
  const {swing,settings,pitch,t,result}=game
  const hand=settings.batter==='R'?1:-1
  const portrait=w/h<.95
  const load=smooth((t+.53)/.64)*smooth((.68-t)/.32)
  const idleLength=portrait?Math.min(h*.79,w*1.78):h*.957
  const spread=portrait?w*.59:Math.min(w*.433,idleLength*1.07)
  const idleX=center.x-hand*spread
  const idleY=(portrait?h*.94:center.y+idleLength*.51)-load*idleLength*.036
  const idleAngle=hand*(clamp((spread-w*.21)/idleLength,.23,.35)+Math.sin(now*.0022)*.005-load*.085)
  const ready={x:idleX,y:idleY,a:idleAngle,len:idleLength,width:idleLength*.084,handScale:idleLength/(BAT*23)}
  if(!swing)return ready

  const start=swing.time-.12
  // Timing still decides quality and spray. Only swings that make contact
  // converge on the ball at the front of the plate, including glancing hits.
  const connects=result?.contact??game.connects
  const impact=connects?pitch.duration:swing.time
  if(t<start)return ready
  const delta=t<impact?-.12*(impact-t)/(impact-start):t-impact
  const reset=Math.max(impact+.39,pitch.duration+.27,result?.contact?(game.resetAt??Infinity):0)
  if(t>=reset){
    const v=smooth((t-reset)/.42)
    return {...ready,x:idleX-hand*(1-v)*(.72*idleLength+Math.max(0,Math.min(idleX,w-idleX)))}
  }

  const pull=clamp((pitch.duration-swing.time)*175,-13,13)
  const shaft=clamp(-10+swing.y*.50,-20,1)
  const rise=clamp((swing.attack??8)-8,-27,27)
  // Load beside the shoulder, turn the hips, drive through the ball,
  // then wrap toward the lead shoulder with the barrel moving into depth.
  const keys=[
    [-.12,0,90-Math.abs(idleAngle)/DEG],
    [-.085,-17,53],[-.054,-47,14],[-.024,-34,shaft+1-rise*.22],
    [0,pull,shaft],[.027,44+pull*.6,shaft+6+rise*.36],
    [.065,90,17+rise*.48],[.123,125,40+rise*.20],[.23,159,53],
    [.39,180,55]
  ]
  const yaw=angleAt(keys,delta,1)*DEG
  const elevation=angleAt(keys,delta,2)*DEG
  const direction=(az,el)=>[hand*Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az)]
  const [dx,dy,dz]=direction(yaw,elevation)
  const [ix,iy,iz]=direction(pull*DEG,shaft*DEG)
  const v=smooth((delta+.12)/.12)
  const onward=smooth(delta/.14)
  const finish=smooth((delta-.048)/.246)

  // The barrel is below the ball at impact. Resolve the signed vertical
  // offset into the barrel's contact patch. Keep the sweet spot within wood.
  const target=connects?pitch.target:swing
  const offset=connects?clamp((target.y-swing.y)*.26+.85,-1.8,2.1):0
  const along=connects?clamp((target.x-swing.x)*hand*.5,-5,4.5):0
  const hitX=target.x*view.scale/scale-(SWEET+along)*ix
  const hitY=target.y*view.scale/scale-(SWEET+along)*iy-offset
  const hitZ=-(SWEET+along)*iz
  const z0=CAMERA*(scale*BAT/idleLength-1)
  const z=mix(z0,hitZ,smooth((delta+.12)/.096))+onward*7-finish*20
  const units=scale*CAMERA/(CAMERA+z)
  // The grip leads the barrel and stays on the batter's side of the plate.
  const x=mix(idleX,center.x+scale*hitX*CAMERA/(CAMERA+hitZ),v)
    +hand*scale*2.7*onward-hand*finish*(w*.52+h*.16)
  const y=mix(idleY,center.y-scale*hitY*CAMERA/(CAMERA+hitZ),v)
    +scale*Math.sin(v*Math.PI)*1.3-onward*scale*(6+rise*.11)-finish*scale*7
  function project(d) {
    const f=scale*CAMERA/(CAMERA+z+d*dz)
    return {x:center.x+((x-center.x)/units+d*dx)*f,y:center.y+((y-center.y)/units-d*dy)*f,units:f}
  }
  const tip=project(BAT)
  const sweet=project(SWEET+along)
  const len=Math.hypot(tip.x-x,tip.y-y)
  const width=2.77*sweet.units
  const facing=-(dz*CAMERA*scale+(x-center.x)*dx-(y-center.y)*dy)/
    Math.hypot(CAMERA*scale,x-center.x,y-center.y)
  return {x,y,a:Math.atan2(tip.x-x,y-tip.y),len,width,handScale:units/23,
    hands:[project(2.5),project(6.4)],sweet,tip,facing,
    depth:dz*BAT,turn:smooth((delta+.042)/.112),wristRoll:smooth((delta-.018)/.111)}
}
