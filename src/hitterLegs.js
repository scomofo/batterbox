import { fold,contactShade } from './canvasCloth.js'
import { battingSole as sole } from './cleats.js'
import { cleatPose } from './hitterPose.js'

// The belt is the root of the trousers. The seat and the piping follow
// pelvic rotation, while the cuffs and the cleats follow the two ankles.
const paths=new Map()
function shape(d){
  if(typeof d!=='string')return d
  if(!paths.has(d))paths.set(d,new Path2D(d))
  return paths.get(d)
}
function draw(c,d,fill,line,width=.1){
  const path=shape(d)
  if(fill){c.fillStyle=fill;c.fill(path)}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(path)}
}
function light(c,x0,y0,x1,y1,stops){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  for(const [t,color] of stops)g.addColorStop(t,color)
  return g
}
const flannel=[[0,'#ffb96c'],[.055,'#fff0cc'],[.18,'#f4eee5'],[.38,'#dcdee2'],[.63,'#bfc6d3'],[.85,'#949caf'],[1,'#4f607a']]
const cool=[[0,'#adc4e8'],[.055,'#dceaff'],[.18,'#f7f9ff'],[.38,'#dde6f5'],[.63,'#bac7de'],[.85,'#8091af'],[1,'#415277']]
const shade=[[0,'#dea777'],[.1,'#ccc8c2'],[.34,'#a8afbd'],[.63,'#9299aa'],[.87,'#606b86'],[1,'#3c4966']]
const coolShade=[[0,'#98b5e1'],[.1,'#b6c9e5'],[.34,'#a4b2cd'],[.63,'#858da0'],[.87,'#556482'],[1,'#35405c']]
const navy='#101f41',blue='#204887'
const crease='#182a4c38'
const clamp=x=>Math.min(1,Math.max(0,x))

// A soft patch of clay on the knee and cuff, fixed to each rotating panel.
function clay(c,x,y,w,h,strength){
  c.save()
  c.translate(x,y)
  c.scale(w,h)
  const g=c.createRadialGradient(-.17,.05,0,0,0,1)
  g.addColorStop(0,'#92533b')
  g.addColorStop(.42,'#ae71489e')
  g.addColorStop(1,'#aa744a00')
  c.globalAlpha*=strength
  c.fillStyle=g
  c.fillRect(-1,-1,2,2)
  c.restore()
}

function cleat(c,a,p,near){
  c.save()
  c.translate(a.x,a.y)
  // As the rear heel comes up the toe points into the field. Preserve
  // a full-width heel while foreshortening the length of the outsole.
  const heel=cleatPose(p.pivot)
  c.scale(a.k*(near?heel.width:Math.cos(p.frontYaw)),a.k)
  c.rotate(near?heel.angle:p.frontPitch-.08*p.stride)
  // Map the drawn front spike to the same pivot as the solid model.
  c.scale(sole.front/7.6,1)
  const white=light(c,0,-1.6,0,2.7,p.night?cool:flannel)
  // Padded heel and rolled lining at the top of the leather.
  draw(c,'M-2.64 -1.26Q-2.47 -2.33 -1.78 -1.83Q-.21 -1.1 1.57 -1.93Q2.68 -2.48 3.1 -1.47L1.86 .09L-2.45 .43Z',navy)
  draw(c,'M-2.5 -1.73Q-.46 -.51 1.44 -1.72',null,'#acc1e7',.15)
  draw(c,'M-2.5 2.3L-2.4 3H-1.6L-1.4 2.3M-.6 2.3L-.5 3H.1L.3 2.3M3.5 2.2L3.7 3H4.5L4.6 2.2M6.8 2L7 2.8H7.6L7.8 1.8',navy)
  draw(c,'M-2.7 -1.3Q-.6 -.2 1.8 -1.6L3.5 -1.4Q5 .1 6.9 .23Q9.4 .48 8.9 1.98Q8.1 2.76 3.6 2.56Q1.8 2 .6 2.58L-2.72 2.56Q-3.1 1.5 -2.7 -1.3Z',white,navy,.12)
  draw(c,'M-2.73 -1.34Q-.6 -.12 1.8 -1.65L3.4 -1.46L5.9 .44L4.91 1.53L3.27 .74L1.5 1.4L-2.76 .83Z',
    light(c,-.1,-1.46,.26,1.48,[[0,'#577db0'],[.42,blue],[1,'#04122c']]))
  draw(c,'M-2.88 .35Q-1.7 .51 -.64 -.72L2 -.2L3.7 1.6L-2.84 1.57Z',navy)
  draw(c,'M-2.9 1.4Q-.32 1.28 1.4 1.7L4.58 1.96Q8.3 2.12 8.94 1.35L8.8 2.08Q7.85 2.74 3.6 2.55Q1.9 2.1 .4 2.6L-2.69 2.46Z',white)
  draw(c,'M-2.78 2.3Q-1 2.54 1 2.2M4.05 2.41L6.3 2.39M7 .98L8.56 .87',null,blue,.21)
  draw(c,'M-2.71 -.18L.15 .7L.13 1.09L-2.78 .57Z','#b53636')
  draw(c,'M-2.6 .99L-.91 .8L1.35 .11L2.6 -.16',null,'#ecefed',.17)
  draw(c,'M2 -1.09L3 -1.49M2.66 -.75L3.6 -1.14M3.12 -.37L4.29 -.76M3.8 .08L4.89 -.33M4.41 .46L5.52 -.01',null,'#fff5df',.23)
  draw(c,'M6.2 .15Q6.9 .6 6.4 1.75M-2.32 -.68L-2.31 1.21',null,'#425279a3',.1)
  clay(c,7.1,1.62,1.63,.86,.37)
  c.restore()
}

// Work in a bone frame so that the silhouette keeps its width even when
// viewed nearly along the length of the leg.
function bone(c,a,b,size,fn){
  const dx=b.x-a.x,dy=b.y-a.y,k=(a.k+b.k)*.5
  c.save()
  c.translate(a.x,a.y)
  c.rotate(Math.atan2(-dx,dy))
  c.scale(k,Math.max(Math.hypot(dx,dy),k*3)/size)
  fn()
  c.restore()
}

// Match the knickerbockers on the solid model. Anchor the two white
// sock stripes and the red band to the shin, never to the screen.
const sock='M-2.22 3Q-2.75 5 -2.03 8.75Q-1.38 12.17 -1.46 13.45L-1.58 14.41L-1.34 15.3H1.31Q1.68 14.28 1.49 13.86Q1.28 11.87 2.2 8.01Q2.67 5.54 2.15 3Z'
const cuff='M-2.88 -1.83Q-3.47 -.67 -3.06 .55L-3.22 1.92Q-3.24 2.36 -3.06 2.63L-3.27 3.43L-3.02 4.12Q.17 5.04 2.96 4.16L3.12 3.3L2.94 2.92L3.15 2.39L2.87 1.7L3.09 .82L2.78 -1.47Z'
const panel='M-3.94 -.38Q-4.02 -3.41 -.5 -3.61Q3.21 -3.68 3.94 -.62Q4.42 3.28 3.92 7.22L3.43 10.63L3.61 11.53L3.34 12.47Q3.9 15.43 1.31 16.12Q-.23 16.75 -2.8 15.32L-3.15 14.49L-2.84 13.44L-3.59 12.09L-3.22 11.43L-3.77 9.04Q-4.51 6.1 -3.94 -.38Z'
function trouser(c,hip,knee,ankle,near,p){
  const colors=near?(p.night?cool:flannel):(p.night?coolShade:shade)
  const sign=p.mirror?-1:1
  bone(c,knee,ankle,15,()=>{
    c.save()
    c.clip(shape(sock))
    draw(c,sock,light(c,-2.45*sign,0,2.45*sign,0,[
      [0,p.night?'#779acc':'#b98565'],[.09,'#313f66'],[.37,'#1c2d53'],[.67,'#102142'],[1,'#06142c']]))
    const white=light(c,-2.5*sign,0,2.5*sign,0,colors)
    const red=light(c,-2.5*sign,0,2.5*sign,0,[[0,'#f89c7a'],[.42,'#c94846'],[1,'#5f2030']])
    draw(c,'M-2.72 5.25Q.21 6.06 2.69 5.3 M-2.52 7.1Q0 7.97 2.36 7.16',null,white,.36)
    draw(c,'M-2.74 6.13Q-.42 6.97 2.68 6.21',null,red,.77)
    contactShade(c,0,4.2,4.6,1.27,0,.79)
    contactShade(c,-.16,14.06,2.58,1.64,0,.73)
    if(!p.fast)fold(c,[-1.63,13.13],[-.22,13.65],[1.74,12.77],.31,.39)
    c.restore()
    draw(c,cuff,light(c,-3.2*sign,0,3.2*sign,0,colors))
    c.clip(shape(cuff))
    contactShade(c,0,.54,4.9,2.05,-.1,.35)
    fold(c,[-3.24,2.35],[-1.61,1.17],[1.42,1.45],.77,.87)
    fold(c,[-3.41,3.32],[-2.2,2.6],[2.63,2.68],.68,.84)
    fold(c,[3.07,3.18],[2,3.65],[.07,3.55],.47,.84)
    draw(c,'M-3.28 3.85Q.04 4.66 3.31 3.79',null,'#33406183',.15)
    clay(c,1.32,3.89,1.99,.92,.16)
  })
  cleat(c,ankle,p,near)
  bone(c,hip,knee,14,()=>{
    c.scale(1+p.style.mass*.7,1)
    draw(c,panel,light(c,-4.1*sign,0,4.05*sign,0,colors))
    c.clip(shape(panel))
    // Creases gather behind the knee as the shin tucks beneath the thigh.
    const flex=near?p.pivot:p.lift
    fold(c,[-4.09,1.76],[-2.09,4.16],[2.89,3.36],1,.79)
    fold(c,[-4.01,3.89],[-1.94,4.44],[.85,6.96],.88,.54)
    fold(c,[4.13,6.28],[2.66,8.25],[.46,9.16],.89,.62)
    fold(c,[-3.9,9.56],[-1.52,10.59+flex],[2.26,10.02],1.14,.74)
    fold(c,[-3.73,11.58],[-1.59,11.41+flex],[2.57,10.72],1.1,.95)
    fold(c,[-3.68,12.16],[-1.06,12.63],[1.75,12.12],.86,.64)
    fold(c,[-3.25,13.87],[-1.15,12.7],[.6,13.46],.96,.72)
    fold(c,[3.98,11.51],[2.27,12.47],[.37,12.49],.57,.75)
    if(!p.fast)fold(c,[-2.95,15.34],[-1.13,14.71],[2.24,14.41],.73,.91)
    contactShade(c,-1.54,15.87,4.56,2.12,-.13,.34)
    clay(c,1.22,13.78,1.72,1.92,near?.19:.28)
    // The opposite thigh blocks the rim light when the batter pivots.
    const inside=clamp(Math.sin(p.hips))
    contactShade(c,-4.76,5.35,3.45,10.6,.04,.92*inside)
  })
}

const mix=(a,b,t)=>a+(b-a)*t
const width=hips=>5.5+1.2*Math.sin(hips)**2
function waist(c,p){
  const {hip,hips}=p
  c.save()
  c.translate(hip.x,hip.y)
  c.scale(hip.k*width(hips)/6,hip.k)
}

function seam(c,p){
  const {hip,hips,trailHip:a,trailKnee:b,trailAnkle:d}=p
  const s=Math.sin(hips),x=hip.x+width(hips)*hip.k*s
  const kneeX=b.x+2.55*s*b.k
  // Round the piping over the kneecap. Match tangents at the join,
  // then stop just inside the rolled cuff above the sock.
  const bendX=(d.x-a.x)*.06,bendY=(d.y-a.y)*.06
  const hemX=mix(b.x,d.x,.264)+2.48*s*b.k
  const hemY=mix(b.y,d.y,.264)-(d.x-b.x)*s*.136
  const stripe=new Path2D()
  stripe.moveTo(x,hip.y)
  stripe.bezierCurveTo(a.x+3.63*s*a.k*(1+p.style.mass*.7),a.y,kneeX-bendX,b.y-bendY,kneeX,b.y)
  stripe.quadraticCurveTo(kneeX+bendX,b.y+bendY,hemX,hemY)
  const w=hip.k*(1-.36*s*s)
  draw(c,stripe,null,'#13214377',.64*w)
  draw(c,stripe,null,p.style.gear==='Royal'?'#173768':p.style.kit.strap,.45*w)
  draw(c,stripe,null,p.style.gear==='Royal'?'#4163a4':p.style.kit.accent,.22*w)
}

export function legs(c,p){
  c.save()
  c.lineJoin=c.lineCap='round'
  trouser(c,p.leadHip,p.leadKnee,p.leadAnkle,false,p)
  waist(c,p)
  const sign=p.mirror?-1:1
  const fabric=p.night?cool:flannel
  draw(c,'M-5.68 -.48Q-6.78 2.38 -6.27 4.96Q-5.51 8.05 -.57 8.45Q4.56 8.81 6.17 5.47L5.71 -.48Z',light(c,-6.5*sign,0,6.3*sign,0,fabric))
  draw(c,'M-5.84 .27Q.37 1.42 5.72 .43L5.95 1.77Q1.9 1.23 -6.18 1.53Z','#13244468')
  c.restore()
  trouser(c,p.trailHip,p.trailKnee,p.trailAnkle,true,p)
  waist(c,p)
  const turn=Math.sin(p.hips)
  // Join both trouser panels across the rotating seat.
  c.save()
  c.globalAlpha*=clamp(turn*1.42)
  draw(c,'M-5.81 .37Q-7.62 3.34 -6.32 5.64Q-3.91 8.56 .5 7.48Q3.41 8.59 6.87 5.56Q7.06 1.67 5.74 .26Z',light(c,-7*sign,0,7*sign,0,fabric))
  draw(c,'M-5.77 .55Q0 1.33 5.74 .35Q7.1 3.25 6.73 5.83Q4.6 7.92 .45 7.14Q-3.74 8.2 -6.01 5.68Z',light(c,0,.52,0,7.55,[[0,'#13244477'],[.25,'#31406300'],[.66,'#d6d4ce00'],[1,'#27315292']]))
  draw(c,'M.02 1Q-.11 2.5 .46 4.49Q.95 6.12 .42 7.63M-5.59 1.47Q-.3 2.32 5.85 1.48',null,'#15244150',.1)
  draw(c,'M-.32 1Q-.44 2.68 .14 4.43Q.48 5.64 .22 6.53',null,'#fffce173',.14)
  c.restore()
  for(const sign of [-1,1]){
    const side=sign*.54*turn-.76*Math.cos(p.hips)
    const visible=clamp(.8*turn+sign*.51*Math.cos(p.hips))
    if(visible<.06)continue
    c.save()
    c.translate(side*5.8,2.5)
    c.scale(visible,1)
    c.rotate(side*-.11)
    draw(c,'M-2 0Q-.48 .41 2 0L1.85 .63Q-.04 .94 -2 .46Z','#42516e7b')
    draw(c,'M-2 .1Q.12 .47 2 .1M-1.94 .21L-1.47 3.48L.07 3.92L1.71 3.37L1.92 .25',null,'#39476883',.09)
    draw(c,'M-1.84 .55Q-.06 1 1.83 .56',null,'#fff3d8b5',.16)
    c.restore()
  }
  c.restore()
  seam(c,p)
  c.restore()
}

// Separate foreground pass tucks the jersey into the waistband.
export function belt(c,p){
  waist(c,p)
  draw(c,'M-5.98 .37Q0 1.4 5.97 .4L6.3 3.22Q.18 4.65 -6.1 3.04Z',
    light(c,0,.63,0,3.55,[[0,'#041231b0'],[1,'#15284700']]))
  const leather=light(c,-6,0,6,0,[[0,'#9a8473'],[.06,'#3a4053'],[.28,'#1a263f'],[.48,'#313e57'],[.75,'#131b2e'],[1,'#060e20']])
  draw(c,'M-5.91 -.76Q-.09 .34 5.83 -.68L5.98 .74Q.64 1.9 -5.98 .73Z',leather,'#111731',.1)
  draw(c,'M-5.85 -.54Q-.04 .48 5.75 -.46M-5.76 .49Q-.43 1.57 5.94 .52',null,'#f5e3c162',.09)
  for(let j=0;j<8;j++){
    const angle=j*Math.PI/4+p.hips
    const z=Math.cos(angle)
    if(z<=.12)continue
    c.save()
    c.translate(5.89*Math.sin(angle),-.19+.57*z)
    c.scale(z,1)
    c.rotate(.11*Math.sin(angle))
    draw(c,'M-.33 -.83L.35 -.85L.45 1.14L-.31 1.15Z',light(c,-.35,0,.45,0,p.night?cool:flannel),'#212b47',.065)
    draw(c,'M-.3 .86L.37 .85',null,crease,.14)
    c.restore()
  }
  c.restore()
}
