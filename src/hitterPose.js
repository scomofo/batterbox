// Catcher's camera. World distances are inches: X to first base, Y down
// from the middle of the strike zone, Z toward the mound. The entire body
// is mirrored at draw time, after converting the target to the hitter's side.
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
export const rearSpike=pt(-32.1,25.8,-14.5)
function rearFoot(pivot){
  const {angle,width}=cleatPose(pivot)
  const dx=width*(7.6*Math.cos(angle)-2.8*Math.sin(angle))
  const dy=7.6*Math.sin(angle)+2.8*Math.cos(angle)
  return add(rearSpike,pt(dx,dy,0),-1)
}

export function hitterPose(game,now=0){
  const {swing,pitch,t,settings,result}=game
  const mirror=settings.batter==='L'
  const sign=mirror?-1:1
  const connects=!!swing&&(result?.contact??game.connects)
  const duration=pitch?.duration??.42
  const impact=swing?(connects?duration:swing.time):duration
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
  const coil=phase(t,-.4,.125)*(1-settle)
  const plant=Math.max(phase(t,-.01,duration*.69),phase(tau,-.12,-.042))
  const stepBack=swing?phase(tau,.74,1.04):take
  const stride=plant*(1-stepBack)
  const lift=phase(t,-.28,.032)*(1-plant)+Math.sin(Math.PI*stepBack)*.14
  const bounce=Math.sin(now*.0029)*.39*(1-coil)
  const weight=coil*(1-stride)
  const ready=pt(-20.6-1.1*coil,-23-1.1*coil+bounce,-12-4.4*coil)
  const startYaw=-125-8*coil
  const startRise=64-9*coil+2*bounce
  const aim=(connects?pitch?.target:swing)??{x:0,y:0}
  const x=aim.x*sign,y=aim.y
  const attack=(swing?.attack??8)-8
  const tilt=clamp(24-y*.97,10,43)
  const timing=swing?clamp((duration-swing.time)*190,-14,14):0
  // High inside pitches require earlier extension. Clear the near shoulder
  // before taking the hands across the chest to the inside of the ball.
  const tight=phase(7-x,0,16)*phase(y,-3,11)
  const angle=mix(timing-x*.65,-24,tight)
  const axis=(yaw,elevation)=>pt(Math.cos(yaw*rad)*Math.cos(elevation*rad),-Math.sin(elevation*rad),Math.sin(yaw*rad)*Math.cos(elevation*rad))
  const gripAt=4.05
  const sweetAt=26.5+clamp(x*.5+(x-(swing?.x??0)*sign)*.22,-7.6,4.6)
  const offset=connects?clamp(.65+(y-swing.y)*.22,-1.2,1.5):0
  const meet=add(pt(x,-y+offset,0),axis(angle,-tilt),gripAt-sweetAt)
  const [gx,gy,gz,yaw,elevation]=sample(tau,[
    [-.12,ready.x,ready.y,ready.z,startYaw,startRise],
    [-.077,-20.4,-20.3,-13.5,-115,25],
    [-.045,-17.7,mix(-16,meet.y,.36),-9.6,-84,1-tilt*.4],
    [-.021,mix(-17.9,meet.x,.61*(1-tight)),meet.y-1.2,meet.z-5.6,angle-42,-tilt-2+attack*.22],
    [0,meet.x,meet.y,meet.z,angle,-tilt],
    [.032,mix(meet.x,-24,.56),meet.y-2.6-attack*.08,10,angle+65,-tilt*.48+attack*.24],
    [.069,-32,-15.6-y*.18-attack*.13,14.6,116,14+attack*.29],
    [.122,-44,-23.2,10.5,163,36],
    [.202,-48,-30.1,1.2,221,27],
    [.315,-45.5,-29.5,-3,269,8],
    [.515,-45.8,-28.5,-3,264,8],
    [.685,-31,-14,9,183,38],
    [.805,-19,-15.5,3,120,55],
    [.91,-18,-21,-9,166,82],
    [1.04,ready.x,ready.y,ready.z,360+startYaw,startRise],
  ])
  const dir=axis(yaw,elevation)
  const center=pt(gx,gy,gz)
  const knob=add(center,dir,-gripAt)
  const tip=add(knob,dir,33)
  const leadHand=add(center,dir,-1.72),trailHand=add(center,dir,1.72)

  const hips=-.08-.23*weight+phase(tau,-.117,.028)*(1-settle)*1.85
  const turn=-.29-.29*coil+(moving?phase(tau,-.099,.086)*(1-reset)*2.52:0)
  const reach=phase(tau,-.09,-.005)*(1-phase(tau,.012,.096))
  const low=clamp(-y/14)*reach
  const hip=pt(-35.6+drive*.9,-8.4+weight*1.5+low*4.2-drive*.8,-3.7-4.6*weight+stride*3+drive*2)
  const lean=5.8+low*3.2+reach*clamp(x*.13,-1,2)-drive*3
  let chest=add(hip,pt(lean,-Math.sqrt(17**2-lean**2)+bounce,-1.8+drive*1.4))
  const slope=.06+reach*.36+.12*drive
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
  const leadAnkle=pt(-32.9+2.4*lift-.6*stride,23-7*lift,8-3*lift+8*stride)
  const trailAnkle=rearFoot(pivot)
  const leadKnee=hinge(leadHip,leadAnkle,pt(1,0,.6+stride),17.8,16.4)
  const trailKnee=hinge(trailHip,trailAnkle,pt(1-pivot*.65,0,-.25+pivot*1.75),17.8,16.4)
  const leadShoulder=add(chest,shoulderAxis,7.55)
  const trailShoulder=add(chest,shoulderAxis,-7.55)
  const neck=add(chest,pt(1.15,-2,1.1))
  const head=add(neck,pt(1.25,-5.05,1.6))
  const look=1.33-.8*phase(t,duration-.23,duration+.01)*(1-phase(t,duration+.08,duration+.33))
  const nod=.075+.26*phase(t,duration-.21,duration)*(1-phase(t,duration+.03,duration+.32))
  function wrist(shoulder,hand){
    const delta=sub(hand,shoulder)
    return add(shoulder,norm(delta),clamp(length(delta)-1.58,3.5,24.4))
  }
  const leadWrist=wrist(leadShoulder,leadHand)
  const trailWrist=wrist(trailShoulder,trailHand)
  const recovery=phase(tau,.29,.49)*(1-phase(tau,.67,.9))
  const leadElbow=hinge(leadShoulder,leadWrist,pt(.5-1.4*drive,.85,1.4-.82*drive-1.46*recovery),13,11.5)
  const trailElbow=hinge(trailShoulder,trailWrist,pt(-.35,.58+.86*reach,-1.32+drive*2.1),13,11.5)
  const world={hip,leadHip,trailHip,leadAnkle,trailAnkle,leadKnee,trailKnee,chest,neck,head,
    leadShoulder,trailShoulder,leadElbow,trailElbow,leadWrist,trailWrist,leadHand,trailHand,
    knob,tip,sweet:add(knob,dir,sweetAt)}
  const pose={mirror,turn,hips,look,tilt:nod,stride,pivot,lift,drive,tau,world}
  for(const key in world)pose[key]=projectHitter(world[key])
  return pose
}
