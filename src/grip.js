import { gripCenters } from './swing.js'

// The origin is between the eyes. Axes are right, down, towards the mound.
// Solve in inches once for a right-handed hitter and mirror at projection.
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
const sub=(a,b)=>({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z})
const add=(a,b,t=1)=>({x:a.x+b.x*t,y:a.y+b.y*t,z:a.z+b.z*t})
const length=v=>Math.hypot(v.x,v.y,v.z)
const unit=v=>add({x:0,y:0,z:0},v,1/length(v))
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
  const pole={x:trail?-.04:-.12,y:1,z:.06}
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
  const {x,y,a,len}=pose
  // A portrait viewport crops the sides of the same view. Basing the focal
  // length on width alone would pull the elbows up into the phone picture.
  const eye={x:w*.5,f:Math.min(h*.69,Math.max(h*.53,w*.47))}
  eye.y=h*(w/h<.95?.545:.653)-eye.f*.55
  const hands=pose.hands??gripCenters.map(d=>({
    x:x+Math.sin(a)*d*len/33,y:y-Math.cos(a)*d*len/33,units:len/33
  }))
  const span=Math.hypot(hands[1].x-hands[0].x,hands[1].y-hands[0].y)
  const spacing=(gripCenters[1]-gripCenters[0])*(hands[0].units+hands[1].units)*.5
  const squeeze=clamp(span/spacing,0,1.28)
  const turn=pose.wristRoll??0
  const angle=Math.atan2(-Math.cos(a),-side*Math.sin(a))
  // The hands overlap in the image as the barrel points at the pitcher.
  // Offset each wrist toward its own elbow. The glove centers may pass
  // one another in projection, but the forearms must stay on their sides.
  const gap=(hands[1].x-hands[0].x)*-side
  const clearance=(.45*(hands[0].units+hands[1].units)-gap)*.5
  const arms=hands.map((hand,i)=>{
    const trail=i===1,palm=trail?-1:1
    const centerX=side<0?hand.x:w-hand.x,centerY=hand.y
    const units=hand.units
    const px=centerX-palm*Math.max(units*(trail?.65:.8),clearance)
    const py=centerY+units*(trail?.7:-.12+.46*turn)
    return {x:px,y:py,centerX,centerY,trail,palm,units,s:units/22,
      hand:(side<0)===trail?'R':'L'}
  })
  const bounds=arms.map(arm=>constraint(eye,arm,pose.drive??0,turn,(pose.depth??0)/33))
  const depth=Math.min(...bounds.map(b=>b.limit))
  for(const [i,arm] of arms.entries()){
    arm.joints=solve(bounds[i],depth,arm.trail)
    arm.elbow=project(eye,arm.joints.elbow)
    arm.shoulder=project(eye,arm.joints.shoulder)
    arm.theta=Math.atan2(arm.elbow.y-arm.y,arm.x-arm.elbow.x)
    // Orient the knuckles from the cuff and the grip's inclination. The
    // projected bat angle can change by 100 degrees in a few frames. Its
    // transverse component moves through the palms, not both wrists.
    const cuff=clamp(arm.theta-Math.PI/2,-.48,.48)
    const flex=.31*Math.sin(angle)
    arm.knuckles=.64*cuff-(arm.trail?.48:.08)+flex+.19*turn
  }
  return {arms,eye,angle,turn,squeeze}
}

function gradient(c,x0,y0,x1,y1,stops){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  for(const [at,color] of stops)g.addColorStop(at,color)
  return g
}
const fabric=[[0,'#d5a878'],[.035,'#576885'],[.14,'#354662'],[.47,'#182741'],[.86,'#0c1529'],[1,'#060f21']]
const gloveWhite=[[0,'#ffde9b'],[.09,'#fff7e0'],[.28,'#efeee8'],[.65,'#c6cdd5'],[.88,'#7b8594'],[1,'#273143']]
const strap=[[0,'#a9b9c7'],[.06,'#374665'],[.37,'#213150'],[.76,'#101c32'],[1,'#070f1d']]

// Sweep a tapered sleeve along the two bones. A cross section grows
// towards the lens; the canvas clips it naturally as it passes the eye.
function sleeve(c,arm,eye){
  const {wrist,elbow,shoulder}=arm.joints
  const point=(t,r)=>{
    const p=t<=1?add(wrist,sub(elbow,wrist),t):add(elbow,sub(shoulder,elbow),t-1)
    return {...project(eye,p),r:arm.units*r*wrist.z/Math.max(.6,p.z)}
  }
  const path=[[0,1.22],[.14,1.32],[.25,1.42],[.34,1.52],[.49,1.83],[.66,2.08],[.78,2.15],[.93,2.01],[1,1.92],[1.10,1.98],[1.26,2.38],[1.5,2.69],[1.8,2.84],[2,2.93]]
  const rings=[]
  for(const [t,r] of path){
    const p=point(t,r)
    if(t>1 && (t-1)*(elbow.z-shoulder.z)>elbow.z-.8)break
    rings.push(p)
    if(p.y-p.r>c.canvas.height || p.r>arm.units*12)break
  }
  const norm=(a,b)=>{
    const x=a.y-b.y,y=b.x-a.x
    const k=1/Math.max(.001,Math.hypot(x,y))
    return {x:x*k,y:y*k}
  }
  const edge=(i,k)=>{
    const a=rings[i], n=norm(rings[Math.max(0,i-1)],rings[Math.min(i+1,rings.length-1)])
    return {x:a.x+k*a.r*n.x,y:a.y+k*a.r*n.y}
  }
  const colors=(i,stops)=>{
    const a=edge(i,1),b=edge(i,-1)
    return gradient(c,a.x,a.y,b.x,b.y,stops)
  }
  const ribbon=(from,to,start,end,fill)=>{
    c.beginPath()
    for(let i=from;i<=to;i++){
      const p=edge(i,start); c.lineTo(p.x,p.y)
    }
    for(let i=to;i>=from;i--){
      const p=edge(i,end); c.lineTo(p.x,p.y)
    }
    c.closePath(); c.fillStyle=fill;c.fill()
  }
  const end=rings.length-1
  if(end<1)return
  c.save()
  for(let i=end-1;i>=0;i--){
    const top=rings[i],bot=rings[i+1]
    c.save()
    c.translate(bot.x,bot.y)
    c.scale(1.002,1.002)
    c.translate(-bot.x,-bot.y)
    const tone=colors(i,fabric)
    ribbon(i,i+1,1,-1,tone)
    c.strokeStyle=tone;c.lineWidth=1.4;c.stroke()
    c.restore()
    if(top.r<1)break
  }
  ribbon(0,end,.69,.73,'#0108186b')
  ribbon(0,end,.76,.77,'#91a9cf6b')
  const last=rings[end]
  ribbon(0,end,1,-1,gradient(c,arm.x,arm.y,last.x,last.y,[[0,'#06091495'],[.12,'#05091300'],[1,'#040714b0']]))
  c.restore()
}
const paths = new Map()
function paint(c, d, fill, stroke, width = 1) {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  const path = paths.get(d)
  if (fill) { c.fillStyle = fill; c.fill(path) }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(path) }
}
function shade(c, y0, y1, colors) {
  const gradient = c.createLinearGradient(0, y0, 0, y1)
  for (const [stop, color] of colors) gradient.addColorStop(stop, color)
  return gradient
}

// Grain-side leather cuffs follow the actual forearm, independent of the
// rotation of the bat. The strap closes around the outside of each wrist.
function wrist(c,arm){
  c.save()
  c.translate(arm.x,arm.y)
  c.rotate(Math.PI-arm.theta)
  c.scale(arm.s,arm.s)
  const leather=shade(c,32,-32,gloveWhite),navy=shade(c,32,-32,strap)
  paint(c,'M-16 -23 C12 -31 35 -27 57 -32 L70 -32 Q78 -1 69 33 L57 34 Q33 29 -5 25Z',leather,'#192533',1.7)
  paint(c,'M31 -28 Q53 -29 64 -32 Q74 -9 65 32 L30 29 Q37 0 31 -28Z',navy)
  paint(c,'M53 -31 Q63 -5 55 32 M59 -32 Q67 -7 61 33',null,'#acbbcc',1.15)
  paint(c,'M9 -23 Q25 -2 16 23 L28 23 Q34 1 9 -23', '#09132255')
  paint(c,'M23 -17 Q37 -11 44 -16 L48 13 Q30 19 21 13Z',leather,'#475568',1)
  paint(c,'M27 -11 L41 -9 L41 10 L24 8Z',navy)
  paint(c,'M29 -7 L33 -6 L37 6 L33 5Z','#ecf2fd')
  c.setLineDash([2,2.4])
  paint(c,'M69 -30 Q76 -4 68 32 M19 -21 Q27 0 21 23',null,'#303c4f',1.3)
  c.restore()
}

// Knuckles wrap over the far side of the handle on the lead glove. The
// back hand cups the underside, so its curled finger pads face the eye.
function glove(c,arm,{squeeze,turn}){
  const {centerX,centerY,trail,s}=arm
  c.save()
  c.translate(centerX,centerY)
  c.rotate(arm.knuckles)
  c.scale(s*(.56+.44*squeeze),s)
  const outline='#273142'
  const leather=shade(c,-38,35,gloveWhite)
  const trim=shade(c,-35,30,strap)
  if(!trail){
    c.translate(-2,-4+6*turn)
    // Taper from the little finger by the knob up to the index knuckle.
    paint(c,'M-44 -10 Q-47 -24 -35 -30 Q-29 -36 -18 -33 Q-11 -42 5 -37 Q15 -43 25 -36 Q41 -38 44 -23 L42 5 Q39 20 22 23 L-28 19 Q-44 13 -44 -10Z',leather,outline,2)
    for(let i=0;i<4;i++){
      c.save()
      c.translate(-31+20*i,[0,4,6,3][i])
      c.rotate(-.08+i*.065)
      const joint=gradient(c,-10,8,10,9,[[0,'#4b5462'],[.17,'#a7b0b5'],[.54,'#f1efe8'],[.83,'#babec0'],[1,'#49505f']])
      paint(c,'M-10 -4 L-8 21 Q-7 30 2 30 Q11 30 11 20 L9 -7Z',joint,outline,1.25)
      paint(c,'M-7 17 Q1 20 9 16 M-7 20 Q1 23 9 19',null,'#5d6a7e9c',1)
      c.restore()
    }
    paint(c,'M-42 -15 Q-42 -29 -26 -31 L-4 -35 Q13 -39 32 -32 L41 -24 Q38 -4 23 0 Q3 10 -18 11 Q-36 9 -44 3Z',leather)
    paint(c,'M-43 -20 Q-29 -28 -12 -29 L12 -31 Q32 -34 36 -19 L25 -13 Q3 -21 -17 -9 Q-34 0 -43 -6Z',trim)
    paint(c,'M-42 -15 Q-30 -11 -15 -20 Q2 -28 27 -25 L23 -22 Q7 -23 -11 -15 Q-28 -5 -42 -9Z','#dbe1e5')
    paint(c,'M-33 -3 L-25 8 M-15 -8 L-9 7 M4 -11 L10 3 M22 -14 L27 -7',null,'#717f8c',1.45)
    paint(c,'M-39 2 Q-32 17 -15 12 L24 0 Q0 18 -31 16Z','#27344a66')
    paint(c,'M20 -31 Q41 -39 46 -21 Q52 -1 39 16 L24 27 Q12 33 6 24 Q1 17 14 12 Q25 6 28 -4 Q31 -21 20 -31Z',leather,outline,1.5)
    paint(c,'M31 -25 Q44 -22 41 -9 Q42 10 18 20 L17 15 Q38 7 31 -25Z',trim)
    paint(c,'M16 13 L22 23 M29 5 L34 10',null,'#5a6572',1.45)
    c.setLineDash([1.3,2.5])
    paint(c,'M-35 -5 Q-6 -13 11 -14 M-31 5 Q-10 9 18 -2',null,'#465362',1.35)
  }else{
    c.translate(0,3-6*turn)
    paint(c,'M-44 3 C-44 -9 -33 -22 -21 -23 L28 -21 Q47 -15 41 11 Q35 38 12 40 L-17 35 Q-39 32 -44 3Z',leather,outline,1.8)
    paint(c,'M-40 7 Q-15 16 15 10 Q34 6 40 -5 L39 10 Q26 28 4 35 L-18 28 Q-36 25 -40 7Z',trim)
    paint(c,'M-29 19 Q-10 25 15 20 M-24 24 Q-12 30 8 26',null,'#95a3b899',1.4)
    for(const [i,y] of [-13,-19,-23,-19].entries()){
      c.save()
      c.translate(-31+20*i,y)
      c.rotate(-.16+i*.09)
      c.scale(1,.83)
      const finger=gradient(c,-11,0,11,1,[[0,'#5f6a7a'],[.12,'#b1b7c3'],[.38,'#f1f0e9'],[.75,'#d2d4d3'],[1,'#658099']])
      paint(c,'M-9 6 C-9 -5 9 -7 10 6 L11 24 Q12 38 2 40 Q-8 40 -10 31Z',finger,'#293447',1.45)
      paint(c,'M-8 12 Q-1 16 9 10 L10 15 Q1 19 -8 17Z','#152744')
      paint(c,'M-9 18 Q0 20 9 16 M-7 26 Q1 30 9 24',null,'#778192',1.2)
      paint(c,'M-7 6 Q-2 -3 6 3 M-7 21 L-6 24',null,'#fff9e6',1.8)
      c.restore()
    }
    // Thumb lies across the index pad and the side of the middle finger.
    paint(c,'M32 22 Q49 9 42 -5 C38 -19 15 -20 2 -19 Q-14 -19 -17 -9 Q-18 0 -7 2 Q16 2 16 20Z','#0a142981')
    paint(c,'M24 33 Q46 28 44 7 C43 -9 26 -18 5 -21 C-9 -24 -15 -18 -14 -10 Q-13 -3 1 -2 Q19 0 17 17Z',leather,outline,1.7)
    paint(c,'M21 29 Q38 21 37 8 Q35 -2 14 -8 Q30 6 21 29Z',trim)
    paint(c,'M3 -20 Q-3 -14 -1 -4 M12 -17 Q9 -14 8 -4 M29 29 Q44 16 41 7',null,'#65758a',1.5)
    c.setLineDash([1.3,2.3])
    paint(c,'M-32 16 Q-6 25 15 16 M24 26 Q40 15 30 2',null,'#dbe0dc',1.15)
  }
  c.restore()
}

export function grip(c, frame, w, h, side, front) {
  const {arms} = frame
  const visible=Math.max(...arms.map(a=>clamp(1+a.centerX/(6*a.units))*clamp(1+(h-a.centerY)/(3*a.units))))
  if(!visible)return
  c.save()
  c.globalAlpha*=visible
  if (side > 0) { c.translate(w,0); c.scale(-1,1) }
  c.lineJoin = c.lineCap = 'round'
  if (front) {
    // The lead glove stays nearest the eye throughout the visible swing.
    glove(c,arms[1],frame)
    glove(c,arms[0],frame)
  } else {
    for (const arm of [arms[1],arms[0]]) {
      sleeve(c,arm,frame.eye)
      wrist(c,arm)
    }
  }
  c.restore()
}
