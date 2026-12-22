import { battingSole as sole } from './cleats.js'
import { cleatPose } from './hitterPose.js'

// The belt is the root of the trousers. The seat and the piping follow
// pelvic rotation, while the cuffs and the cleats follow the two ankles.
const paths=new Map()
function draw(c,d,fill,line,width=.1){
  let path=d
  if(typeof d==='string'){
    if(!paths.has(d))paths.set(d,new Path2D(d))
    path=paths.get(d)
  }
  if(fill){c.fillStyle=fill;c.fill(path)}
  if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke(path)}
}
function light(c,x0,y0,x1,y1,stops){
  const g=c.createLinearGradient(x0,y0,x1,y1)
  for(const [t,color] of stops)g.addColorStop(t,color)
  return g
}
const flannel=[[0,'#ffb96c'],[.055,'#fff0cc'],[.18,'#f4eee5'],[.38,'#dcdee2'],[.63,'#bfc6d3'],[.85,'#949caf'],[1,'#4f607a']]
const shade=[[0,'#dea777'],[.1,'#ccc8c2'],[.34,'#a8afbd'],[.63,'#9299aa'],[.87,'#606b86'],[1,'#3c4966']]
const navy='#101f41',blue='#204887'
const crease='#182a4c38',glint='#fffcdf74'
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
  const white=light(c,0,-1.6,0,2.7,flannel)
  draw(c,'M-2.5 2.3L-2.4 3H-1.6L-1.4 2.3M-.6 2.3L-.5 3H.1L.3 2.3M3.5 2.2L3.7 3H4.5L4.6 2.2M6.8 2L7 2.8H7.6L7.8 1.8',navy)
  draw(c,'M-2.7 -1.3Q-.6 -.2 1.8 -1.6L3.5 -1.4Q5 .1 6.9 .23Q9.4 .48 8.9 1.98Q8.1 2.76 3.6 2.56Q1.8 2 .6 2.58L-2.72 2.56Q-3.1 1.5 -2.7 -1.3Z',white,navy,.12)
  draw(c,'M-2.73 -1.34Q-.6 -.12 1.8 -1.65L3.4 -1.46L5.9 .44L4.91 1.53L3.27 .74L1.5 1.4L-2.76 .83Z',blue)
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

function trouser(c,hip,knee,ankle,near,p){
  const colors=near?flannel:shade
  cleat(c,ankle,p,near)
  bone(c,knee,ankle,15,()=>{
    const g=light(c,-3,0,3,0,colors)
    draw(c,'M-2.68 -1.8Q-3.55 -.8 -2.92 .61L-3.17 2.1Q-3.41 4.4 -2.91 6.22L-2.57 9.7L-2.86 11.62L-2.42 12.13L-2.79 13.39L-2.37 14.11L-2.54 14.78Q-1 15.84 2.36 15.13L2.25 14.3L2.73 13.48L2.31 12.2Q2.29 11.65 2.65 11.12Q1.88 9.37 2.38 7.96Q2.94 4.8 2.77 3.85L2.64 2.9L3.05 1.5L2.78 -1.57Z',g)
    draw(c,'M-3.04 .54L2.85 -.62L2.23 1.77Q-1.12 1.36 -3.02 2.98ZM-2.85 4.15L-1.2 10.88L-2.55 9.42ZM-2.71 11.59Q-.83 11.8 1 10.65L-2.44 12.24L.56 12L-2.74 13.13ZM2.45 11.11Q1.82 11.38 -.46 11.69L2.23 12.11L1.74 13L2.63 13.33ZM-2.56 13.74Q.83 13.95 2.62 13.3L2.17 14.22Q.24 14.1 -2.48 14.82Z',crease)
    draw(c,'M-2.73 2.23Q-1.46 1.45 .76 1.77M-2.12 3.2L-1.48 5.98M-2.36 11.24L.42 10.76M-2.48 12.83L1.3 12.35M-2.03 13.54Q-.37 13.7 .99 13.32M-2.42 14.75L.46 14.76',null,glint,.19)
    draw(c,'M-2.39 14.75Q-.52 15.56 2.27 14.98M2.11 12.28L.24 12.01M-2.33 9.28L-.39 10.65',null,'#36436383',.12)
    clay(c,.1,13.64,2.34,1.48,.31)
  })
  bone(c,hip,knee,14,()=>{
    const g=light(c,-4.1,0,4.05,0,colors)
    draw(c,'M-3.94 -.38Q-4.02 -3.41 -.5 -3.61Q3.21 -3.68 3.94 -.62Q4.42 3.28 3.92 7.22L3.43 10.63L3.61 11.53L3.34 12.47Q3.9 15.43 1.31 16.12Q-.23 16.75 -2.8 15.32L-3.15 14.49L-2.84 13.44L-3.59 12.09L-3.22 11.43L-3.77 9.04Q-4.51 6.1 -3.94 -.38Z',g)
    draw(c,'M-4.03 1.1Q-1.7 3.97 2.79 3.43Q-1.83 4.19 -3.85 2.84L-1.71 5.05L-4.05 4.29ZM3.7 6.64L.25 9.25L3.47 7.63ZM-3.29 10.76Q-1.81 11.79 1.89 10.88L-3.2 11.89L-.49 12.22L-3.04 13.06L-3.55 12.13ZM-2.88 13.52Q-.5 12.71 2.2 13.61Q-.29 13.13 -3.1 14.5ZM3.52 11.55Q2.04 12.46 .03 12.55L3.31 12.65ZM-2.83 14.76Q-.73 15.8 2.3 14.21Q1.07 17.34 -2.77 15.33Z',crease)
    draw(c,'M-3.47 2.96L.7 4.43M-3.41 5.45L-1.07 6.62M-3.14 11.77L-.51 11.83M-2.82 12.91Q-1.5 12.44 .94 12.7M-2.46 14.49L-.3 14.1',null,glint,.2)
    draw(c,'M-3.12 7.15L-1.71 8.72M3.33 10.85L1.27 11.79M-2.51 15.32L-1.7 15.61',null,'#18243b66',.14)
    clay(c,1.22,13.78,1.72,1.92,near?.19:.28)
    // The opposite thigh blocks the rim light when the batter pivots.
    c.globalAlpha*=clamp(Math.sin(p.hips))
    const inside=light(c,-4.11,0,-.4,0,[[0,'#40506de6'],[.24,'#69738c9a'],[1,'#8991a200']])
    draw(c,'M-3.94 -.38Q-4.02 -3.41 -.5 -3.61L1 3L.19 15L-2.8 15.32L-3.15 14.49L-2.84 13.44L-3.59 12.09L-3.22 11.43L-3.77 9.04Q-4.51 6.1 -3.94 -.38Z',inside)
  })
}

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
  const kneeX=b.x+2.85*s*b.k,ankleX=d.x+1.97*s*d.k
  const stripe=new Path2D()
  stripe.moveTo(x,hip.y)
  stripe.bezierCurveTo(a.x+3.63*s*a.k,a.y,a.x*.36+b.x*.64+3.3*s*b.k,b.y-(b.y-a.y)*.36,kneeX,b.y)
  stripe.bezierCurveTo(kneeX+.42*s*b.k,b.y+(d.y-b.y)*.21,ankleX-.42*d.k,d.y-3*d.k,ankleX,d.y)
  const w=hip.k*(1-.36*s*s)
  draw(c,stripe,null,'#14234d',.47*w)
  draw(c,stripe,null,'#d7e0e7',.22*w)
  draw(c,stripe,null,'#164394',.115*w)
}

export function legs(c,p){
  c.save()
  c.lineJoin=c.lineCap='round'
  trouser(c,p.leadHip,p.leadKnee,p.leadAnkle,false,p)
  waist(c,p)
  draw(c,'M-5.68 -.48Q-6.78 2.38 -6.27 4.96Q-5.51 8.05 -.57 8.45Q4.56 8.81 6.17 5.47L5.71 -.48Z',light(c,-6.5,0,6.3,0,flannel))
  draw(c,'M-5.84 .27Q.37 1.42 5.72 .43L5.95 1.77Q1.9 1.23 -6.18 1.53Z','#13244468')
  c.restore()
  trouser(c,p.trailHip,p.trailKnee,p.trailAnkle,true,p)
  waist(c,p)
  const turn=Math.sin(p.hips)
  // Join both trouser panels across the rotating seat.
  c.save()
  c.globalAlpha*=clamp(turn*1.42)
  draw(c,'M-5.81 .37Q-7.62 3.34 -6.32 5.64Q-3.91 8.56 .5 7.48Q3.41 8.59 6.87 5.56Q7.06 1.67 5.74 .26Z',light(c,-7,0,7,0,flannel))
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
    draw(c,'M-.33 -.83L.35 -.85L.45 1.14L-.31 1.15Z',light(c,-.35,0,.45,0,flannel),'#212b47',.065)
    draw(c,'M-.3 .86L.37 .85',null,crease,.14)
    c.restore()
  }
  c.restore()
}
