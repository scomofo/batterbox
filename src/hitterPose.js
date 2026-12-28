// Catcher's camera. World distances are inches: X to first base, Y down
// from the middle of the strike zone, Z toward the mound. The entire body
// is mirrored at draw time, after converting the target to the hitter's side.
import { battingSole as sole } from './cleats.js'
import {playerStyle} from './playerStyle.js'
import {batterRoutine} from './prePitch.js'
import {crossingTime} from './box.js'
import {trackedBall} from './flight.js'
import {barrelPath,pathWeight,SWEEP_WINDOW} from './barrelPath.js'
import {add,cross,dot,lerp,mix,mul,pt,sub} from './mesh.js'

const rad=Math.PI/180,palmLength=3.16
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const phase=(t,a,b)=>ease((t-a)/(b-a))
const length=a=>Math.hypot(a.x,a.y,a.z)
function norm(a){
  const d=length(a)
  return d>1e-8?mul(a,1/d):pt(1,0,0)
}

// Smooth, non-overshooting paths for both the grip and bat direction.
function sample(t,keys,startRate,endRate){
  let i=0
  while(i<keys.length-2&&t>keys[i+1][0])i++
  const a=keys[i], b=keys[i+1], dt=b[0]-a[0], u=clamp((t-a[0])/dt)
  return a.slice(1).map((v,index)=>{
    const j=index+1
    const slope=n=>(keys[n+1][j]-keys[n][j])/(keys[n+1][0]-keys[n][0])
    function tangent(n){
      if(n===0)return startRate?.[j-1]??0
      if(n===keys.length-1)return endRate?.[j-1]??0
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

// The grip rides a rigid bat. The heel of each hand sits to one side of
// that handle, even when a forearm points almost straight down the shaft.
// Keep the angles unwrapped through the finish and the return to the load.
// Seconds from impact, glove roll (degrees), lead / rear wrist offsets
// along the handle (inches), and wrist angles around it (degrees).
const gripKeys=[
  [-.12,-62,-1.96,.72,-77,-151],
  [-.07,-55,-1.92,.7,-81,-143],
  [-.036,-22,-1.95,.3,-72,-116],
  [0,10,-2.06,-.35,-42,-111],
  [.03,20,-2.1,-1.23,9,-129],
  [.065,42,-1.82,-1.56,58,-94],
  [.115,94,-.65,-1.55,115,-24],
  [.2,161,-.21,-1.47,172,77],
  [.32,186,-.26,-1.26,184,100],
  [.51,183,-.24,-1.3,181,96],
  [.68,128,.32,-.54,163,29],
  [.81,137,.42,-.73,148,33],
  [.91,216,-.23,-.86,222,101],
  [1.04,298,-1.96,.72,283,209],
]
function gripPose(axis,center,tau,release=0){
  const leadHand=add(center,axis,-1.72),trailHand=add(center,axis,1.72)
  const lateral=norm(pt(-axis.z,0,axis.x))
  const up=cross(axis,lateral)
  const radial=angle=>add(mul(up,Math.cos(angle*rad)),lateral,Math.sin(angle*rad))
  const [roll,lo,ro,la,ra]=sample(tau,gripKeys)
  // Fixed length across the palm from the handle to the wrist crease.
  const wrist=(hand,d,a)=>add(add(hand,axis,d),radial(a),Math.sqrt(palmLength**2-d*d))
  return {leadHand,trailHand,batRoll:(roll-gripKeys[0][1])*rad,leadWrist:wrist(leadHand,lo,la+50*release),trailWrist:wrist(trailHand,ro,ra),
    leadPalm:radial(roll+13),trailPalm:radial(roll-123)}
}

// Start a small correction before full extension to avoid snapping
// through the last inch of reach when the hitter is stretched out.
function overreach(body,grip,limit){
  const {chest,shoulderAxis}=body
  let offset=pt(0,0,0)
  for(const [wrist,side] of [[grip.leadWrist,1],[grip.trailWrist,-1]]){
    const delta=sub(wrist,add(add(chest,offset),shoulderAxis,side*7.55))
    const d=length(delta)
    if(d<=limit-1)continue
    const extra=d-limit
    offset=add(offset,delta,(extra<1?(extra+1)**2*.25:extra)/d)
  }
  return offset
}

// Solve after the grip and torso are in their final positions. The wrists
// can turn around the shaft, but the arms never steer the bat.
function solveArms(body,grip,dir,{tau,handTime,drive,release,x,y,tight,swept}){
  const {chest,shoulderAxis,reach,finish}=body
  const {leadHand,trailHand,leadWrist,trailWrist}=grip
  // Shoulder blades glide over the rib cage on extension. Ease into this
  // extra reach before the elbow gets close to locking straight.
  function shoulder(wrist,side){
    const joint=add(chest,shoulderAxis,side*7.55)
    const delta=sub(wrist,joint),d=length(delta)
    const reach=Math.max(0,d-22.8)
    return add(joint,delta,(reach<2?reach*reach*.25:reach-1)/Math.max(.01,d))
  }
  const leadPole=pt(.4-1.6*drive,.7-.7*reach,1.5-.78*drive+.63*reach)
  const lag=swept?phase(tau,-.105,-.06)*(1-phase(tau,-.045,-.005)):0
  const frontPole=add(add(leadPole,pt(.8+.04*x,-1,-.4),lag),pt(.6,-.6,-.6),release)
  // Keep the rear elbow tucked by the ribs until the hands have cleared
  // the belt. Inside pitches need a little extra room for the forearm.
  const trailPole=pt(.15+.94*drive-reach*(1.4-.38*tight),
    .78+.48*reach+.35*finish,-1.4+drive*2.28-.12*reach+1.1*finish)
  // As the hands extend the forearm can point directly along the rest
  // pole. Steer the bend by its plane during the roll so it cannot flip.
  const roll=phase(handTime,.008,.092)
  const steer=phase(handTime,-.02,.012)*(1-phase(handTime,.088,.14))
  const normal=pt(.66+.31*Math.sin(Math.PI*roll)-.22*roll,.33-1.2*roll,-.73+1.02*roll)
  const guide=norm(cross(sub(trailWrist,shoulder(trailWrist,-1)),normal))
  let pole=lerp(trailPole,guide,steer)
  if(swept){
    // Keep the elbow outside the ribs as the hands change direction.
    const tuck=phase(tau,-.11,-.066)*(1-phase(tau,.065,.13))
    const extension=phase(tau,-.023,.049)
    pole=lerp(pole,pt(-.68+extension*1.24,.66,-.72),tuck)
  }
  // Keep the inside elbow outside the ribs on pitches near the hands.
  const crowd=phase(x,-6,-16)*phase(tau,-.05,-.008)*(1-phase(tau,.05,.116))
  if(swept){
    frontPole.z+=1.6*crowd
    frontPole.x+=.45*crowd
  }else{
    pole=add(pole,pt(.48,0,-.23),crowd*phase(y,-14,4))
  }
  // Relax each wrist toward its forearm, then solve the elbow again.
  // Limit the displacement along the handle and rotate the remaining
  // reach around it. The hand stays closed with a 3.16-inch palm.
  const flexion=phase(tau,-.12,-.068)*(1-phase(tau,.105,.204))
  function flex(wrist,hand,pole,side){
    const elbow=hinge(shoulder(wrist,side),wrist,pole,13,11.5)
    const bridge=sub(wrist,hand),base=sub(elbow,hand)
    const d=dot(bridge,dir),proposed=dot(norm(base),dir)*palmLength
    const along=mix(d,clamp(proposed,-2.31,2.31),flexion*.42)
    const radial=norm(add(bridge,dir,-d)),tangent=cross(dir,radial)
    const angle=flexion*.45*Math.tanh(dot(tangent,base)/6)
    const out=add(mul(radial,Math.cos(angle)),tangent,Math.sin(angle))
    Object.assign(wrist,add(add(hand,dir,along),out,Math.sqrt(palmLength**2-along*along)))
  }
  if(flexion>0){
    flex(leadWrist,leadHand,frontPole,1)
    flex(trailWrist,trailHand,pole,-1)
  }
  const leadShoulder=shoulder(leadWrist,1),trailShoulder=shoulder(trailWrist,-1)
  const leadElbow=hinge(leadShoulder,leadWrist,frontPole,13,11.5)
  const trailElbow=hinge(trailShoulder,trailWrist,pole,13,11.5)
  return {leadShoulder,trailShoulder,leadElbow,trailElbow}
}

export function projectHitter(point){
  const k=112/(112+point.z)
  return {x:point.x*k,y:-16+(point.y+16)*k,z:point.z,k}
}

// The front spike on the rear cleat stays embedded in the dirt. Use the
// same rotation and foreshortening as the shoe drawing for the pivot.
export function cleatPose(pivot){
  return {angle:.53*pivot,width:Math.cos(.96*pivot)}
}
export const rearSpike=pt(-32.1,25.8,-18.5)
function rearFoot(pivot){
  const {angle,width}=cleatPose(pivot)
  const dx=width*(sole.front*Math.cos(angle)-sole.depth*Math.sin(angle))
  const dy=sole.front*Math.sin(angle)+sole.depth*Math.cos(angle)
  return add(rearSpike,pt(dx,dy,0),-1)
}

// The lead toe points down in the gather, opens on the way forward and
// touches dirt before the heel. Solve the ankle from that contact point
// so the spikes don't skate as the hitter braces against the front leg.
function strideFoot(t,plant,stepBack,stance){
  const rise=phase(t,-.31,.032)
  const returning=Math.sin(Math.PI*stepBack)
  const air=rise*(1-phase(plant,.04,.88))
  const travel=phase(plant,0,.88)*(1-stepBack)
  // The open hitter steps back toward the plate as the front knee
  // gathers. Only swing the cleat while it is clear of the clay.
  const open=stance==='Open'?stepBack+(1-stepBack)*(1-rise)*(1-phase(plant,0,.88)):0
  const compact=stance==='High hands'
  const pitch=rise*(.32-.15*phase(plant,.05,.72))*(1-phase(plant,.84,1))+.11*returning
  const yaw=.27+.34*travel-.2*air+.31*open
  const c=Math.cos(pitch),s=Math.sin(pitch)
  const roll=sole.front*(1-c)+sole.depth*s
  const height=(compact?3.5:6.28)*air+1.12*returning+sole.front*s+sole.depth*(c-1)
  const ankle=pt(-34.2+1.7*air-.5*travel+roll*Math.cos(yaw)-6.4*open,
    23-height,4-(compact?1.2:3.6)*air+10.5*travel+roll*Math.sin(yaw)+2*open)
  return {ankle,yaw,pitch,lift:height/8.5}
}

export function hitterPose(game,now=0){
  const {swing,pitch,t,settings,result}=game
  const {boxIn=0,boxUp=0,stance='Balanced'}=settings
  const mirror=settings.batter==='L'
  const sign=mirror?-1:1
  const connects=!!swing&&!swing.swept&&(result?.contact??game.connects)
  const target=pitch?.contactPoint??pitch?.target
  const duration=pitch?crossingTime(pitch):.42
  const impact=swing?(connects?duration:swing.time):duration
  const sinceImpact=swing?t-(swing.impact?.time??impact):-1
  const sincePlant=pitch?t-duration*.69:-1
  const start=swing?swing.time-.12:Infinity
  const elapsed=!swing?-.12:t<impact?Math.max(-.12,-.12*(impact-t)/(impact-start)):t-impact
  // Stay balanced and watch a live ball instead of taking a second cut
  // while the outfielder is still tracking it. Recover once the play ends.
  const tau=result?.contact&&elapsed>.51
    ?.51+Math.max(0,t-(game.resetAt??t)):elapsed
  const moving=swing&&t>=start
  const reset=moving?phase(tau,.52,1.04):0
  const drive=phase(tau,-.12,.072)*(1-reset)
  // Convert heel strike to the same clock as the swing, including
  // a retimed swing in Simple mode. An early cut forces plant at -42 ms.
  const heelTime=swing ? .12*(duration*.69-impact)/(impact-start) : 0
  const pivotStart=clamp(heelTime,-.084,-.042)
  const pivot=moving?phase(tau,pivotStart,pivotStart+.102)*(1-phase(tau,.49,.725)):0
  const sincePivot=moving?t-(impact+pivotStart*(impact-start)/.12):-1
  const take=phase(t,duration+.04,duration+.5)
  const settle=swing?reset:take
  const coil=phase(t,-.51,-.025)*(1-settle)
  const plant=Math.max(phase(t,-.01,duration*.69),phase(tau,-.12,-.042))
  const stepBack=swing?phase(tau,.74,1.04):take
  const stride=plant*(1-stepBack)
  const {ankle:leadAnkle,lift,yaw:frontYaw,pitch:frontPitch}=strideFoot(t,plant,stepBack,stance)
  // Be still before the load starts. The worker can now prepare the
  // entire stride without knowing the wall clock of the live game.
  const waiting=Math.max(1-phase(t,-.95,-.51),settle)*(1-drive)
  const {sway,waggle,breath,blink,drop:lowerHands,dip,tuck,rock,glance,eyes}=batterRoutine(now/1000,waiting,settings.routine)
  // Bring different starting positions into the same slot before the
  // barrel accelerates. Use the player's swing clock for an early whiff.
  const setup=Math.max(1-phase(t,-.43,.2),settle)*(1-drive)
  const open=stance==='Open'?setup:0
  const high=stance==='High hands'?setup:0
  const bounce=-.19*breath+.22*lowerHands
  // A short gather over the rear instep precedes the stride. Let the
  // pelvis move downhill before the hands release from the back shoulder.
  const gather=phase(t,-.37,-.105)*(1-phase(t,-.105,.08))*(1-stride)*(1-settle)
  const weight=coil*(1-stride)+gather*.22
  // Set the hands off the rear shoulder, cock the barrel behind the
  // helmet and load into the back hip as the front knee comes up.
  const ready=pt(-19.8+.1*coil+.32*waggle+.45*lowerHands-.42*tuck+.55*open-.87*high,
    -25.15-.75*coil+bounce+1.48*lowerHands-.41*tuck+2.35*open-3.15*high,
    -15.9-4.05*coil+.56*waggle+.48*lowerHands-1.18*tuck+1.9*open-1.2*high)
  const startYaw=-98+5*coil+3.7*waggle+7.4*dip-3.6*tuck-13*open+14*high
  const startRise=21.4-3.9*coil+.64*waggle-5.9*dip-1.16*tuck+4*open-8.3*high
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
  const impactAxis=axis(angle,-tilt)
  const meet=add(pt(x,-y+offset+drop,0),impactAxis,gripAt-sweetAt)
  const pathLock=swing?.swept?pathWeight(tau):0
  const batAt=swing?.swept?barrelPath(pitch,swing):null
  function localBat(bat){
    const point=add(bat.knob,bat.dir,gripAt)
    // Undo the pose's final reflection and stance offsets. Project the
    // same 33-inch shaft that was swept against the incoming baseball.
    return {axis:pt(sign*bat.dir.x,-bat.dir.y,bat.dir.z),
      grip:pt(sign*point.x-boxIn,-point.y,point.z-boxUp)}
  }
  // Speed the assisted barrel through the middle of the cut and let
  // it coast into extension. Keep the start, contact and finish times
  // fixed. The 3D sweep already integrates the selected speed.
  const speed=clamp(swing?.batMph??74,45,90)
  const snap=batAt?0:clamp(1-(tau/.112)**2)**3
  // On a centered cut the base keys move the barrel at about 49 mph.
  // About 40 mph of that is rotation around the hands at the 27" mark.
  const handTime=tau*(1+snap*(speed-49)/40)
  const loaded=[-.12,ready.x,ready.y,ready.z,startYaw,startRise]
  // After extension a steep attack carries the hands higher around the
  // lead shoulder. The bat coasts beyond the hands, then drops as the
  // wrists relax. Keep the impact window common to every finish.
  const carry=clamp((attack-.48*y)/22,-1,1)
  const wrap=[
    [.153,-42,-26-1.5*carry,12.8,174,44+4*carry],
    [.222,-49,-32-2*carry,5.4,240,27+3*carry],
    [.318,-48.3,-31.4-1.2*carry,.45,269+4*carry,6-3*carry],
    [.515,-47.1,-29.45-.7*carry,1.5,261,8],
    [.61,-41,-23,9,237,64],
    [.685,-32,-15,12,181,74],
    [.805,-18,-15.5,5,120,76],
    [.91,-17,-21,-9,166,82],
    [1.04,ready.x,ready.y,ready.z,360+startYaw,startRise],
  ]
  function swingPath(){
    if(tau<=-.12)return loaded.slice(1)
    if(tau>=wrap[1][0])return sample(tau,wrap)
    if(!batAt){
      const keys=[
        loaded,
        [-.077,-19.4,-22.8,-16.8,-111,21],
        [-.045,-16,mix(-16,meet.y,.36),-8.4,-86,1-tilt*.36],
        [-.021,mix(-15.4,meet.x,.55*(1-tight)),meet.y-2.2,meet.z-6.2,angle-38,-tilt-2+attack*.22],
        [0,meet.x,meet.y,meet.z,angle,-tilt],
        [.032,mix(meet.x,-20,.56),meet.y-3.4-attack*.08,10.8,angle+64,-tilt*.48+attack*.24],
        [.078,-28,-18-y*.2-attack*.13,16.5,113,18+attack*.29],
        ...wrap
      ]
      const values=sample(tau,keys)
      // Keep the hands inside the pitch. The extra speed comes from
      // releasing the barrel around the grip as the wrists uncock.
      if(snap)values[3]=sample(handTime,keys)[3]
      return values
    }
    // Match grip and shaft velocities at the edges of the collision
    // window. A crossfade between two independent swings can stall the
    // barrel and then accelerate it a second time after the ball is gone.
    const entering=tau<0
    const edge=entering?-SWEEP_WINDOW:SWEEP_WINDOW
    function key(dt){
      const {axis:a,grip:g}=localBat(batAt(swing.time+dt))
      return [g.x,g.y,g.z,Math.atan2(a.z,a.x)/rad,-Math.asin(a.y)/rad]
    }
    const values=key(edge),step=entering?.0001:-.0001
    const rate=key(edge+step).map((v,i)=>(v-values[i])/step)
    const join=[edge,...values]
    if(entering)return sample(tau,[loaded,[-.091,-19.5,-23.9,-18.6,-102,15],join],null,rate)
    return sample(tau,[join,[.092,-31,-18-y*.1-attack*.07,15.6,121,25+attack*.3],...wrap],rate)
  }
  let dir,center
  if(batAt&&Math.abs(tau)<=SWEEP_WINDOW){
    const bat=localBat(batAt(t))
    dir=bat.axis
    center=bat.grip
  }else{
    const [gx,gy,gz,yaw,elevation]=swingPath()
    dir=axis(yaw,elevation)
    center=pt(gx,gy,gz)
  }
  // Let the bottom wrist uncock as the swept barrel squares up. Keep
  // both glove centers fixed on the handle throughout the turn.
  const release=batAt?phase(tau,-.07,-.01)*(1-phase(tau,.02,.075)):0
  const grip=gripPose(dir,center,handTime,release)
  const {leadHand,trailHand,leadWrist,trailWrist,leadPalm,trailPalm}=grip

  // The pelvis starts opening at foot strike. The shoulders stay closed
  // for another beat, then catch up and turn past the hips in the finish.
  const hips=.26+.035*sway-.34*weight-.06*stride+.25*open-.08*high+(1-settle)*(
    1.34*phase(tau,-.119,.024)+.17*phase(tau,-.016,.145)-.07*phase(tau,.145,.37))
  // The legs take longer to rise than the hands take to turn over.
  const through=phase(tau,-.118,-.023)*(1-phase(tau,.045,.27))
  function posture(time,drive,through,weight,stride){
    const finish=phase(time,.02,.2)*(1-reset)
    // The pelvis brakes first. Let the shoulders catch up and carry
    // the hands around the front shoulder before relaxing into the finish.
    const wrap=phase(time,.042,.175)-.72*phase(time,.175,.43)
    const turn=mix(.54+.058*sway-.69*coil+.062*lowerHands-.046*tuck+.19*open-.11*high,
      1.95+.26*wrap,phase(time,-.094,.062)*(1-reset))
    const reach=phase(time,-.09,-.005)*(1-phase(time,.012,.096))
    const low=clamp(-y/14)*through
    // Sit deeper on a low inside pitch so the bottom elbow can clear the belt.
    const jam=batAt?phase(x,0,-12)*phase(y,-3,-17)*through:0
    const hip=pt(-38.3-1.1*weight+2.4*drive-1.7*open,
      -8.2+weight*1.65+low*3.8-drive*.85+.18*sway+1.38*open-.84*high,
      -7.1-4.4*weight+stride*1.9+drive*3.4+.88*sway+.82*open)
    const settleLegs=phase(time,.073,.24)*(1-reset)
    hip.y+=.5*settleLegs+jam*5.4+.48*rock+.24*lowerHands
    hip.z-=.65*settleLegs+jam*3.6
    // Briefly accept the remaining torque on the posted leg, then
    // recover over the instep without moving the planted toe.
    const brace=phase(time,.077,.154)*(1-phase(time,.154,.315))
    hip.y-=.35*brace
    hip.z+=.52*brace
    const lean=5.2+.38*lowerHands-.26*rock+1.7*coil+weight*.85+low*2.8+through*clamp(x*.19,-1.4,2.6)-finish*2.7
    const clear=swing?.swept?phase(y,-5,16)*through:0
    // The swept swing squares up deeper than the assisted animation.
    // Keep the head over the back side and leave the rear elbow room
    // to work inside the handle before extending through the ball.
    const inside=batAt?phase(time,-.102,-.014)*(1-phase(time,.01,.135)):0
    const back=.5+through*1.65+drive*.74-finish*2.9+clear*1.4+inside*4
    const fold=lean-clear*2.6-inside*1.65-jam*1.5
    const chest=add(hip,pt(fold,-Math.sqrt(17**2-fold**2-back**2)+bounce,-back))
    const slope=-.045+reach*.44+.15*drive-clear*.25-.16*jam
    const shoulderAxis=pt(-Math.sin(turn)*Math.cos(slope),-Math.sin(slope),Math.cos(turn)*Math.cos(slope))
    return {hip,chest,shoulderAxis,turn,reach,finish}
  }
  const body=posture(tau,drive,through,weight,stride)
  const {hip,chest,turn,reach}=body
  if(through>0){
    // Load into the reach needed at impact in advance. Let the hips
    // absorb part of a long reach without jerking the head at contact.
    const atPlate=posture(0,phase(0,-.12,.072),1,0,1)
    const target=batAt?localBat(batAt(swing.time,false)):{axis:impactAxis,grip:meet}
    const shift=overreach(atPlate,gripPose(target.axis,target.grip,0,batAt?1:0),25.35)
    const load=batAt?phase(tau,-.052,-.002)*(1-phase(tau,.015,.092)):through
    chest.x+=load*shift.x
    chest.y+=load*shift.y
    chest.z+=load*shift.z
    hip.x+=load*clamp(shift.x*.55,-2,2)
    hip.y+=load*clamp(shift.y*.5,0,2)
  }
  if(moving&&tau!==0){
    // Outside contact, round the hand path around the lead shoulder.
    // Translate the entire grip together so both hands stay on the bat.
    const offset=overreach(body,grip,26.65)
    const adjust=phase(Math.abs(tau),0,.014)*(1-pathLock)
    for(const point of [center,leadHand,trailHand,leadWrist,trailWrist]){
      point.x-=offset.x*adjust
      point.y-=offset.y*adjust
      point.z-=offset.z*adjust
    }
  }
  const knob=add(center,dir,-gripAt)
  const tip=add(knob,dir,33)
  // Tilt the belt over the braced front knee. The trailing knee stays
  // flexed through impact, then the rear hip rises as the hitter settles.
  const bank=.13*phase(tau,-.084,.022)*(1-phase(tau,.09,.385))-.10*phase(tau,.12,.32)*(1-reset)
  const hipAxis=pt(-Math.sin(hips)*Math.cos(bank),-Math.sin(bank),Math.cos(hips)*Math.cos(bank))
  const pelvis=add(hip,pt(0,4,0))
  const leadHip=add(pelvis,hipAxis,3.9),trailHip=add(pelvis,hipAxis,-3.9)
  const trailAnkle=rearFoot(pivot)
  const leadKnee=hinge(leadHip,leadAnkle,pt(1,0,.6+stride),17.8,16.4)
  const bend=pt(1-pivot*.65,0,-.25+pivot*1.75)
  const trailKnee=hinge(trailHip,trailAnkle,bend,17.8,16.4)
  // The flat shoe drawing foreshortens only in X. On the solid model the
  // heel also moves toward the camera as it turns around the planted toe.
  const {angle:heelRise,width}=cleatPose(pivot)
  const heelDepth=(sole.front*Math.cos(heelRise)-sole.depth*Math.sin(heelRise))*Math.sqrt(1-width*width)
  const trailHeel=add(trailAnkle,pt(0,0,-heelDepth))
  const pivotKnee=hinge(trailHip,trailHeel,bend,17.8,16.4)
  const neck=add(chest,pt(.64,-1.65,.52))
  const head=add(neck,pt(.86+reach*.36,-4.48+.56*reach,1.26))
  // Let the eyes pick up the trajectory first, then follow with the
  // helmet. The last part of the turn is anticipatory. Preserve the
  // contact pose for a beat before following the batted ball.
  const hold=1-phase(t,duration+.058,duration+.315)
  const read=phase(t,duration-.225,duration+.005)*hold
  const follow=phase(t,0,.118)*hold
  const sight=follow&&(game.sight??pitch?.position?.(Math.min(duration,t)))
  let pitchYaw=1.5,pitchElevation=0
  if(sight){
    const dx=sight.x*sign-head.x-boxIn,dy=-sight.y-head.y
    // Smooth the final few inches so a ball passing the face doesn't
    // drag the head through an abrupt 90-degree turn.
    const dz=Math.hypot(sight.z*12-boxUp-head.z,13)
    pitchYaw=Math.atan2(dz,dx)
    pitchElevation=Math.atan2(dy,Math.hypot(dx,dz))
  }
  let look=1.34-.23*glance-.024*sway-.49*read+.26*(pitchYaw-1.5)*follow
  let nod=.069+.19*glance+.022*rock+.15*read+.23*pitchElevation*follow
  const eyeX=clamp(.42*Math.sin(look-pitchYaw)*follow-.075*eyes,-.16,.16)
  const eyeY=clamp(.42*Math.sin(pitchElevation-nod)*follow+.078*eyes,-.09,.105)
  // Keep the chin down through contact. Then follow the same trajectory
  // shown on the field, with the eyes taking the last part of the turn.
  // Only rotate the head here. Its anchor always moves with the shoulders.
  if(result?.contact&&result.flight&&game.flightTime>0){
    const ball=trackedBall(game)
    const dx=ball.x*sign-boxIn-head.x,dz=ball.z*12-boxUp-head.z
    const elevationToBall=Math.atan2(ball.y+head.y,Math.hypot(dx,dz))
    const watch=phase(sinceImpact,.065,.32)*(1-reset)
    look=mix(look,clamp(Math.atan2(dz,dx),.58,2.22),watch)
    nod=mix(nod,clamp(.04-.74*elevationToBall,-.35,.25),watch)
  }
  const {leadShoulder,trailShoulder,leadElbow,trailElbow}=solveArms(body,grip,dir,{
    tau,handTime,drive,release,x,y,tight,swept:swing?.swept
  })
  const world={hip,leadHip,trailHip,leadAnkle,trailAnkle,leadKnee,trailKnee,trailHeel,pivotKnee,chest,neck,head,
    leadShoulder,trailShoulder,leadElbow,trailElbow,leadWrist,trailWrist,leadHand,trailHand,
    knob,tip,sweet:add(knob,dir,swing?.swept?swing.impact?.along??27:sweetAt)}
  const pose={style:playerStyle(settings),mirror,boxIn,boxUp,stance,turn,hips,look,tilt:nod,eyeX,eyeY,breath,blink,stride,pivot,lift,frontYaw,frontPitch,
    drive,tau,sinceImpact,sincePlant,sincePivot,batRoll:grip.batRoll,leadPalm,trailPalm,world}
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
