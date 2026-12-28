// Pose in inches, in a right-handed pitcher's frame. X runs to the
// catcher's right, Y is up from the rubber and Z is toward home plate.
// Mirror *after* solving. All clocks are in seconds from ball release.
import { pitchingSole as sole } from './cleats.js'
import {pt,basis,add,sub,dot,unit,length,lerp,mul,mix,cross} from './mesh.js'
import {pitcherRoutine} from './prePitch.js'
import {releasePoint} from './physics.js'
import {johnson} from './johnson.js'
import {martinez} from './martinez.js'
import {skubal} from './skubal.js'
import {skenes} from './skenes.js'
import {degrom} from './degrom.js'
import {chapman} from './chapman.js'
import {scherzer} from './scherzer.js'
import {kikuchi} from './kikuchi.js'
import {valenzuela} from './valenzuela.js'
import {cole} from './cole.js'
import {openingPose,openingTime} from './deliveryForms.js'
import {ryan} from './ryan.js'
import {rivera} from './rivera.js'
import {koufax} from './koufax.js'
import {hubbell} from './hubbell.js'
import {hoffman} from './hoffman.js'
import {sutter} from './sutter.js'
import {niekro} from './niekro.js'
import {gibson} from './gibson.js'
import {glavine} from './glavine.js'
import {halladay} from './halladay.js'
import {maddux} from './maddux.js'

const rad=Math.PI/180, up=pt(0,1,0)
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
const ease=v=>clamp(v)**2*(3-2*clamp(v))
const ramp=(t,a,b)=>ease((t-a)/(b-a))
const sin=a=>Math.sin(a*rad),cos=a=>Math.cos(a*rad)

// Piecewise cubic interpolation with harmonic tangents. In particular,
// a constant interval (a cleat on the ground) stays exactly constant.
function channels(keys,t){
  let i=1
  while(i<keys.length-1&&keys[i][0]<t)i++
  const a=keys[i-2]??keys[i-1],b=keys[i-1],c=keys[i],d=keys[i+1]??c
  const dt=c[0]-b[0],u=clamp((t-b[0])/dt)
  const tangent=(l,r)=>l*r>0?2*l*r/(l+r):0
  return b.slice(1).map((v,j)=>{
    j++
    const slope=(c[j]-v)/dt
    const m=tangent((v-a[j])/(b[0]-a[0]||1),slope)
    const n=tangent(slope,(d[j]-c[j])/(d[0]-c[0]||1))
    return mix(v,c[j],ease(u))+dt*u*(1-u)*(m*(1-u)-n*u)
  })
}

// The hips load over the rubber, then start down the slope while the
// shoulders are still closed. The stride leg braces before trunk rotation.
const body=[
  // sec   hip X, Y, Z   pelvis yaw, chest yaw, forward flex, lateral tilt
  [-1,      0,36,  3,     18, 23,  5,  0],
  [-.86,   -2,35,  3,     25, 32,  6, -1],
  [-.73,   -5,36,  4,     59, 67,  4, -1],
  // Drift at peak lift. Keep the ribs over the belt as the back
  // hip takes the load. The lead hip stays closed down the slope.
  [-.58,   -6,37,  5.9,   87, 88,  1, -2],
  [-.49, -6.6,37,  8.4,   94, 95,  0, -2],
  [-.37, -6.4,34.4,13.4,  92, 95,  0, -3],
  [-.27, -6.1,30,20.6,    85, 93, -2, -4],
  [-.19, -5.8,25.3,29,    66, 87, -6, -4],
  // Open the belt into foot strike. The chest accelerates later,
  // reaching its fastest turn while the forearm is still laid back.
  [-.142,-5.3,22.3,35,    40, 78, -7,  0],
  [-.118,-4.9,22.1,36.8,  26, 70, -5,  2],
  [-.09, -4.5,23.1,38.1,  12, 56, -1,  6],
  [-.05, -4.1,24.9,40.2,  -2, 27, 10, 12],
  [-.022,  -4,27,   42,  -10,  6, 22, 15],
  [0,      -4,28.7,44,   -15, -7, 31, 16],
  // Stay over a braced front knee as the back foot swings free.
  // The pelvis rises through the fold, then settles into the recovery.
  [.035,   -3,30.2,47,   -24,-29, 45, 17],
  [.09,    -1,32.15,51,   -37,-56, 59, 18],
  [.17,     2,33.6,53.5, -52,-71, 67, 16],
  [.24,     3,33.6,53.5, -55,-67, 64, 13],
  [.35,     4,33, 53,    -43,-48, 51,  9],
  [.48,     2,32, 53,    -24,-24, 33,  6],
  [.62,    -2,30.6,52,     0, -6,17,  3],
  [.77,    -4,31.4,50,    10,  4,10,  1],
  // Rock onto the rear cleat. Keep the hips above the support foot
  // while the other leg passes underneath on the way up the slope.
  [.94,  -5.9,31.1,46.8,    14,  7, 6, -1],
  [1.02,   -7,32.1,42,     9, 10, 5, -2],
  [1.09, -6.3,33.9,36,    -1, 12, 4, -1],
  [1.18,   -2,33.1,28,    -8,  8, 4,  1],
  [1.26,   .4,34.9,20,     1,  4, 5,  1],
  [1.36, -1.2,34.2,10,    14, 10, 6,  0],
  [1.43, -1.6,35.8, 5,    19, 17, 5, -1],
  [1.5,     0,36,   3,    18, 23, 5,  0]
]

// Ankle centres and cleat yaw / toe-down pitch. Hold the lead foot
// through the high kick and first step back toward the rubber.
const stride=[
  [-1,     6, 3,  6, 10, 0],
  [-.86,   6, 3,  6, 10, 0],
  [-.72,  -1,10, 14,-41,36],
  [-.59,  -7,25, 15,-81,32],
  [-.5,   -9,29, 15,-88,15],
  // Unfold down and out while the belt is still closed. Turn the
  // heel toward the plate as the knee softens to accept the load.
  [-.4,  -15,21, 19,-81, 8],
  [-.32, -21,12, 31,-71, 0],
  [-.23,-15.5,5, 51,-47,-11],
  [-.175, -2, 1, 59,-16,-9],
  [-.142,  5,-1.27, 61, -5,-4],
  [-.124,  5,-1.27, 61, -5, 0],
  [.95,      5,-1.27,61, -5, 0],
  [1.00,   4.6, 1.5, 59, -3, 8],
  [1.084,  2.7, 5.1, 40,  1,15],
  [1.145,  1.9, 3.9, 24,  4,13],
  [1.174,    2,1.53, 21,  5, 0],
  [1.37,     2,1.53, 21,  5, 0],
  [1.425,  3.5, 5.1, 14,  6,10],
  [1.49,     6,   3,  6, 10, 0]
]
const push=[
  [-1,    -6, 3,  0,-78, 0],
  [-.205, -6, 3,  0,-78, 0],
  [-.146, -6.5, 5,  1,-76,15],
  [-.10,  -8.5, 8,  3,-69,44],
  [-.05, -10.3, 9,  8,-58,65],
  [0,    -11.9,10, 14,-52,72],
  [.06,  -14,17, 21,-55,87],
  [.12,  -16,32, 27,-48,111],
  [.195, -19,44, 36,-30,130],
  [.26,  -21,42, 39,-24,124],
  [.37,  -22,30, 41,-30,98],
  [.5,   -17,12, 41,-25,57],
  [.62,   -9,.27, 39,-10, 0],
  [1.19,  -9,.27, 39,-10, 0],
  [1.23,  -8,3.7, 34, -8,11],
  [1.28,  -7,5.7, 19,-12,16],
  [1.335, -6,4.8,  3,-54, 7],
  [1.36,  -6,  3,  0,-78, 0]
]

// Intersect two spheres at a chosen bend plane. No frame history is
// needed, so a slow replay and a skipped frame give the identical pose.
function hinge(root,tip,pole,a,b){
  const span=sub(tip,root),dist=length(span),axis=unit(span)
  const bend=unit(add(pole,axis,-dot(axis,pole)))
  const along=(a*a-b*b+dist*dist)/(2*dist)
  return add(add(root,axis,along),bend,Math.sqrt(Math.max(0,a*a-along*along)))
}
function shoe(yaw,dip){
  return {toe:pt(sin(yaw)*cos(dip),-sin(dip),cos(yaw)*cos(dip)),right:pt(cos(yaw),0,-sin(yaw))}
}

// Ease into the shorter reach over a small distance. A sharp minimum
// here would snap a knee straight when the two lengths meet.
function shorter(a,b,width=1.5){
  return Math.min(a,b)-Math.max(0,width-Math.abs(a-b))**2/(4*width)
}

const thigh=17.9,shin=17.7
function reachSquared(bend){
  return thigh*thigh+shin*shin+2*thigh*shin*cos(bend)
}

// Finish the pitch before stepping into the turn. Freeze only the
// delivery keys while the feet and eyes follow the batted ball.
function followPlay(t,{impact,since,returning,side,ball}){
  const start=Math.max(.6,impact)
  const hold=Math.min(.95,Math.max(.74,start+.04))
  const span=2*(hold-start)
  const enter=clamp(t-start,0,span)
  // After the pivot, spread the uphill steps over the rest of the reset.
  const leave=Math.max(0,returning-.55)
  const back=(leave<.12?leave*leave/.24:leave-.06)/.99
  const pose=t<=start?t:start+enter*(1-.5*enter/span)+(1.5-hold)*back
  const weight=(in0,in1,out0,out1)=>ramp(since,in0,in1)*ramp(returning,out1,out0)
  const plant=Math.max(.69-impact,.09)
  // Leave a brief double support between steps. The front spikes anchor
  // the first turn and the back ones support the step around to face play.
  const rear=weight(plant,plant+.265,.29,.55)
  const front=weight(plant+.295,plant+.56,.01,.26)
  const body=weight(.18,.845,.02,.55)
  const watch=weight(.095,.6,0,.49)
  // Leave clearance for a line drive up the middle. A finite turning
  // radius prevents a half-turn in one frame when the ball passes overhead.
  const across=Math.hypot(166,Math.max(0,-side*ball.x+22)),depth=ball.z-49
  const bearing=Math.atan2(across,depth)/rad
  const elevation=Math.atan2(ball.y-61,Math.hypot(across,depth))/rad
  const open=side*body*clamp(.67*(bearing-50),34,65)
  const turn=side*body*clamp(bearing-50,34,113)
  const gaze=turn+side*watch*clamp(bearing-Math.abs(turn),0,65)
  const lift=watch*clamp(elevation,-31,48)
  const settle=body*Math.sin(3.7*since)
  return {pose,side,rear,front,body,open,turn,gaze,lift,settle}
}

function yawed(v,angle){
  const c=cos(angle),s=sin(angle)
  return pt(c*v.x-s*v.z,v.y,s*v.x+c*v.z)
}

function trunk(t,slot,coach,idle,play,style,shift=0,opening=null){
  const [x,y,z,hips,turn,flex,tilt]=opening?.body??channels(style.body,t)
  const plant=plants.get(style)
  let [ax,ay,az,yaw,pitch]=opening?.lead??channels(style.stride,t)
  let [bx,by,bz,twist,roll]=opening?.drive??channels(style.push,t)
  const load=ramp(t,-.32,-.045)*ramp(t,.23,.035)
  const low=clamp((55-slot)/85),high=clamp((slot-55)/35)
  const moving=ramp(t,-.86,-.47)*ramp(t,.85,.29)
  const start=opening?.start??style.body[0][0]
  const ready=1-ramp(t,start,start+.23)*ramp(t,1.5,1.22)
  // Leave scripted deliveries on their own set positions. For the
  // stock pitcher, ease out of the sign before the hands separate.
  const routine=style===standard&&ready?pitcherRoutine(idle,ready):null
  const breath=routine?.breath??ready*Math.sin(idle*1.85)
  const sway=routine?.sway??ready*Math.sin(idle*1.21)
  const sign=routine?.sign??0,rock=routine?.rock??0
  const [rise,apex,down,fall]=style.kick
  const kick=ramp(t,rise,apex)*ramp(t,down,fall)
  const scale=coach?.72:1
  const effort=coach?.48:1
  // Vary the gather by delivery, keeping it the same across the entire
  // pitch mix so the windup never gives away a hidden pitch selection.
  const gather=ramp(t,-.87,-.57)*ramp(t,-.21,-.45)
  const coil=coach?0:(high-1.4*low)*gather
  const open=play?play.open-hips*play.body:0
  const pelvis=hips+1.6*rock+5*coil-(coach?moving*18:0)+open
  const hip=pt(x+.36*sway+(4.3*low**2+shift)*load,y+(coach?moving*2.1:0)-.39*sign-.24*rock,z*scale)
  // Drift over the instep, load the rear glute and drive off the slope.
  // Scripted deliveries already supply their own centre-of-mass paths.
  // Finish the correction before the release fit or fast arm sweep.
  const sit=style===standard?
    effort*(1-(opening?.set??0))*ramp(t,-.51,-.325)*ramp(t,-.195,-.325):0
  hip.y-=.86*sit
  hip.z+=1.1*sit
  // The free hip rises with the stride knee. Let it settle as the
  // front leg takes the load and the trailing hip passes over it.
  const [liftStart,top,straighten,drop]=opening?.lift??style.kneeLift
  const lifting=ramp(t,liftStart,top)
  const lift=lifting*ramp(t,straighten,drop)
  const absorb=ramp(t,plant-.115,plant-.01)*ramp(t,-.024,plant+.018)
  const bank=effort*(13*lift-6*absorb-12*kick*ramp(t,0,.115))
  const axis=pt(cos(pelvis)*cos(bank),sin(bank),sin(pelvis)*cos(bank))
  const lead=pt(ax,ay,az*scale),drive=pt(bx,by,bz*scale)
  const tracks=t>.8&&walks.get(style)
  if(tracks){
    const [hx,hy,hz]=channels(tracks.hips,t)
    const blend=ramp(t,.8,.95)
    // Redirect the last two uphill steps while each foot is free.
    const base=opening?.reset?blend*(1-opening.set):blend
    drive.x=mix(channels(tracks.drive,t)[0],bx,opening?.reset?ramp(t,1.21,1.36):0)
    if(t>.96)lead.x=mix(channels(tracks.lead,t)[0],ax,opening?.reset?ramp(t,1.33,1.49):0)
    hip.x=mix(hip.x,hx+.36*sway,base)
    hip.y=mix(hip.y,hy,base)
    hip.z=mix(hip.z,hz,base)
  }
  // At the rubber the pitcher bends from the waist to see the sign.
  // Keep some flex in the knees, then load the back leg as the front
  // foot leaves. Use the same support on the last step back to the set.
  const stance=1-lifting*ramp(t,1.5,1.29)
  const standingHeight=3+Math.sqrt(reachSquared(16))
  hip.y+=stance*.76*(standingHeight-y)
  lead.y+=4.5*coil
  lead.x-=1.4*coil
  if(coach){
    const lift=ramp(t,-.86,-.55)*ramp(t,-.15,-.44)
    // The short set already has a reduced leg lift. Leave enough
    // clearance for the coach to bring the sock over the planted shoe.
    const compact=opening?.compact??0
    const clearance=Math.max(0,lead.y-2.3)
    lead.y-=mix(19,.62*clearance,compact)*lift
    lead.x+=8*lift*(1-compact)
    pitch*=1-.69*lift
    drive.x+=10*kick
    drive.z-=4.5*kick
    // The coach trails the spikes just above the dirt. Reduce the
    // height of the kick without pinning the toe to the slope.
    const trail=ramp(t,-.014,.048)*ramp(t,.61,.35)
    drive.y=mix(drive.y,8+(drive.y-8)*.25,trail)
    roll-=57*kick
  }
  // Pivot on the back spikes under load. As the heel comes up the
  // contact patch moves from the ball of the foot onto the toe.
  const scrape=ramp(t,plant-.17,plant-.05)*ramp(t,.066,-.014)
  for(const [ankle,dip] of [[lead,pitch],[drive,roll]]){
    const s=sin(dip),c=cos(dip)
    const clearance=Math.max(sole.tip*s+sole.tipDepth*c,sole.front*s+sole.frontDepth*c,sole.ball*s+3*c,3)
    const floor=clearance-.07*ankle.z
    ankle.y=Math.max(ankle.y,floor)
    // The pivot rolls across the spikes during the rocker step. Seat
    // the other cleat on the slope too, without pinning a rising foot.
    if(ankle===drive)ankle.y=mix(ankle.y,floor,Math.max(scrape,1-lifting))
    else ankle.y=mix(ankle.y,floor,stance*ramp(ankle.y-floor,2.4,1))
  }

  if(play){
    const {side,body,rear,front,settle}=play
    // Open around the planted leg, taking depth with the turning step
    // instead of pushing both feet sideways in lockstep. Lift the heel
    // and turn the cleat before the weight comes back onto the sole.
    function plantFoot(foot,sign,u){
      if(!u)return 0
      const z=(49+side*sign*11)*scale
      const clearance=1.65+.11*Math.abs(foot.z-z)
      const swing=Math.sin(Math.PI*u)
      foot.x=mix(foot.x,-2+side*4+sign*6,u)
      foot.z=mix(foot.z,z,u)
      foot.y=3-.07*foot.z+clearance*swing
      return swing
    }
    const rearLift=plantFoot(drive,-1,rear)
    const frontLift=plantFoot(lead,1,front)
    yaw=mix(yaw,-side*61+9,front)
    twist=mix(twist,-side*61-9,rear)
    pitch+=8*frontLift
    roll+=8*rearLift
    const transfer=rearLift-frontLift
    hip.x=mix(hip.x,-2+side*4,body)+2.25*transfer+.33*settle
    hip.z=mix(hip.z,49*scale,body)+(side<0?8*scale*(rear-front):0)
    hip.y=mix(hip.y,32.7,body)+.32*settle-.8*Math.sin(Math.PI*body)
  }

  // Absorb the plant on a flexed knee, then post up over the same
  // cleat. The heel can peel off the rubber while the front leg braces.
  const driveHip=add(hip,axis,-3.8),leadHip=add(hip,axis,3.8)
  const riseOfHip=3.8*axis.y
  const contact=ramp(t,plant-.11,plant-.025)*ramp(t,.34,.13)
  const extend=ramp(t,plant+.01,.016)
  // Allow the shin to reach forward while the heel is airborne.
  // Requiring a deep bend too soon pulls the pelvis down before plant.
  const leadReach=reachSquared(8+contact*ramp(t,plant-.046,plant)*(26-15*extend))
  const driveReach=reachSquared(8+contact*(20-10*extend)+17*kick)
  function settle(h,f,reach){
    const dz=h.z-f.z,dx=h.x-f.x
    return f.y+Math.sqrt(Math.max(.1,reach-dx*dx-dz*dz))
  }
  // Keep posting against the planted spikes through the trunk fold.
  // As the back hip comes around it shortens the horizontal span to
  // the front cleat. Recover that reach vertically instead of sitting
  // back down. Limit the correction for deep, low finishes, then
  // release it as the back foot swings around to take the weight.
  const post=ramp(t,0,.1)*ramp(t,.37,.17)
  if(post&&!coach){
    const support=settle(leadHip,lead,reachSquared(24))-riseOfHip
    const rise=-shorter(0,hip.y-support,.6)
    hip.y+=post*shorter(rise,2,.8)
  }
  hip.y=shorter(hip.y,settle(leadHip,lead,leadReach)-riseOfHip)
  // The back toe trails the pelvis. Drag it only as far as the leg
  // requires, then hand off to the pitcher's own recovery step.
  const drag=ramp(t,plant-.09,plant)*ramp(t,down,fall)
  if(drag>0){
    const span=Math.sqrt(Math.max(.1,driveReach-(hip.y-riseOfHip-drive.y)**2-(driveHip.x-drive.x)**2))
    const dz=driveHip.z-drive.z
    const slide=drag*(dz-shorter(dz,span,2.5))
    drive.z+=slide
    drive.y-=.07*slide*scrape
  }
  // Ease into full extension under load. When the trailing foot
  // reaches waist height the hip no longer needs to yield to it.
  const softness=.03+1.47*ramp(hip.y-riseOfHip-drive.y,0,9)
  hip.y=shorter(hip.y,settle(driveHip,drive,driveReach)+riseOfHip,softness)
  driveHip.y=hip.y-riseOfHip
  leadHip.y=hip.y+riseOfHip
  const brace=ramp(t,-.44,-.14)*ramp(t,.95,.68)
  // As the hips start downhill, the shin tracks over the instep before
  // turning toward the plate. Let each pitcher's descent set the timing.
  const descent=ramp(t,top,plant)*ramp(t,0,plant)
  const drivePole=pt(-1+.86*brace+.34*descent,-1.62*kick,
    .29+.62*descent+.85*ramp(t,-.19,.05)*ramp(t,1.5,1.2)-.77*kick)
  // Coordinate the lifted thigh and glove arm on a tight high kick.
  const guide=style.gather?channels(style.gather,t):[0,0,0,0]
  const [kneeUp,kneeForward,elbowLift,chin]=opening?.set?guide.map(n=>n*(1-opening.set)):guide
  const leadPole=pt(.32-1.42*lift-.25*brace,.27*lift+kneeUp,1-.72*lift+kneeForward)
  if(style===standard||tracks){
    const walk=tracks?ramp(t,.8,.96):ramp(t,.56,.82)
    const aligned=walk*ramp(t,1.48,1.29)
    drivePole.x=mix(drivePole.x,-.19,aligned)
    drivePole.z=mix(drivePole.z,1,aligned)
    leadPole.x=mix(leadPole.x,.06,aligned)
  }
  // A windup can start square to the plate or with both spikes across
  // the rubber. Aim each knee along its own shoe while taking the sign
  // and through the pivot. Blend out before the free leg turns over.
  drivePole.x=mix(drivePole.x,sin(twist),stance)
  drivePole.z=mix(drivePole.z,cos(twist),stance)
  // Keep the front knee tracking the turning shoe through extension.
  // Release that constraint before the thigh rotates over the plant.
  const reachOut=ramp(t,plant-.29,plant-.17)*ramp(t,plant-.015,plant-.08)
  const align=mix(stance,1,.68*reachOut)
  leadPole.x=mix(leadPole.x,sin(yaw),align)
  leadPole.z=mix(leadPole.z,cos(yaw),align)
  // The knee follows its own turning cleat, even when the torso has
  // already opened toward the outfield.
  const turnKnee=(pole,u)=>play?yawed(pole,.25*open+.75*play.side*61*u):pole
  const driveKnee=hinge(driveHip,drive,turnKnee(drivePole,play?.rear),thigh,shin)
  const leadKnee=hinge(leadHip,lead,turnKnee(leadPole,play?.front),thigh,shin)
  const a=shoe(yaw,pitch),b=shoe(twist,roll)

  // The torso tilts with the arm slot. A low slot has more forward flex
  // and a lower throwing shoulder. The head keeps its gaze on the plate.
  // The throwing shoulder follows the hips through the deceleration
  // arc. Let the trunk rebound just as the rear foot comes back down.
  const fold=effort*ramp(t,.115,.21)*ramp(t,.46,.225)
  const lean=tilt-.68*rock+load*(6*high-36*low**1.48)+.62*sway-1.9*fold
  const bend=flex+2.85*sign+.73*rock+load*(12*low-6*high)-kick*(1-effort)*48+2.7*fold-1.35*sit
  const yawChest=2.1*rock+turn*(1-(play?.body??0))+7*coil-(coach?moving*14:0)
  const spine=pt(sin(lean),cos(lean)*cos(bend),cos(lean)*sin(bend))
  const flank=pt(cos(lean),-sin(lean)*cos(bend),-sin(lean)*sin(bend))
  const front=cross(flank,spine)
  const shoulders=add(mul(flank,cos(yawChest)),front,sin(yawChest))
  const chest=add(hip,spine,20.65+.18*breath)
  const shoulder=add(chest,shoulders,-8.05),gloveShoulder=add(chest,shoulders,8.05)
  const head=add(chest,unit(add(spine,up,.22+.43*kick+.24*fold)),9.75)
  return {t,coach,plant,play,hip,driveHip,leadHip,driveKnee,leadKnee,driveAnkle:drive,leadAnkle:lead,
    driveToe:b.toe,driveRight:b.right,leadToe:a.toe,leadRight:a.right,
    chest,head,shoulder,gloveShoulder,spine,shoulders,breath,coil,
    blink:routine?.blink??0,idleYaw:routine?.yaw??0,idleLift:routine?.lift??chin,elbowLift,
    gripCheck:routine?.glove??0,sign,rock}
}

// Glove pocket relative to the sternum. Reach toward the target, then
// fold the elbow against the ribs as the throwing shoulder comes through.
const fielding=[
  // sec   centre              direction from wrist to pocket
  [-1,      0,-5,14,           -.25, 1,.18],
  [-.84,   -2,-6,14,           -.31, 1,.14],
  [-.62,  -10, 0,11,           -.46, 1,.25],
  [-.5,   -11, 1,10,           -.64, 1,.23],
  [-.36,  -10,-8,12,           -.7,.6,.22],
  [-.28,   -1,-9,19,           -.1,.3,1],
  [-.205,   5, 0,27,            .32,-.65,1],
  [-.155,   7, 0,31,            .32,-.65,1],
  [-.11,    8,-4,25,           -.26,.12,1],
  [-.064,   7,-7,15,           -.77,.12,.69],
  [-.018,   6,-8, 8,           -1,.42,.04],
  [.052,    5,-7, 6,           -.9,.43,-.3],
  [.17,     6,-7,-1,           -.61,.27,-1],
  [.29,     7,-8, 0,           -.62,.09,-1],
  [.52,    12,-17,6,           -.07,-1,.13],
  [.8,     12,-24,4,            .15,-1,.07],
  [1.11,   11,-21,11,         -.3,-.91,.32],
  [1.26,    9,-19, 7,         -.45,-.8,.52],
  [1.5,     0,-5,14,          -.25,1,.18]
]

// The humerus leads the forearm into layback. The hand accelerates around it and
// rolls down across the planted leg after separation.
const separation=[0,-.68,.67,.31,-.44,.89,.06]
const circle=[
  // sec   shoulder -> elbow     elbow -> wrist
  [-.39,     -.87,-.5,-.2,        .47,.22,.86],
  [-.305,    -.66,-.72,-.2,       .1,-1,.08],
  // Let the hand turn up behind the driving elbow as the hips open.
  // Preserve a bend through the turn from the low point into layback.
  [-.24,     -.66,-.47,-.56,     -.15,-.87,-.48],
  [-.185,    -.67,-.14,-.72,     -.8,-.02,-.22],
  [-.142,    -.74,.06,-.61,      -.39,.85,.01],
  [-.105,    -.87,.17,-.36,      -.09,.96,-.3],
  [-.078,    -.96,.25,-.12,       .08,.66,-.74],
  [-.055,    -.92,.32,.08,          0,.38,-1],
  [-.034,    -.78,.45,.45,       -.44,.46,-.82],
  [-.019,    -.69,.52,.57,       -.57,.71,-.52],
  separation,
  [.011,     -.695,.57,.45,      -.40,.68,.61],
  [.022,     -.66,.42,.62,       -.27,.32,.91],
  [.036,     -.59,.15,.79,       -.04,-.25,.97],
  [.052,     -.44,-.15,.89,       .33,-.64,.7],
  [.074,     -.15,-.46,.88,       .68,-.69,.24],
  // Decelerate outside the lead knee. The forearm travels farther
  // across the body while the upper arm starts back toward the ribs.
  [.103,      .19,-.72,.67,       .78,-.6,-.16],
  [.146,      .32,-.80,.48,       .75,-.47,-.47],
  [.186,      .29,-.85,.43,       .66,-.49,-.56],
  [.246,      .12,-.91,.38,       .54,-.58,-.54],
  [.317,     -.16,-.92,.35,       .4,-.86,-.32],
  [.4,       -.4,-.88,.28,        .13,-.98,-.12],
  [.5,       -.5,-.86,.09,       -.13,-.98,.14],
  [.61,      -.44,-.89,.06,      -.09,-.94,.33],
  [.77,      -.31,-.94,.04,       .05,-.91,.36],
  // Keep the fingers outside the thigh as the knees pass each other,
  // then flex the elbow to lift the hand in front of the belt.
  [1.09,     -.29,-.95,-.12,      -.045,-.94,.36],
  [1.19,     -.32,-.94,.045,      -.07,-.76,.68],
  [1.28,     -.27,-.96,.1,        .12,-.47,.88],
  [1.37,     -.24,-.95,.15,      .49,-.12,.8],
  [1.5,      -.29,-.89,.26,       .4,.62,.61]
]

const standard={body,stride,push,fielding,circle,split:[-.38,-.30],
  kneeLift:[-.82,-.6,-.18,-.43],kick:[-.05,.16,.61,.25],realtime:.32}
const motions=new Map(Object.entries({
  skubal,skenes,cole,degrom,chapman,kikuchi,scherzer,valenzuela,ryan,martinez,maddux,rivera,johnson,koufax,glavine,halladay,niekro,gibson,sutter,hubbell,hoffman
}))

// The shared four-step return in the older clips has the same footfall
// times but different release and set positions. Fit the walk between
// those anchors without moving either cleat during a planted interval.
// Crossover finishes have their own footfalls and skip this adjustment.
function returnTracks(style){
  const front=style.stride.find(row=>row[0]===.96)
  const rear=style.push.find(row=>row[0]===.96)
  if(!front||!rear)return null
  const [,fx,,fz]=front,[,rx,,rz]=rear
  const [start]=channels(style.push,.8)
  const [lead]=channels(style.stride,1.164)
  const [sx]=channels(style.stride,1.5),[dx]=channels(style.push,1.5)
  const [hx,hy,hz]=channels(style.body,1.5)
  const back=clamp(fx-14,rx,rx+14)
  const next=clamp(lead,back+8,back+12)
  return {
    drive:[[.8,start],[.96,back],[1.164,back],[1.32,dx]],
    lead:[[.96,fx],[1.164,next],[1.32,next],[1.49,sx]],
    hips:[[.8,...channels(style.body,.8).slice(0,3)],
      [.96,mix(fx,back,.55),30,(fz+rz)/2],
      [1.065,back+2.8,32.8,rz+6],
      [1.164,(back+next)/2,33.6,27],
      [1.246,next-2.5,34.8,21],
      [1.32,(next+dx)/2,33.8,14],
      [1.395,dx+3,35,mix(14,hz,.61)],
      [1.5,hx,hy,hz]]
  }
}
const walks=new Map(Array.from(motions.values(),style=>[style,returnTracks(style)]))

// The final stride key before release is the first fully planted pose.
const plants=new Map([standard,...motions.values()].map(style=>
  [style,style.stride.findLast(key=>key[0]<0)[0]]))

// Round forward to the next study tick so the stop never precedes plant.
export function plantTime(motion){
  return Math.ceil(plants.get(motions.get(motion)??standard)*200)/200
}

// Stretch the early gather to fit the selected windup. Ease the rate back
// to 1× before the arm comes through, keeping the release on its own clock.
export function deliveryTime(dt,windup,motion,form,rhythm){
  const style=motions.get(motion)??standard
  const start=openingTime(style,form)
  // Vary the gather, retaining the chosen total delay and the exact
  // clock from the start of the arm acceleration through flight.
  if(rhythm?.tempo&&dt<-.33){
    const u=clamp((-dt-.33)/(windup-.33))
    dt+=rhythm.tempo*16*u*u*(1-u)*(1-u)
  }
  const sync=Math.min(form==='Stretch'?.75:style.realtime,Math.max(.22,windup+start*.45))
  if(dt>=-sync)return dt
  const gather=-start-sync,available=windup-sync
  const remaining=-dt-sync
  // Integrate a linear change in rate through the end of the gather.
  // Limit the blend to keep the start moving on even the longest setting.
  const blend=Math.min(.32,available*.55,gather*.7)
  const rate=(gather-blend/2)/(available-blend/2)
  const ease=remaining>=blend?blend/2:remaining*(1-remaining/(2*blend))
  return -sync-rate*remaining-(1-rate)*ease
}

const upper=13.8,lower=12.6,palm=4.5

// Carry a perpendicular vector through the shortest rotation from one
// unit direction to another. The reference must not oppose the target.
function transport(v,from,to){
  return add(v,add(from,to),-dot(v,to)/(1+dot(from,to)))
}

// Leave room for a bent wrist even at full extension. Ease through
// the last two inches at either end so the elbow never snaps to a stop.
function gloveReach(distance){
  const min=11.3,max=upper+lower+palm-1.6
  if(distance<min+2)return min+2*clamp((distance-min+2)/4)**2
  if(distance>max-2)return max-2*clamp((max+2-distance)/4)**2
  return distance
}

// Broadcast keys locate the pocket relative to the plate. During a deep
// turn that point can fall behind the ribs. Keep both hands over the
// front of the jersey until they part, preserving the pump up the spine.
function gatherPocket(p,{split:[split,free],pullover},target){
  const weight=1-ramp(p.t,split,free+.095)*ramp(p.t,1.5,1.3)
  if(!weight)return target
  const front=cross(p.shoulders,p.spine)
  const across=dot(target,p.shoulders),ahead=dot(target,front),height=dot(target,p.spine)
  // Make room for a high kick. As the knee comes up, the mitt rides
  // above it and the glove elbow opens around the outside of the leg.
  const knee=sub(p.leadKnee,p.chest)
  const lift=ramp(dot(knee,p.spine),-14,-7)*ramp(across,-1,7)
  const outside=lift*ramp(dot(knee,p.shoulders),8,12)
  p.elbowLift+=24*lift*weight
  const rise=5*lift*ramp(height,4,-1)
  // Once the hands clear the brim they can come back over the head.
  const high=ramp(height,9,19)
  const side=shorter(across,9+3*high+5*outside,6)-across
  // A full pullover is keyed around the crown and behind the neck.
  // Release the jersey constraint during this part of the overhead arc.
  p.pullover=pullover?ramp(p.t,pullover[0],pullover[1])*ramp(p.t,pullover[3],pullover[2]):0
  const depth=-shorter(-ahead,-11.5+5*high-3*lift*(1-high),5)-ahead
  return add(add(add(target,p.shoulders,side*weight),front,depth*weight*(1-p.pullover)),p.spine,rise*weight)
}

// Behind the cap the forearms point back toward the neck. Carry
// the elbows up and apart from a vertical reference so that the
// bend plane stays well-defined as the hands pass behind the head.
function armPole(p,rest,axis,side){
  const front=cross(p.shoulders,p.spine)
  const normal=transport(rest,front,axis)
  if(!p.pullover)return normal
  const raised=add(mul(p.shoulders,side*.9),front,.62)
  return lerp(normal,transport(raised,p.spine,axis),p.pullover)
}

// The trailing elbow hangs below and just outside its shoulder. Carry
// that bend plane up with the arms on an overhead windup.
function gatherPole(p,inside){
  const rest=add(mul(p.shoulders,-.53),p.spine,-.85)
  return armPole(p,rest,unit(sub(inside,p.shoulder)),-1)
}

function field(p,style,opening){
  const {t,gloveShoulder:shoulder,shoulders,spine}=p
  const [x,y,z,u,v,w]=opening?.glove??channels(style.fielding,t)
  const target=gatherPocket(p,opening?.set?{split:style.split}:style,pt(x-.75*p.gripCheck-.62*p.rock,
    y+p.breath*.6+3*p.coil+2.6*p.gripCheck-1.8*p.sign+.71*p.rock,
    z-1.52*p.gripCheck-.83*p.sign))
  if(p.play){
    target.y+=p.play.body*7+p.play.settle
    target.z+=p.play.body*6
  }
  const front=cross(shoulders,spine)

  // As the shoulders turn over the braced leg the glove comes in
  // under the lead pec. Keep the deeper sweeps into the finish.
  const tuck=ramp(t,-.092,.04)*ramp(t,.41,.16)
  const ribs=add(add(mul(shoulders,5),spine,-7.5),front,10)
  // A deep forward fold tips this shoulder up. Let the glove settle
  // under its own weight as the shoulder rises.
  ribs.y-=6*spine.z
  const goal=add(p.chest,lerp(target,ribs,tuck*.5*ramp(length(target),24,11)))
  const offset=sub(goal,shoulder),axis=unit(offset)
  p.glove=add(shoulder,axis,gloveReach(length(offset)))

  // Lead with the elbow as the hands part. Carry the bend plane with
  // the chest through the turn and clear the ribs during the tuck.
  const lead=ramp(t,Math.max(style.split[0],-.46),-.204)*ramp(t,-.01,-.156)
  const angle=34+p.elbowLift+43*lead+(p.coach?17:11)*ramp(t,-.055,.106)*ramp(t,.68,.39)
  const rest=add(mul(shoulders,sin(angle)),spine,-cos(angle))
  const pole=armPole(p,rest,axis,1)

  // The keys give the pocket and a preferred finger direction. Bend
  // the wrist off the elbow-pocket line by at most 2.3 inches. Shorten
  // the reach of that triangle before solving the elbow a second time.
  const straight=hinge(shoulder,p.glove,pole,upper,lower+palm)
  const along=unit(sub(p.glove,straight))
  const dir=unit(pt(u,v,w))
  const bend=mul(add(dir,along,-dot(dir,along)),2.3)
  const square=dot(bend,bend)
  const hand=Math.sqrt(palm*palm-square)
  const span=hand+Math.sqrt(lower*lower-square)
  p.gloveElbow=hinge(shoulder,p.glove,pole,upper,span)
  const fore=unit(sub(p.glove,p.gloveElbow))
  p.gloveWrist=sub(add(p.glove,fore,-hand),transport(bend,along,fore))

  // Roll the glove around the forearm. An axis tied to the elbow
  // remains defined even when the fingers point at the camera.
  const normal=unit(cross(fore,sub(p.gloveElbow,shoulder)))
  const twist=-11-12*lead+26*tuck+7*p.gripCheck
  const back=add(mul(normal,cos(twist)),cross(fore,normal),sin(twist))
  p.gloveBack=transport(back,fore,unit(sub(p.glove,p.gloveWrist)))
}

// Drive pronation from the arm clock. A fixed camera axis would
// make the palm flip over as the pitching forearm points at the plate.
// Rotate the reference vectors in the same plane as the pitcher's arm.
function palmHint(t,angle){
  const breakHands=ease((t+.34)/.164)
  const cock=ease((t+.13)/.07)*ease((-.022-t)/.032)
  const whip=ease((t+.009)/.036)
  const roll=ease((t-.016)/.062)
  // Complete the roll ahead of a high hand rebound so the palm
  // reference doesn't line up with the returning forearm.
  const down=ease((t-.116)/.24)
  const reset=ease((t-.368)/.312)
  const x=-.23*cock+.19*whip-1.17*roll+.74*down
  const y=.38*cock-whip+.83*roll+.17*down
  const z=1-whip-.74*roll-.26*down
  const c=cos(angle),s=sin(angle)
  return lerp(pt(1,0,0),pt(x*c-y*s,x*s+y*c,z),breakHands*(1-reset))
}

// After the ball is free the hand flexes toward the palm, then falls
// toward the little finger as the forearm turns across the lead leg.
// Rotate the palm with the wrist so the fingers never spin on their own.
function finishHand(p,fore,angle){
  const t=p.armTime
  const [normal,thumb]=basis(fore,palmHint(t,angle))
  p.throwPalm=normal
  if(t<=0||t>=.42)return
  const flex=24*ramp(t,.002,.034)*ramp(t,.132,.036)+13*ramp(t,.054,.138)*ramp(t,.42,.21)
  const fall=18*ramp(t,.065,.152)*ramp(t,.41,.22)
  const bent=add(mul(fore,cos(flex)),normal,sin(flex))
  p.throwPalm=add(mul(normal,cos(flex)),fore,-sin(flex))
  p.ball=add(p.wrist,add(mul(bent,cos(fall)),thumb,-sin(fall)),palm)
}

function releasePole(slot,axis){
  // Keep a stable plane even when the arm points straight at the viewer.
  // This sets the elbow bend plane at the instant of release.
  const z=unit(cross(axis,pt(-sin(slot),-cos(slot),0)))
  const y=cross(z,axis)
  const turn=39
  return add(mul(z,sin(turn)),y,cos(turn))
}

// A single release solution is shared by the lens and the live arm.
// Leave a small bend in the elbow even at full extension. Z follows
// from reach, including the measured X/Y offsets for tracked pitches.
function releaseFrame(slot,coach,aim,style){
  let start=trunk(0,slot,coach,0,null,style)
  const target=aim??releasePoint('R',slot)
  const x=target.x,y=aim?target.y:target.y+30
  // A manual slot or height can place the target outside a filmed
  // delivery's reach. Load the hips toward that side during the stride,
  // leaving room for the hand to extend ahead of the shoulder.
  const span=Math.sqrt(Math.max(0,29.75**2-(y-start.shoulder.y)**2))
  const shift=Math.min(0,x-start.shoulder.x+span)
  if(shift)start=trunk(0,slot,coach,0,null,style,shift)
  const dx=x-start.shoulder.x,dy=y-start.shoulder.y
  const z=start.shoulder.z+Math.sqrt(Math.max(.01,reach*reach-dx*dx-dy*dy))
  const ball=pt(x,y,z)
  const off=sub(ball,start.shoulder)
  const pole=releasePole(slot,unit(off))
  const tip=add(start.driveAnkle,start.driveToe,sole.tip)
  const dragEnd=add(tip,cross(start.driveToe,start.driveRight),-sole.tipDepth)
  return {off,pole,shift,dragEnd,ball,shoulder:start.shoulder}
}

// Shoulder to grip, expressed in the pitcher's frame. The forearm, palm
// and upper arm remain rigid even while the elbow rolls around that line.
const reach=30.25
const throwLength=lower+palm
const straight=Math.sqrt(upper**2+throwLength**2+2*upper*throwLength*cos(16))
const depthAxis=pt(0,0,1)

function armDirections(style,time,slot){
  const [x,y,z,u,v,w]=channels(style.circle,time)
  const angle=(55-slot)*ramp(time,-.28,-.1)*ramp(time,.115,.028)
  const c=cos(angle),s=sin(angle)
  const rotate=(x,y,z)=>unit(pt(x*c-y*s,x*s+y*c,z))
  const a=rotate(x,y,z), b=rotate(u,v,w)
  return {a,b,off:add(mul(a,upper),b,throwLength),angle}
}

// Cross release on one continuous arc. Join the keyed circle with its
// own tangent at each end so there is no second acceleration as the
// forearm passes the camera. Work relative to the moving shoulder.
function whip(p,slot,release,velocity,style,stop){
  const time=p.armTime
  // The arm coasts through separation. Bias the middle of the return
  // toward uniform travel without changing either endpoint or tangent.
  const phase=time/stop
  const returning=time>0
  const bias=returning?1.25*ramp(p.armRate,.51,.91):0
  const factor=1+bias*phase*(1-phase)**2*(1-2*phase)
  const u=phase*factor,weight=ease(u)
  const edge=armDirections(style,stop,slot)
  const before=armDirections(style,stop-.0001,slot)
  const after=armDirections(style,stop+.0001,slot)
  const slope=mul(sub(after.off,before.off),5000)
  const axis=unit(release.off)
  const ray=velocity.ray??depthAxis
  // Windups in an arsenal share the same arm action. Only let the real
  // outgoing velocity affect the final frames before the ball is free.
  const v=p.t<-.006?lerp(pt(60,-75,p.coach?1056:1670),velocity,ramp(p.t,-.029,-.006)):velocity
  const travel=add(sub(release.shoulder,p.shoulder),v,p.t)
  // The last of the ball speed comes from wrist and finger action.
  // At a high extension, driving the entire hand at launch speed would
  // abruptly straighten the elbow. Limit radial speed along the line
  // of sight while preserving both screen components of the tangent.
  const radial=dot(travel,axis)
  // When the hand is out in front, more of its speed lies along
  // the extension axis. Allow that extra reach on deep deliveries.
  const limit=185+140*ramp(release.off.z,17,27)
  const rate=p.t?radial/p.t:0
  const extend=clamp(rate,-limit,limit)*p.t
  const clipped=(extend-radial)/Math.max(.12,dot(ray,axis))
  const step=add(travel,ray,clipped)
  // The leather can finish rolling along the finger pads even when
  // the rigid arm cannot supply the last of the launch velocity.
  if(!returning&&velocity.ray&&!p.grip)p.gripLag=clipped
  const lead=(1-u)*(1-u)*factor,tail=stop*u*u*(u-1)
  // Interpolate angles along the great circle between poses. A straight
  // chord would pass too close to the shoulder, causing the elbow and
  // hand to rush through the middle of the swing.
  const dest=unit(edge.off)
  const normal=unit(cross(axis,dest))
  const side=cross(normal,axis),exit=cross(normal,dest)
  const angle=Math.acos(clamp(dot(axis,dest),-1,1))
  const r=length(edge.off)
  // A slow arm can be overtaken by its own shoulder. As the torso
  // turns, keep the hand moving along the arc toward the lead knee.
  // Ease off the velocity constraint only after the ball has separated.
  const advance=dot(step,side)/reach
  const coast=returning?ramp(time,0,.0045)*ramp(p.armRate,.925,.66):0
  // A soft lower bound of one third of uniform angular travel. The
  // lead basis fades to zero with zero slope at the end of the arc.
  const arc=phase*angle
  const forward=coast?mix(advance,-shorter(-advance,-arc/3,arc/2),coast):advance
  const sweep=angle*weight+forward*lead+dot(slope,exit)*tail/r
  const pitch=dot(step,normal)*lead/reach+dot(slope,normal)*tail/r
  const tangent=add(mul(axis,Math.cos(sweep)),side,Math.sin(sweep))
  const endAxis=add(mul(tangent,Math.cos(pitch)),normal,Math.sin(pitch))
  // Roll off extension gradually as the elbow approaches straight.
  // Capping the entire span would freeze the elbow at 16 degrees, then
  // abruptly fold it as the hand comes across the chest.
  const delta=dot(step,axis)*lead
  const stretch=returning?delta/(1+Math.abs(delta)/(straight-reach)):delta
  const span=mix(reach,r,weight)+stretch+dot(slope,dest)*tail
  const end=add(p.shoulder,endAxis,returning?span:shorter(span,straight,.35))
  const endPole=unit(add(edge.a,dest,-dot(edge.a,dest)))
  const a=transport(release.pole,axis,endAxis)
  const b=transport(endPole,dest,endAxis)
  const turn=Math.atan2(dot(endAxis,cross(a,b)),dot(a,b))*weight
  const pole=add(mul(a,Math.cos(turn)),cross(endAxis,a),Math.sin(turn))
  const elbow=hinge(p.shoulder,end,pole,upper,throwLength)
  return {elbow,end}
}

// Keep the elbow leading the hand as the shoulder comes around the
// braced leg. The forearm can trail toward the first-base side without
// the elbow turning inside out. Soften the maximum fold on recovery.
function recover(p,end,elbow){
  const {shoulder,t}=p
  const weight=ramp(t,.05,.117)*ramp(t,.90,.67)
  if(!weight)return {elbow,end}
  const off=sub(end,shoulder),axis=unit(off)
  const radius=length(off)
  // Between about 16° and 68° of flexion. Avoid flipping the sleeve's
  // bend plane when two authored keys would line up the entire arm.
  const unfolded=-shorter(-radius,-25.7,.9)
  const span=mix(radius,shorter(unfolded,straight,.35),weight)
  end=add(shoulder,axis,span)
  const arm=sub(elbow,shoulder)
  const normal=unit(add(arm,axis,-dot(arm,axis)))
  const side=unit(cross(axis,depthAxis))
  const front=cross(side,axis)
  const pole=add(mul(side,.63),front,.78)
  const correction=weight*Math.max(ramp(dot(normal,side),.63,.25),ramp(radius,30.2,30.75))
  elbow=hinge(shoulder,end,lerp(normal,pole,correction),upper,throwLength)
  return {elbow,end}
}

function throwingArm(p,slot,release,velocity,style){
  const {shoulder,t}=p
  // A soft toss needs the full follow-through to return to the torso
  // clock. Catching up during deceleration gives the arm a second whip.
  const time=t>0?t*mix(1,p.armRate,ramp(t,.44,.125)):t
  p.armTime=time
  const {a,b,off,angle}=armDirections(style,time,slot)
  let elbow=add(shoulder,a,upper)
  let end=add(shoulder,off)
  // Accelerate from layback while the elbow leads. Joining the arc
  // only as the elbow straightens stalls the grip just before release.
  // Continue into the sweep across the knee, blending the recovery
  // constraint on both sides of the join to avoid a second wrist snap.
  const follow=.028*ramp(p.armRate,.48,.93)*ramp(slot,-35,10)
  const stop=time<0?-.06:.046+follow
  if(time/stop<1)({elbow,end}=whip(p,slot,release,velocity,style,stop))
  if(style!==standard&&time>.05)({elbow,end}=recover(p,end,elbow))
  // Keep the ball behind the mitt in the set and leg lift. Rotate both
  // bones toward the arm circle as the hands separate behind the hip.
  const [split,free]=style.split
  const leaving=ramp(t,split,free)
  const joined=1-leaving*ramp(t,1.5,1.12)
  p.holdingBall=t>=split+.03&&t<0
  if(joined>0){
    // Draw the grip up to six inches out of the pocket before the
    // throwing hand swings away. On the return the hands simply meet.
    const draw=6*4*leaving*(1-leaving)
    const inside=add(p.glove,p.gloveBack,-2-draw)
    const tucked=hinge(shoulder,inside,gatherPole(p,inside),upper,lower+palm)
    elbow=add(shoulder,unit(lerp(sub(elbow,shoulder),sub(tucked,shoulder),joined)),upper)
    end=add(elbow,unit(lerp(b,unit(sub(inside,tucked)),joined)),lower+palm)
  }
  p.elbow=elbow
  const fore=unit(sub(end,elbow))
  p.wrist=add(elbow,fore,lower)
  p.ball=end
  finishHand(p,fore,angle)
  if(p.holdingBall&&!p.grip){
    // Reference frame for aligning the held cover to the flight at t=0.
    const pivot=hinge(release.shoulder,release.ball,release.pole,upper,throwLength)
    const along=unit(sub(release.ball,pivot))
    const [normal,thumb]=basis(along,palmHint(0,55-slot))
    p.releaseGrip={along,normal,thumb}
  }
}

// At a 95 mph release the stock rig's shoulder contributes about 17 mph
// toward the plate. Scale only the arm's share to match slower throws.
export function armRateFor(mph,stature=1){
  return clamp((mph/stature-17)/(95-17),.38,1.2)
}

export function delivery(t,{armSlot=55,idle=0,coach=false,tracking=null,aim=null,motion,grip,armRate,form,rhythm,
  velocity=pt(60,-75,coach?1056:1670),radius=1.45}={}){
  const slot=clamp(armSlot,-30,90)
  const style=motions.get(motion)??standard
  const release=releaseFrame(slot,coach,aim,style)
  let play=null
  if(tracking?.ball&&style===standard&&tracking.impact<.94){
    play=followPlay(t,tracking)
    t=play.pose
    if(t>=1.5)play=null
  }
  t=clamp(t,openingTime(style,form),1.5)
  const opening=openingPose(style,t,form,rhythm,channels)
  const p=trunk(t,slot,coach,idle,play,style,release.shift,opening)
  p.motion=motion
  p.grip=grip
  p.knuckleball=grip==='knuckleball'
  p.cutter=grip==='cutter'
  p.releaseZ=release.ball.z
  p.dragEnd=release.dragEnd
  p.armSlot=slot
  p.armRate=style===standard?(armRate??armRateFor(coach?60:95)):1
  p.radius=radius
  field(p,style,opening)
  throwingArm(p,slot,release,velocity,style)
  if(p.play?.turn){
    // Rotate the solved arms with the chest as a unit, retaining both
    // elbow angles and the glove frame while the head leads the turn.
    const turn=p.play.turn
    for(const key of ['chest','head','shoulder','elbow','wrist','ball',
        'gloveShoulder','gloveElbow','gloveWrist','glove']){
      p[key]=add(p.hip,yawed(sub(p[key],p.hip),turn))
    }
    for(const key of ['gloveBack','throwPalm','shoulders','spine'])p[key]=yawed(p[key],turn)
  }
  return p
}
