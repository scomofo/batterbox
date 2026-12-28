import { gripCenters } from './swing.js'
import { Mesh,pt,add,sub,mul,unit,cross,dot,length,basis,lerp } from './mesh.js'
import { sculptGlove } from './eyeGlove.js'
import { drawGripMesh } from './gripRaster.js'

// The origin is between the eyes. Axes are right, down, towards the mound.
// Solve in inches once for a right-handed hitter and mirror at projection.
const upper=12.75, fore=11

// Back-project each wrist along an eye ray. Both hands share one grip
// depth, limited by the reach of whichever shoulder is farther away.
function constraint(eye,arm,drive,roll,depth){
  const sign=arm.trail?1:-1
  const rotation=.32-.58*drive-.52*roll
  const shoulder={x:sign*7.5*Math.cos(rotation),y:arm.trail?13:11.4,z:-sign*7.5*Math.sin(rotation)}
  const ray={x:(arm.x-eye.x)/eye.f,y:(arm.y-eye.y)/eye.f,z:1}
  const b=dot(shoulder,ray), a=dot(ray,ray)
  const reach=upper+fore-(arm.trail?2.4:.7)-(1-drive)*2-roll*1.4
  const offset=sign*depth*(gripCenters[1]-gripCenters[0])*.5
  const limit=(b+Math.sqrt(b*b+a*(reach*reach-dot(shoulder,shoulder))))/a
  return {shoulder,ray,offset,limit:limit-offset}
}

// Intersect the upper-arm and forearm spheres. The elbow bends down from
// the eye and slightly outwards. Neither bone length depends on the display.
function solve({ray,shoulder,offset},depth,trail){
  const z=depth+offset
  const wrist={x:ray.x*z,y:ray.y*z,z}
  const span=sub(wrist,shoulder)
  const target=length(span)
  const axis=unit(span)
  const pole={x:trail?.24:-.76,y:1,z:.06}
  const bend=unit(add(pole,axis,-dot(axis,pole)))
  const along=(upper*upper-fore*fore+target*target)/(2*target)
  const elbow=add(add(shoulder,axis,along),bend,Math.sqrt(upper*upper-along*along))
  return {shoulder,elbow,wrist}
}

function project(eye,p){
  const scale=eye.f/Math.max(.6,p.z)
  return {x:eye.x+p.x*scale,y:eye.y+p.y*scale}
}

export function gripPose(pose,w,h,side){
  const {x,y,a,len,lens}=pose
  // A portrait viewport crops the sides of the same view. Basing the focal
  // length on width alone would pull the elbows up into the phone picture.
  const eye={x:w*.5,f:Math.min(h*.69,Math.max(h*.53,w*.47))}
  eye.y=h*(w/h<.95?.545:.653)-eye.f*.55
  const hands=pose.hands??gripCenters.map(d=>({
    x:x+Math.sin(a)*d*len/33,y:y-Math.cos(a)*d*len/33,units:len/33
  }))
  const turn=pose.wristRoll??0
  const angle=Math.atan2(-Math.cos(a),-side*Math.sin(a))
  // The hands overlap in the image as the barrel points at the pitcher.
  // Offset each wrist toward its own elbow. The glove centers may pass
  // one another in projection, but the forearms must stay on their sides.
  const lift=(x,y,z)=>pt((x-lens.x)*z/lens.f,(y-lens.y)*z/lens.f,z)
  const gap=(hands[1].x-hands[0].x)*-side
  const clearance=(1.04*(hands[0].units+hands[1].units)-gap)*.5
  const arms=hands.map((hand,i)=>{
    const trail=i===1,palm=trail?-1:1
    const centerX=side<0?hand.x:w-hand.x,centerY=hand.y
    const units=hand.units
    const px=centerX-palm*Math.max(units*(trail?1.48:1.95),clearance)
    const py=centerY+units*(trail?2.1:.55+.84*(pose.turn??0))
    const center=lift(centerX,centerY,lens.f/units)
    const wrist=lift(px,py,center.z-(trail?1.35:2.04))
    return {x:px,y:py,centerX,centerY,trail,palm,units,center,wrist,
      hand:(side<0)===trail?'R':'L'}
  })
  const axis=unit(sub(arms[1].center,arms[0].center))
  // Keep a fixed hand length and relax the wrist toward the forearm.
  // On an inside swing, solve the elbows again after taking out the
  // excessive bend. Nothing here depends on the preceding display frame.
  for(let pass=0;pass<=2;pass++){
    for(const arm of arms){
      const direction=unit(sub(arm.center,arm.wrist))
      const bend=pass?Math.acos(Math.max(-1,Math.min(1,dot(direction,arm.fore)))):0
      const limit=.52 // about 30 degrees
      const adjust=bend>limit?(bend-limit)/bend:0
      const aim=adjust?unit(lerp(direction,arm.fore,adjust)):direction
      arm.wrist=add(arm.center,aim,-2.72)
      const p=project(lens,arm.wrist)
      arm.x=p.x;arm.y=p.y
    }
    const bounds=arms.map(arm=>constraint(eye,arm,pose.drive??0,turn,axis.z))
    const depth=Math.min(...bounds.map(b=>b.limit))
    for(const [i,arm] of arms.entries()){
      arm.joints=solve(bounds[i],depth,arm.trail)
      arm.elbow=project(eye,arm.joints.elbow)
      arm.shoulder=project(eye,arm.joints.shoulder)
      arm.theta=Math.atan2(arm.elbow.y-arm.y,arm.x-arm.elbow.x)
      // Reproject the elbow through the same lens as the bat so the
      // whole sleeve reaches the elbow even on a high inside pitch.
      const {wrist,elbow}=arm.joints
      const elbowDepth=arm.wrist.z*elbow.z/wrist.z
      const dir=sub(arm.wrist,lift(arm.elbow.x,arm.elbow.y,elbowDepth))
      arm.fore=unit(dir)
      arm.toElbow=length(dir)
    }
  }

  // Recover the shaft in inches, including the depth difference between
  // the hands. The bat can turn end-on without exchanging the two palms.
  const lateral=unit(pt(-axis.z,0,axis.x))
  const up=cross(axis,lateral)
  const roll=-1.12+.14*(pose.drive??0)+1.1*(pose.turn??0)+1.1*turn
  for(const arm of arms){
    const a=roll+(arm.trail?-2.8:0)
    arm.back=add(mul(up,Math.cos(a)),lateral,Math.sin(a))
  }
  return {arms,eye,lens,angle,turn,axis,style:pose.style}
}

// Close-up cuff and fitted compression sleeve. Orient all the sections
// around one forearm axis so a turn cannot wind up the cloth.
function sleeve(m,arm,lens){
  const {wrist,fore}=arm
  const [u,v]=basis(fore,pt(1,0,0))
  const rings=[[.7,1.13],[2,1.23]]
  // Crop the sweep once the whole cross section is below the viewport.
  const edge=(lens.height-lens.y)/lens.f
  const clip=(wrist.z*edge-wrist.y+2.25*(1+edge))/Math.max(.01,fore.z*edge-fore.y)
  for(const [t,r] of [[.05,1.33],[.14,1.39],[.32,1.63],[.49,1.87],[.68,2.07],[.78,2.09],[.91,1.99],[1,1.86]]){
    const d=2+(arm.toElbow-2)*t
    rings.push([d,r])
    if(d>clip)break
  }
  const onArm=(depth,radius,angle)=>add(add(add(wrist,fore,-depth),
    u,Math.cos(angle)*radius),v,Math.sin(angle)*radius)
  m.grid(20,rings.length-1,(s,t)=>{
    const [d,r]=rings[Math.round(t*(rings.length-1))]
    const a=2*Math.PI*s
    const p=onArm(d,r+.033*Math.cos(5*a+d*.57),a)
    p.tint=.96+.055*Math.cos(7*a+d*.93)
    return p
  },'#172e54')
  const seam=arm.trail?-1:-2.1
  m.line(rings.map(([d,r])=>onArm(d,r+.02,seam)),.043,'#415577')
}

export function buildGrip(m,frame){
  m.clear()
  const {arms,axis}=frame
  for(const arm of arms){
    sleeve(m,arm,frame.lens)
    sculptGlove(m,arm.center,arm.wrist,axis,arm.back,!arm.trail,arm.fore,frame.style?.kit.accent)
  }
  // Only the visible parts of the original maple bat should show through.
  const handle=d=>add(arms[0].center,axis,d-gripCenters[0])
  m.tube(handle(.65),handle(9),.49,.49,'#19191e','rubber',16)
  m.tube(handle(.15),handle(.65),.72,.62,'#19191e','rubber',16)
  return m
}

let mesh
export function grip(c,frame,w,h,side){
  if(frame.arms.every(a=>a.centerX+6*a.units<0||a.centerY-5*a.units>h))return
  mesh??=new Mesh()
  buildGrip(mesh,frame)
  c.save()
  if(side>0){c.translate(w,0);c.scale(-1,1)}
  drawGripMesh(c,mesh,frame.lens,w,h,side)
  c.restore()
}
