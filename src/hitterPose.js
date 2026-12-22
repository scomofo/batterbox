// Catcher's camera. World distances are inches: X to first base, Y down
// from the middle of the strike zone, Z toward the mound. The entire body
// is mirrored at draw time, after converting the target to the hitter's side.
import {impactTime} from './box.js'

const rad=Math.PI/180
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const mix=(a,b,t)=>a+(b-a)*t
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const phase=(t,a,b)=>ease((t-a)/(b-a))
const pt=(x,y,z)=>({x,y,z})
const add=(a,b,k=1)=>pt(a.x+b.x*k,a.y+b.y*k,a.z+b.z*k)
const sub=(a,b)=>add(a,b,-1)
const length=a=>Math.hypot(a.x,a.y,a.z)
const norm=a=>length(a)>1e-8?add(pt(0,0,0),a,1/length(a)):pt(1,0,0)
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z

// Smooth, non-overshooting paths for both the grip and bat direction.
function sample(t,keys){
  let i=0
  while(i<keys.length-2&&t>keys[i+1][0])i++
  const a=keys[i], b=keys[i+1], dt=b[0]-a[0], u=clamp((t-a[0])/dt)
  return a.slice(1).map((v,index)=>{
    const j=index+1
    const slope=n=>(keys[n+1][j]-keys[n][j])/(keys[n+1][0]-keys[n][0])
    function tangent(n){
      if(n===0||n===keys.length-1)return 0
      const l=slope(n-1),r=slope(n)
      return l*r<=0?0:2*l*r/(l+r)
    }
    return mix(v,b[j],ease(u))+dt*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1))
  })
}

// Intersection of two spheres fixes arm length. The pole determines which
// way the joint bends even when the limb is pointing at the camera.
function hinge(root,end,pole,upper,lower){
  const along=sub(end,root),d=length(along),axis=norm(along)
  const bend=norm(add(pole,axis,-dot(pole,axis)))
  const x=(upper*upper-lower*lower+d*d)/(2*d)
  return add(add(root,axis,x),bend,Math.sqrt(Math.max(0,upper*upper-x*x)))
}

export function projectHitter(point){
  const k=112/(112+point.z)
  return {x:point.x*k,y:-16+(point.y+16)*k,z:point.z,k}
}

// The front spike on the rear cleat stays embedded in the dirt. Use the
// same rotation and foreshortening as the shoe drawing for the pivot.
export function cleatPose(pivot){
  return {angle:.44*pivot,width:1-.4*pivot}
}
export const rearSpike=pt(-32.1,25.8,-18.5)
function rearFoot(pivot){
  const {angle,width}=cleatPose(pivot)
  const dx=width*(7.6*Math.cos(angle)-2.8*Math.sin(angle))
  const dy=7.6*Math.sin(angle)+2.8*Math.cos(angle)
  return add(rearSpike,pt(dx,dy,0),-1)
}

export function hitterPose(game,now=0){
  const {swing,pitch,t,settings,result}=game
  const {boxIn=0,boxUp=0}=settings
  const mirror=settings.batter==='L'
  const sign=mirror?-1:1
  const connects=!!swing&&(result?.contact??game.connects)
  const target=pitch?.contactPoint??pitch?.target
  const duration=pitch?impactTime(pitch):.42
  const impact=swing?(connects?duration:swing.time):duration
  const sinceImpact=swing?t-impact:-1
  const sincePlant=pitch?t-duration*.69:-1
  const start=swing?swing.time-.12:Infinity
  const elapsed=!swing?-.12:t<impact?Math.max(-.12,-.12*(impact-t)/(impact-start)):t-impact
  // Stay balanced and watch a live ball instead of taking a second cut
  // while the outfielder is still tracking it. Recover once the play ends.
  const tau=result?.contact&&elapsed>.51
    ?.51+Math.max(0,t-(game.resetAt??t)):elapsed
  const moving=swing&&t>=start
  const reset=moving?phase(tau,.52,1.04):0
  const drive=moving?phase(tau,-.12,.072)*(1-reset):0
  // Even a very early swing must put the stride foot down before the
  // back heel lifts. The return step only begins once the heel settles.
  const pivot=moving?phase(tau,-.042,.058)*(1-phase(tau,.49,.725)):0
  const take=phase(t,duration+.04,duration+.5)
  const settle=swing?reset:take
  const coil=phase(t,-.51,-.025)*(1-settle)
  const plant=Math.max(phase(t,-.01,duration*.69),phase(tau,-.12,-.042))
  const stepBack=swing?phase(tau,.74,1.04):take
  const stride=plant*(1-stepBack)
  const lift=phase(t,-.31,.032)*(1-plant)+Math.sin(Math.PI*stepBack)*.18
  const bounce=Math.sin(now*.0029)*.43*(1-coil)*(1-drive)
  const waggle=Math.sin(now*.0058)*(1-coil)*(1-drive)
  const weight=coil*(1-stride)
  // Set the hands off the rear shoulder, cock the barrel behind the
  // helmet and load into the back hip as the front knee comes up.
  const ready=pt(-19.8+.1*coil+.35*waggle,-25.15-.75*coil+bounce,-15.9-4.05*coil+.64*waggle)
  const startYaw=-98+5*coil+3.3*waggle
  const startRise=21.4-3.9*coil+.65*waggle
  // Work in the hitter's frame until all the joints are solved. Both
  // the pitch and the chosen swing point are measured from the plate.
  const aim=(connects?target:swing)??{x:boxIn*sign,y:0}
  const x=aim.x*sign-boxIn,y=aim.y
  const attack=(swing?.attack??8)-8
  const tilt=clamp(28-y*.98,10,45)
  const timing=swing?clamp((duration-swing.time)*110,-8,8):0
  // High inside pitches require earlier extension. Clear the near shoulder
  // before taking the hands across the chest to the inside of the ball.
  const tight=phase(7-x,0,16)*phase(y,-3,11)
  const angle=mix(-18+timing+x*.36,-28,tight)
  const axis=(yaw,elevation)=>pt(Math.cos(yaw*rad)*Math.cos(elevation*rad),-Math.sin(elevation*rad),Math.sin(yaw*rad)*Math.cos(elevation*rad))
  const gripAt=4.05
  const offset=connects?clamp(.65+(y-swing.y)*.22,-1.2,1.5):0
  // For a pitch just above the dirt catch it nearer the end cap, keeping
  // the end of the barrel clear of the ground even on an inside pitch.
  const miss=connects?(aim.x-swing.x)*sign:0
  const barrel=25.2+clamp(x*.57+miss*.22,-7.6,5.9)
  const sweetAt=Math.max(barrel,Math.min(31.5,33-(23.5+y-offset)/Math.sin(tilt*rad)))
  // The calibrated ball lens sits seven inches below the player lens.
  const drop=settings.camera==='Calibrated'?7*boxUp/112:0
  const meet=add(pt(x,-y+offset+drop,0),axis(angle,-tilt),gripAt-sweetAt)
  const [gx,gy,gz,yaw,elevation]=sample(tau,[
    [-.12,ready.x,ready.y,ready.z,startYaw,startRise],
    [-.077,-19.4,-22.8,-16.8,-111,21],
    [-.045,-16,mix(-16,meet.y,.36),-8.4,-86,1-tilt*.36],
    [-.021,mix(-15.4,meet.x,.55*(1-tight)),meet.y-2.2,meet.z-6.2,angle-38,-tilt-2+attack*.22],
    [0,meet.x,meet.y,meet.z,angle,-tilt],
    [.032,mix(meet.x,-17,.56),meet.y-2.6-attack*.08,12,angle+64,-tilt*.48+attack*.24],
    [.075,-28,-18-y*.2-attack*.13,16.5,115,18+attack*.29],
    [.122,-42,-25,13,171,48],
    [.202,-48,-31.7,5.5,235,31],
    [.315,-47.4,-31.5,.8,266,6],
    [.515,-47.1,-30.2,1.5,261,8],
    [.61,-41,-23,9,237,64],
    [.685,-32,-15,12,181,74],
    [.805,-18,-15.5,5,120,76],
    [.91,-17,-21,-9,166,82],
    [1.04,ready.x,ready.y,ready.z,360+startYaw,startRise],
  ])
  const dir=axis(yaw,elevation)
  const center=pt(gx,gy,gz)
  const knob=add(center,dir,-gripAt)
  const tip=add(knob,dir,33)
  const leadHand=add(center,dir,-1.72),trailHand=add(center,dir,1.72)

  // The pelvis starts opening at foot strike. The shoulders stay closed
  // for another beat, then catch up and turn past the hips in the finish.
  const hips=.26-.34*weight-.06*stride+phase(tau,-.119,.021)*(1-settle)*1.49
  const finish=phase(tau,.02,.2)*(1-reset)
  const turn=mix(.54-.69*coil,1.89+.19*finish,phase(tau,-.102,.061)*(1-reset))
  const reach=phase(tau,-.09,-.005)*(1-phase(tau,.012,.096))
  const low=clamp(-y/14)*reach
  const hip=pt(-38.3-1.1*weight+2.4*drive,-8.2+weight*1.65+low*3.8-drive*.85,
    -7.1-4.4*weight+stride*1.9+drive*3.4)
  const lean=5.2+1.7*coil+weight*.85+low*2.8+reach*clamp(x*.15,-1.4,2.2)-finish*2.7
  const back=.5+reach*3.8+drive*1.2-finish*2.9
  let chest=add(hip,pt(lean,-Math.sqrt(17**2-lean**2-back**2)+bounce,-back))
  const slope=-.045+reach*.44+.15*drive
  const shoulderAxis=pt(-Math.sin(turn)*Math.cos(slope),-Math.sin(slope),Math.cos(turn)*Math.cos(slope))
  // Keep both arms within reach on the edges of the zone. A low or away
  // ball draws the chest forward and bends the legs, never lengthens a limb.
  const before=chest
  for(const [hand,side] of [[leadHand,1],[trailHand,-1]]){
    const delta=sub(hand,add(chest,shoulderAxis,side*7.55))
    const d=length(delta)
    if(d>25.75)chest=add(chest,delta,1-25.75/d)
  }
  hip.y+=Math.max(0,chest.y-before.y)*.85
  hip.x+=clamp((chest.x-before.x)*.47,-2,2)
  const hipAxis=pt(-Math.sin(hips),0,Math.cos(hips))
  const pelvis=add(hip,pt(0,4,0))
  const leadHip=add(pelvis,hipAxis,3.9),trailHip=add(pelvis,hipAxis,-3.9)
  const leadAnkle=pt(-34.2+2.6*lift-.5*stride,23-8.5*lift,4-3.6*lift+10.5*stride)
  const trailAnkle=rearFoot(pivot)
  const leadKnee=hinge(leadHip,leadAnkle,pt(1,0,.6+stride),17.8,16.4)
  const bend=pt(1-pivot*.65,0,-.25+pivot*1.75)
  const trailKnee=hinge(trailHip,trailAnkle,bend,17.8,16.4)
  // The flat shoe drawing foreshortens only in X. On the solid model the
  // heel also moves toward the camera as it turns around the planted toe.
  const {angle:heelRise,width}=cleatPose(pivot)
  const heelDepth=(7.6*Math.cos(heelRise)-2.8*Math.sin(heelRise))*Math.sqrt(1-width*width)
  const trailHeel=add(trailAnkle,pt(0,0,-heelDepth))
  const pivotKnee=hinge(trailHip,trailHeel,bend,17.8,16.4)
  const leadShoulder=add(chest,shoulderAxis,7.55)
  const trailShoulder=add(chest,shoulderAxis,-7.55)
  const neck=add(chest,pt(.64,-1.65,.52))
  const head=add(neck,pt(.86+reach*.36,-4.48+.56*reach,1.26))
  let look=1.33-.8*phase(t,duration-.23,duration+.01)*(1-phase(t,duration+.08,duration+.33))
  const dip=clamp(.26-(target?.y??0)*.009,.08,.35)
  let nod=.075+dip*phase(t,duration-.21,duration)*(1-phase(t,duration+.03,duration+.32))
  // Keep the chin down through contact. Then follow the same trajectory
  // shown on the field, with the eyes taking the last part of the turn.
  // Only rotate the head here. Its anchor always moves with the shoulders.
  if(result?.contact&&result.flight&&game.flightTime>0){
    const ball=result.flight(game.flightTime)
    const dx=ball.x*sign-boxIn-head.x,dz=ball.z*12-boxUp-head.z
    const elevationToBall=Math.atan2(ball.y+head.y,Math.hypot(dx,dz))
    const watch=phase(sinceImpact,.065,.32)*(1-reset)
    look=mix(look,clamp(Math.atan2(dz,dx),.58,2.22),watch)
    nod=mix(nod,clamp(.04-.74*elevationToBall,-.35,.25),watch)
  }
  // Solve all the way to the grip, so each wrist follows its forearm
  // instead of swivelling toward the shoulder as the elbow folds.
  function arm(shoulder,hand,pole){
    const elbow=hinge(shoulder,hand,pole,13,11.5+1.85)
    const wrist=add(hand,sub(elbow,hand),1.85/(11.5+1.85))
    return [elbow,wrist]
  }
  const [leadElbow,leadWrist]=arm(leadShoulder,leadHand,pt(.4-1.6*drive,.7-.7*reach,1.5-.78*drive+.63*reach))
  // Keep the rear elbow tucked by the ribs until the hands have cleared
  // the belt. Inside pitches need a little extra room for the forearm.
  const trailPole=pt(.15+.94*drive-reach*(1.4-.38*tight),
    .78+.48*reach+.35*finish,-1.4+drive*2.28-.12*reach+1.1*finish)
  const [trailElbow,trailWrist]=arm(trailShoulder,trailHand,trailPole)
  const world={hip,leadHip,trailHip,leadAnkle,trailAnkle,leadKnee,trailKnee,trailHeel,pivotKnee,chest,neck,head,
    leadShoulder,trailShoulder,leadElbow,trailElbow,leadWrist,trailWrist,leadHand,trailHand,
    knob,tip,sweet:add(knob,dir,sweetAt)}
  const pose={mirror,boxIn,boxUp,turn,hips,look,tilt:nod,stride,pivot,lift,drive,tau,sinceImpact,sincePlant,world}
  // Move every joint in inches before projection. Mirroring at draw time
  // keeps a positive move toward the plate for either batting side.
  for(const key in world){
    const point=world[key]
    point.x+=boxIn
    point.z+=boxUp
    pose[key]=projectHitter(point)
  }
  return pose
}
