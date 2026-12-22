// Pose in inches, in a right-handed pitcher's frame. X runs to the
// catcher's right, Y is up from the rubber and Z is toward home plate.
// Mirror *after* solving. All clocks are in seconds from ball release.
import {pt,basis,add,sub,dot,unit,length,lerp,mul,mix,cross} from './mesh.js'
import {releasePoint} from './physics.js'
import {johnson} from './johnson.js'
import {martinez} from './martinez.js'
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
  [-.58,   -6,37,  5,     87, 88,  1, -2],
  [-.49,   -6,37,  6,     94, 94, -1, -2],
  [-.37,   -5,35,9.5,     85, 90, -3, -4],
  [-.27,   -4,31, 18,     75, 85, -5, -5],
  [-.19,   -4,26,27.5,     59, 82, -7, -4],
  [-.142,  -4,23, 34,     39, 72, -7,  0],
  [-.09,   -4,24,37.5,     16, 51, -1,  6],
  [-.05,   -4,25, 40,      1, 28, 10, 12],
  [-.022,  -4,27,   42,   -9,  9, 22, 15],
  [0,      -4,28.7,44,   -15, -7, 31, 16],
  [.035,   -3,29.5,47,   -24,-32, 46, 17],
  [.09,    -1,31, 51,    -37,-56, 58, 16],
  [.17,     2,32,53.5,    -52,-68, 62, 13],
  [.24,     3,33,53.5,    -55,-62, 60, 10],
  [.35,     4,33, 53,    -43,-46, 50,  8],
  [.48,     2,32, 53,    -24,-24, 33,  6],
  [.62,    -2,30, 52,      0, -6, 17,  3],
  [.77,    -4,30, 48,     11,  5, 10,  0],
  [.95,    -3,31, 40,     34, 24,  5, -1],
  [1.10,    2,32, 26,     22, 18,  5,  0],
  [1.31,    0,35,  6,     15, 19,  6,  0],
  [1.5,     0,36,  3,     18, 23,  5,  0]
]

// Ankle centres and cleat yaw / toe-down pitch. Hold the lead foot
// through the high kick and first step back toward the rubber.
const stride=[
  [-1,     6, 3,  6, 10, 0],
  [-.86,   6, 3,  6, 10, 0],
  [-.72,  -1,10, 14,-41,36],
  [-.59,  -7,25, 15,-81,66],
  [-.5,   -9,29, 15,-88,71],
  [-.4,   -8,24, 17,-78,60],
  [-.32,  -6,14,26.5,-55,48],
  [-.23,   1, 8,46.5,-39,28],
  [-.175,  4, 3, 58,-14, 8],
  [-.142,  5,-1.27, 61, -5,-4],
  [-.124,  5,-1.27, 61, -5, 0],
  [.96,      5,-1.27, 61, -5, 0],
  [1.06,    10, 6, 40, 10,25],
  [1.164,    7,1.11, 27, 19, 0],
  [1.32,     7,1.11, 27, 19, 0],
  [1.402,    7, 6, 13, 16,14],
  [1.49,     6, 3,  6, 10, 0]
]
const push=[
  [-1,    -6, 3,  0,-78, 0],
  [-.205, -6, 3,  0,-78, 0],
  [-.146, -6, 5,  1,-76,15],
  [-.10,  -6, 8,  3,-69,44],
  [-.05,  -7, 9,  8,-58,65],
  [0,     -9,10, 14,-52,72],
  [.06,  -14,17, 19,-60,86],
  [.12,  -16,32, 22,-69,102],
  [.195, -19,43, 25,-37,126],
  [.26,  -19,42, 28,-28,129],
  [.37,  -20,31, 32,-41,99],
  [.5,   -20,12, 36,-42,58],
  [.61,  -14,.27, 39,-18, 0],
  [.788,   -14,.27, 39,-18, 0],
  [.874,   -13, 5, 33,-18,14],
  [.96,    -12,1.11, 27,-18, 0],
  [1.164,  -12,1.11, 27,-18, 0],
  [1.244,  -10, 6, 14,-48,20],
  [1.32,    -6, 3,  0,-78, 0]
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

// On a long fair hit the pitcher finishes over the front leg, then steps
// out of the lane to watch the play. Ease the pose clock into the balanced
// finish while the actual ball and the fielding steps keep their own time.
function followPlay(t,{impact,since,returning,side,ball}){
  // Very slow pitches reach the plate as the back cleat has already
  // begun its recovery step. Let it land before holding the pose.
  const start=Math.max(.59,impact)
  const hold=start<.76?Math.max(.72,start+.02):.96
  const span=2*(hold-start)
  const enter=clamp(t-start,0,span)
  const leave=Math.max(0,returning-.68)
  const pose=t<=start?t:start+enter*(1-.5*enter/span)+
    (leave<.18?leave*leave/.36:leave-.09)
  const weight=(in0,in1,out0,out1)=>ramp(since,in0,in1)*ramp(returning,out1,out0)
  const first=weight(.19,.56,.32,.68),second=weight(.5,.88,0,.36)
  const body=weight(.22,.84,.04,.63)
  const watch=weight(.12,.55,0,.49)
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
  return {pose,side,first,second,body,open,turn,gaze,lift,settle}
}

function yawed(v,angle){
  const c=cos(angle),s=sin(angle)
  return pt(c*v.x-s*v.z,v.y,s*v.x+c*v.z)
}

function trunk(t,slot,coach,idle,tracking,style,shift=0){
  const [x,y,z,hips,turn,flex,tilt]=channels(style.body,t)
  const plant=plants.get(style)
  let [ax,ay,az,yaw,pitch]=channels(style.stride,t)
  let [bx,by,bz,twist,roll]=channels(style.push,t)
  const load=ramp(t,-.32,-.045)*ramp(t,.23,.035)
  const low=clamp((55-slot)/85),high=clamp((slot-55)/35)
  const moving=ramp(t,-.86,-.47)*ramp(t,.85,.29)
  const start=style.body[0][0]
  const ready=1-ramp(t,start,start+.23)*ramp(t,1.5,1.22)
  const breath=ready*Math.sin(idle*1.85)
  const sway=ready*Math.sin(idle*1.21)
  const [rise,apex,down,fall]=style.kick
  const kick=ramp(t,rise,apex)*ramp(t,down,fall)
  const scale=coach?.72:1
  const effort=coach?.48:1
  // Vary the gather by delivery, keeping it the same across the entire
  // pitch mix so the windup never gives away a hidden pitch selection.
  const gather=ramp(t,-.87,-.57)*ramp(t,-.21,-.45)
  const coil=coach?0:(high-1.4*low)*gather
  const play=tracking?.play
  const open=play?play.open-hips*play.body:0
  const pelvis=hips+5*coil-(coach?moving*18:0)+open
  const hip=pt(x+.36*sway+(4.3*low**2+shift)*load,y+(coach?moving*2.1:0),z*scale)
  const axis=pt(cos(pelvis),0,sin(pelvis))
  const lead=pt(ax,ay,az*scale),drive=pt(bx,by,bz*scale)
  lead.y+=4.5*coil
  lead.x-=1.4*coil
  if(coach){
    const lift=ramp(t,-.86,-.55)*ramp(t,-.15,-.44)
    lead.y-=19*lift
    lead.x+=8*lift
    pitch*=1-.69*lift
    drive.x+=10*kick
    drive.y-=25*kick
    roll-=57*kick
  }
  // Pivot on the back spikes under load. As the heel comes up the
  // contact patch moves from the ball of the foot onto the toe.
  const scrape=ramp(t,plant-.17,plant-.05)*ramp(t,.066,-.014)
  for(const [ankle,dip] of [[lead,pitch],[drive,roll]]){
    const sole=Math.max(9.35*sin(dip)+1.67*cos(dip),8.12*sin(dip)+2.8*cos(dip),3)
    const floor=sole-.07*ankle.z
    ankle.y=Math.max(ankle.y,floor)
    if(ankle===drive)ankle.y=mix(ankle.y,floor,scrape)
  }

  // Clear the sightline for a long batted ball with a two-step shuffle.
  let step=0
  if(play){
    const {side,body,first,second,settle}=play
    // The near foot moves first. Turn each cleat while it is in the air
    // and plant on the actual slope before shifting weight onto that leg.
    const shuffle=(foot,sign)=>{
      const u=side===sign?first:second
      foot.x=mix(foot.x,-3+side*20+sign*8,u)
      foot.z=mix(foot.z,49+side*sign*12,u)
      foot.y=mix(foot.y,3-.07*foot.z,u)+5*Math.sin(Math.PI*u)
      return u
    }
    yaw=mix(yaw,-side*61+12,shuffle(lead,1))
    twist=mix(twist,-side*61-12,shuffle(drive,-1))
    hip.x+=side*(10*(first+second)+.58*settle)
    hip.z=mix(hip.z,49,body)
    hip.y+=2.65*body+.34*settle-1.85*Math.sin(Math.PI*body)
  }else if(tracking){
    const travel=Math.min(tracking.since-.14,.74-tracking.returning)
    const dir=tracking.side
    step=ramp(travel,0,.74)
    hip.x+=dir*23*step
    for(const foot of [drive,lead]){
      const delay=(foot===lead)===(dir>0)?0:.24
      const u=ramp(travel,delay,.5+delay)
      foot.x+=dir*23*u
      foot.y+=4*Math.sin(u*Math.PI)
    }
  }

  // Absorb the plant on a flexed knee, then post up over the same
  // cleat. The heel can peel off the rubber while the front leg braces.
  const driveHip=add(hip,axis,-3.8),leadHip=add(hip,axis,3.8)
  const contact=ramp(t,plant-.11,plant-.025)*ramp(t,.34,.13)
  const extend=ramp(t,plant+.01,.016)
  const leadReach=reachSquared(8+contact*(26-15*extend))
  const driveReach=reachSquared(8+contact*(20-10*extend)+17*kick)
  function settle(h,f,reach){
    const dz=h.z-f.z,dx=h.x-f.x
    return f.y+Math.sqrt(Math.max(.1,reach-dx*dx-dz*dz))
  }
  hip.y=shorter(hip.y,settle(leadHip,lead,leadReach))
  // The back toe trails the pelvis. Drag it only as far as the leg
  // requires, then hand off to the pitcher's own recovery step.
  const drag=ramp(t,plant-.09,plant)*ramp(t,down,fall)
  if(drag>0){
    const span=Math.sqrt(Math.max(.1,driveReach-(hip.y-drive.y)**2-(driveHip.x-drive.x)**2))
    const dz=driveHip.z-drive.z
    const slide=drag*(dz-shorter(dz,span,2.5))
    drive.z+=slide
    drive.y-=.07*slide*scrape
  }
  hip.y=shorter(hip.y,settle(driveHip,drive,driveReach))
  driveHip.y=leadHip.y=hip.y
  const [rock,top,straighten,drop]=style.kneeLift
  const lift=ramp(t,rock,top)*ramp(t,straighten,drop)
  const brace=ramp(t,-.44,-.14)*ramp(t,.95,.68)
  const drivePole=pt(-1+.86*brace,-1.62*kick,.29+.85*ramp(t,-.19,.05)*ramp(t,1.5,1.2)-.77*kick)
  const leadPole=pt(.32-1.42*lift-.25*brace, .27*lift,1-.72*lift)
  const driveKnee=hinge(driveHip,drive,open?yawed(drivePole,open):drivePole,thigh,shin)
  const leadKnee=hinge(leadHip,lead,open?yawed(leadPole,open):leadPole,thigh,shin)
  const a=shoe(yaw,pitch),b=shoe(twist,roll)

  // The torso tilts with the arm slot. A low slot has more forward flex
  // and a lower throwing shoulder. The head keeps its gaze on the plate.
  const lean=tilt+load*(6*high-36*low**1.48)+.62*sway
  const bend=flex+load*(12*low-6*high)-kick*(1-effort)*48
  const yawChest=turn*(1-(play?.body??0))+7*coil-(coach?moving*14:0)+step*16
  const spine=pt(sin(lean),cos(lean)*cos(bend),cos(lean)*sin(bend))
  const flank=pt(cos(lean),-sin(lean)*cos(bend),-sin(lean)*sin(bend))
  const front=cross(flank,spine)
  const shoulders=add(mul(flank,cos(yawChest)),front,sin(yawChest))
  const chest=add(hip,spine,20.65+.18*breath)
  const shoulder=add(chest,shoulders,-8.05),gloveShoulder=add(chest,shoulders,8.05)
  const head=add(chest,unit(add(spine,up,.22+.43*kick)),9.75)
  return {t,coach,plant,play,hip,driveHip,leadHip,driveKnee,leadKnee,driveAnkle:drive,leadAnkle:lead,
    driveToe:b.toe,driveRight:b.right,leadToe:a.toe,leadRight:a.right,
    chest,head,shoulder,gloveShoulder,spine,shoulders,step,breath,coil}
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
  [1.16,    7,-19,8,          -.47,-.8,.55],
  [1.5,     0,-5,14,          -.25,1,.18]
]

// The humerus leads the forearm into layback. The hand accelerates around it and
// rolls down across the planted leg after separation.
const separation=[0,-.68,.67,.31,-.44,.89,.06]
const circle=[
  // sec   shoulder -> elbow     elbow -> wrist
  [-.39,     -.87,-.5,-.2,        .47,.22,.86],
  [-.305,    -.66,-.72,-.2,       .1,-1,.08],
  [-.24,     -.66,-.47,-.56,     -.11,-.9,-.52],
  [-.185,    -.67,-.14,-.72,     -.74,-.47,-.62],
  [-.142,    -.74,.06,-.61,      -.78,.5,-.3],
  [-.105,    -.87,.17,-.36,      -.29,.86,-.48],
  [-.078,    -.96,.25,-.12,      -.11,.63,-.78],
  [-.055,    -.92,.32,.16,       -.19,.28,-1],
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
  [.146,      .32,-.84,.43,       .74,-.48,-.48],
  [.186,      .27,-.895,.35,      .63,-.53,-.57],
  [.246,      .11,-.925,.36,      .55,-.69,-.47],
  [.317,     -.16,-.92,.35,       .4,-.86,-.32],
  [.4,       -.4,-.88,.28,        .13,-.98,-.12],
  [.5,       -.5,-.86,.09,       -.13,-.98,.14],
  [.61,      -.44,-.89,.06,      -.09,-.94,.33],
  [.77,      -.31,-.94,.04,       .05,-.91,.36],
  [1.06,     -.22,-.95,.11,       .3,-.88,.56],
  [1.29,     -.27,-.97,.03,       .63,.02,.79],
  [1.5,      -.29,-.89,.26,       .4,.62,.61]
]

const standard={body,stride,push,fielding,circle,split:[-.38,-.30],
  kneeLift:[-.82,-.6,-.18,-.43],kick:[-.05,.16,.61,.25],realtime:.22}
const motions=new Map(Object.entries({
  ryan,martinez,maddux,rivera,johnson,koufax,glavine,halladay,niekro,gibson,sutter,hubbell,hoffman
}))

// The final stride key before release is the first fully planted pose.
const plants=new Map([standard,...motions.values()].map(style=>
  [style,style.stride.findLast(key=>key[0]<0)[0]]))

// Round forward to the next study tick so the stop never precedes plant.
export function plantTime(motion){
  return Math.ceil(plants.get(motions.get(motion)??standard)*200)/200
}

// Stretch the early gather to fit the selected windup. Ease the rate back
// to 1× before the arm comes through, keeping the release on its own clock.
export function deliveryTime(dt,windup,motion){
  const style=motions.get(motion)??standard
  const start=style.body[0][0]
  const sync=Math.min(style.realtime,Math.max(.22,windup+start*.45))
  if(dt>=-sync)return dt
  const gather=-start-sync,available=windup-sync
  const remaining=-dt-sync
  if(style===standard)return -sync-remaining*gather/available
  // Integrate a linear change in rate through the end of the gather.
  // Limit the blend to keep the start moving on even the longest setting.
  const blend=Math.min(.32,available*.55,gather*.7)
  const rate=(gather-blend/2)/(available-blend/2)
  const ease=remaining>=blend?blend/2:remaining*(1-remaining/(2*blend))
  return -sync-rate*remaining-(1-rate)*ease
}

const upper=13.8,lower=12.6,palm=4.5

// Carry a perpendicular vector through the shortest rotation from one
// unit direction to another. The glove stays in front or to the side
// of the chest, so the two axes never face opposite directions.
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

function field(p,style){
  const {t,gloveShoulder:shoulder,shoulders,spine}=p
  const [x,y,z,u,v,w]=channels(style.fielding,t)
  const step=style===standard?p.step:0
  const target=pt(x+step*8,y+p.breath*.6-15*step+3*p.coil,z)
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
  const angle=34+43*lead+(p.coach?17:11)*ramp(t,-.055,.106)*ramp(t,.68,.39)
  const rest=add(mul(shoulders,sin(angle)),spine,-cos(angle))
  const pole=transport(rest,front,axis)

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
  const twist=-11-12*lead+26*tuck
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
  const down=ease((t-.116)/.255)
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
  const tip=add(start.driveAnkle,start.driveToe,9.35)
  const dragEnd=add(tip,cross(start.driveToe,start.driveRight),-1.67)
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
  const u=time/stop,weight=ease(u)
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
  const limit=185
  const rate=p.t?radial/p.t:0
  const extend=clamp(rate,-limit,limit)*p.t
  const step=add(travel,ray,(extend-radial)/Math.max(.12,dot(ray,axis)))
  const lead=(1-u)*(1-u),tail=stop*u*u*(u-1)
  // Interpolate angles along the great circle between poses. A straight
  // chord would pass too close to the shoulder, causing the elbow and
  // hand to rush through the middle of the swing.
  const dest=unit(edge.off)
  const normal=unit(cross(axis,dest))
  const side=cross(normal,axis),exit=cross(normal,dest)
  const angle=Math.acos(clamp(dot(axis,dest),-1,1))
  const r=length(edge.off)
  const sweep=angle*weight+dot(step,side)*lead/reach+dot(slope,exit)*tail/r
  const pitch=dot(step,normal)*lead/reach+dot(slope,normal)*tail/r
  const tangent=add(mul(axis,Math.cos(sweep)),side,Math.sin(sweep))
  const endAxis=add(mul(tangent,Math.cos(pitch)),normal,Math.sin(pitch))
  const span=mix(reach,r,weight)+dot(step,axis)*lead+dot(slope,dest)*tail
  const end=add(p.shoulder,endAxis,shorter(span,straight,.35))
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
  const time=t>0?t*mix(1,p.armRate,ramp(t,.26,.11)):t
  p.armTime=time
  const {a,b,off,angle}=armDirections(style,time,slot)
  let elbow=add(shoulder,a,upper)
  let end=add(shoulder,off)
  // Start the final turn earlier for a long reach toward home.
  const stop=time<0?-.034-.026*ramp(release.off.z,12,29):.046
  const solved=time/stop<1?whip(p,slot,release,velocity,style,stop):
    style!==standard?recover(p,end,elbow):null
  if(solved){
    end=solved.end
    elbow=solved.elbow
  }
  // Keep the ball behind the mitt in the set and leg lift. Rotate both
  // bones toward the arm circle as the hands separate behind the hip.
  const [split,free]=style.split
  const joined=1-ramp(t,split,free)*ramp(t,1.5,1.12)
  p.holdingBall=t>=split+.03&&t<0
  if(joined>0){
    const inside=add(p.glove,p.gloveBack,-2)
    const tucked=hinge(shoulder,inside,pt(-.83,-1,-.23),upper,lower+palm)
    elbow=add(shoulder,unit(lerp(sub(elbow,shoulder),sub(tucked,shoulder),joined)),upper)
    end=add(elbow,unit(lerp(b,unit(sub(inside,tucked)),joined)),lower+palm)
  }
  p.elbow=elbow
  const fore=unit(sub(end,elbow))
  p.wrist=add(elbow,fore,lower)
  p.ball=end
  finishHand(p,fore,angle)
}

// At a 95 mph release the stock rig's shoulder contributes about 17 mph
// toward the plate. Scale only the arm's share to match slower throws.
export function armRateFor(mph,stature=1){
  return clamp((mph/stature-17)/(95-17),.38,1.2)
}

export function delivery(t,{armSlot=55,idle=0,coach=false,tracking=null,aim=null,motion,grip,armRate,
  velocity=pt(60,-75,coach?1056:1670),radius=1.45}={}){
  const slot=clamp(armSlot,-30,90)
  const style=motions.get(motion)??standard
  const release=releaseFrame(slot,coach,aim,style)
  if(tracking?.ball&&style===standard&&!coach&&tracking.impact<.94){
    const play=followPlay(t,tracking)
    t=play.pose
    tracking=t>=1.5?null:{play}
  }
  const p=trunk(clamp(t,style.body[0][0],1.5),slot,coach,idle,tracking,style,release.shift)
  p.motion=motion
  p.grip=grip
  p.knuckleball=grip==='knuckleball'
  p.cutter=grip==='cutter'
  p.releaseZ=release.ball.z
  p.dragEnd=release.dragEnd
  p.armSlot=slot
  p.armRate=style===standard?(armRate??armRateFor(coach?60:95)):1
  p.radius=radius
  field(p,style)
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
