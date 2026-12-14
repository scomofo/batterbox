import {pt,add,mul,sub,unit,lerp,basis,mix} from './mesh.js'
import {cleatPose} from './hitterPose.js'

const tau=2*Math.PI
const down=pt(0,1,0)
const forward=a=>pt(Math.cos(a),0,Math.sin(a))
const lateral=a=>pt(-Math.sin(a),0,Math.cos(a))
const cloth='#d6d9de', navy='#14274a', blue='#1c4083', white='#f0eee7'
const at=(origin,x,y,z)=>(a,b,c)=>pt(origin.x+x.x*a+y.x*b+z.x*c,
  origin.y+x.y*a+y.y*b+z.y*c,origin.z+x.z*a+y.z*b+z.z*c)
const row=(v,count)=>Math.round(v*(count-1))

function waistband(m,waist){
  function belt(angle,h,r=0){
    return waist((5.72+r)*Math.sin(angle),h,(6.82+r)*Math.cos(angle))
  }
  m.grid(32,4,(u,v)=>{
    const j=Math.round(v*4)
    return belt(u*tau,[-.68,-.65,0,.65,.72][j],[-.19,.02,.06,.02,-.2][j])
  },'#18203a','leather')
  // Eight raised keepers, bar-tacked into the waistband.
  for(let i=0;i<8;i++){
    const angle=(i+.5)*tau/8
    m.grid(3,4,(u,v)=>{
      const j=Math.round(v*4)
      const p=belt(angle+(u-.5)*.115,-.84+v*1.92,[-.16,.135,.17,.155,-.11][j]-.115*(2*u-1)**4)
      p.tint=.91+.11*Math.sin(v*Math.PI)
      return p
    },cloth,'cloth',false)
  }
  const buckle=(dx,y)=>waist(5.9,y,dx)
  m.line([buckle(-1,-.59),buckle(1,-.59),buckle(1,.59),buckle(-1,.59),buckle(-1,-.59)],.116,'#a0a2a5','metal')
}

// Upper, midsole and stud plate use the same last. The heel lifts around
// the planted front spike. Resolve the foreshortening as yaw, preserving
// the shoe's length and the pivot in all three directions.
const last=[
  // length, half width, upper, outsole
  [-3,.06,.22,.58],[-2.77,1.19,-1.12,2.29],[-2.2,1.66,-1.32,2.47],
  [-1.15,1.78,-1.25,2.48],[.3,1.72,-.96,2.44],[1.5,1.72,-1.22,2.25],
  [2.6,1.73,-1.39,2.14],[3.65,1.87,-.77,2.33],[4.68,2.06,-.11,2.45],
  [5.9,2.17,.26,2.44],[7.15,2.03,.34,2.4],[8.22,1.68,.53,2.22],
  [8.89,1.06,.77,1.94],[9.27,.06,1.25,1.61]
]
export function solePoint(p,lead){
  const pose=cleatPose(p.pivot)
  const yaw=lead?.27+p.stride*.34:Math.acos(pose.width)
  const pitch=lead?p.lift*.19:pose.angle
  const f=forward(yaw), c=Math.cos(pitch),s=Math.sin(pitch)
  const x=add(mul(f,c),down,s),y=add(mul(down,c),f,-s),z=lateral(yaw)
  const ankle=lead?p.world.leadAnkle:p.world.trailHeel
  return at(ankle,x,y,z)
}
function cleat(m,p,lead){
  const shoe=solePoint(p,lead)
  const ankle=shoe(0,0,0),z=sub(shoe(0,0,1),ankle)
  const profile=(a,i)=>{
    const [l,w,h,b]=last[i]
    const ca=Math.cos(a),sa=Math.sin(a)
    const side=Math.sign(sa)*Math.abs(sa)**.77
    const rise=Math.sign(ca)*Math.abs(ca)**.83
    return shoe(l,mix(h,b-.22,.5-.5*rise),side*w)
  }
  m.grid(12,last.length-1,(u,v)=>profile(u*tau,row(v,last.length)),white,'leather')
  m.grid(14,last.length-1,(u,v)=>{
    const [l,w,h,b]=last[row(v,last.length)]
    const t=u*tau,ca=Math.cos(t),sa=Math.sin(t)
    const q=shoe(l,b-.31+Math.sign(ca)*Math.abs(ca)**.52*.31,
      w*1.014*Math.sign(sa)*Math.abs(sa)**.6)
    q.tint=.92-.26*ca
    return q
  },navy,'rubber')
  for(const sign of [-1,1]){
    // Reinforcement panel wraps heel and rises around eyelets.
    m.grid(8,3,(u,v)=>{
      const i=1+Math.round(u*8)
      const top=[.28,.44,.76,1.11,.71,.76,1.14,1.52,1.87][i-1]
      return add(profile(sign*mix(top,2.16,v),i),z,.055*sign)
    },blue,'leather',false)
    m.line([2,3,4,5,6,7,8,9,10,11].map(i=>shoe(last[i][0],last[i][3]-.39,sign*last[i][1])),.095,white,'rubber',4)
    m.line([3,4,5,6,7].map((i,j)=>add(profile(sign*(1.85-.16*j),i),z,sign*.12)),.13,white,'leather',4)
    for(const i of [2,4,9,11]){
      const [l,,,b]=last[i]
      const dx=i===11?7.6:l,offset=sign*(i>=9?1.16:.97)
      m.tube(shoe(dx,b-.24,offset),shoe(dx,2.8,offset),.245,.165,'#464652','metal',6)
    }
  }
  for(let i=0;i<5;i++){
    const l=2.24+i*.714,h=-1.57+Math.max(0,l-2.6)*.56
    m.line([shoe(l,h+.54,-.98),shoe(l+.15,h,0),shoe(l+.17,h+.54,.98)],.113,navy,'cloth',5)
  }
  return ankle
}

// Cloth panels meet along the front and back rise. The inner seam opens
// smoothly into a full tubular thigh below the seat.
const seat=[
  // height, lateral radius, depth, shading
  [-.38,6.63,5.5,.76],[.65,6.67,5.54,.75],[1.15,6.87,5.65,.88],
  [1.43,6.98,5.7,1],[5.4,7.44,6.07,.99]
]
const folds=[
  // distance from hip, radial width, front depth, fold shear, shade
  [2.65,3.96,5.03,.25,.96],[7.5,3.85,4.28,.05,.98],
  [10.2,3.5,3.87,-.54,1],[11.84,3.36,3.63,-.64,.98],
  [12.42,3.17,3.5,-.64,.94],[12.98,3.24,3.47,-.51,1.04],
  [14.06,3.2,3.41,.05,1],[14.68,3.09,3.31,.31,.92],
  [15.03,3.15,3.31,.41,.99],[16.04,3.08,3.28,.13,1],
  [17.8,3.03,3.21,0,.98],[19.3,2.98,3.1,-.17,.96],
  [20.21,2.89,2.98,-.36,.94],[20.74,2.99,3.09,-.47,1],
  [22.06,2.95,3.1,-.29,1],[24,2.88,3.17,.12,.98],
  [26.64,2.55,2.83,.36,.99],[28.3,2.44,2.58,.66,.99],
  [29.37,2.35,2.39,.63,.92],[29.91,2.54,2.55,.62,1.02],
  [30.4,2.61,2.63,.39,.99],[31.12,2.27,2.37,.18,.85],
  [31.81,2.5,2.5,-.12,1],[32.48,2.55,2.61,-.22,1],
  [33.31,2.32,2.34,-.1,.9],[33.7,2.38,2.46,-.14,1],
  [34.17,2.44,2.53,-.14,.96],[34.36,2.11,2.11,-.13,.74],
  [34.2,1.08,1.15,-.05,.57]
]
const clamp=x=>Math.max(0,Math.min(1,x))
// Parameter and relief along the cubic section of cloth from waist to thigh.
const transition=[[.12,0],[.26,0],[.4,0],[.54,0],[.68,.056],[.78,-.115],[.855,.09],[.91,.04]]
const thighRow=4+transition.length
function trouser(m,p,lead,waist){
  const sign=lead?1:-1
  const joint=lead?p.world.leadHip:p.world.trailHip
  const ankle=cleat(m,p,lead)
  const knee=lead?p.world.leadKnee:p.world.pivotKnee
  const thigh=unit(sub(knee,joint)),shin=unit(sub(ankle,knee))
  const angle=lead?.49+p.stride*.45:p.pivot*1.12
  const rings=folds.map(([d,w,h,shear,tint])=>{
    const lower=clamp((d-14)/7.6)
    const axis=unit(lerp(thigh,shin,lower))
    const [outer,f]=basis(axis,lateral(mix(p.hips,angle,clamp(d/18))))
    // Round over the patella, avoiding a sharp crease at the joint.
    const offset=.94*clamp(1-Math.abs(d-17.8)/3.8)**2
    const origin=add(add(knee,thigh,Math.min(d-17.8,0)-offset),shin,Math.max(d-17.8,0)+offset)
    return {frame:at(origin,mul(outer,sign),axis,f),w,h,shear,tint}
  })
  function ring(a,j,pad){
    const ca=Math.cos(a),sa=Math.sin(a)
    if(j<seat.length){
      const [height,w,h,tint]=seat[j]
      const pos=waist((h+pad)*sa-.61*height/5.4,height,sign*((w+pad)*Math.max(0,ca)+Math.min(0,ca)*.1))
      pos.tint=tint
      return pos
    }
    const r=rings[j-seat.length]
    const ripple=.073*Math.cos(5*a+j*.34)+.041*Math.sin(3*a-.5*j)
    const dy=r.shear*(sa+.58*ca)
    const q=r.frame((r.w+pad+ripple)*ca,dy,(r.h+pad+ripple)*sa)
    q.tint=r.tint*(1-.105*Math.max(0,-ca)**3)
    return q
  }
  function surface(a,j,pad=0){
    if(j<=3)return ring(a,j,pad)
    if(j>=thighRow)return ring(a,j-thighRow+6,pad)
    // Keep the seat continuous when a raised thigh rolls up towards
    // the belt. The upper panels leave the waist and join at the inseam.
    const [progress,relief]=transition[j-4]
    const t=progress+.052*Math.sin(a+sign*.57)*Math.sin(progress*Math.PI),k=1-t
    pad+=relief
    const a0=ring(a,3,pad),a1=ring(a,4,pad),a2=ring(a,5,pad),a3=ring(a,6,pad)
    const pos=add(add(add(mul(a0,k*k*k),a1,3*k*k*t),a2,3*k*t*t),a3,t*t*t)
    pos.tint=1-.06*Math.max(0,-Math.cos(a))**3*t+.38*relief
    return pos
  }
  const n=thighRow+rings.length-1
  m.grid(16,n-1,(u,v)=>surface(tau*u,row(v,n)),cloth)
  // Woven side stripe follows the same folds as the trouser mesh.
  m.grid(1,n-1,(u,v)=>{
    const j=row(v,n),depth=j<thighRow?mix(5.5,4.28,j/thighRow):rings[j-thighRow+1].h
    return surface((u-.5)*.34/depth,j,.038)
  },blue,'cloth',false)
  const pocket=(u,j)=>surface(-.30-.65*u,j,.095)
  m.line([0,.25,.5,.75,1].map(u=>pocket(u,4)),.108,'#788498','cloth',5)
  m.line([pocket(0,4),pocket(.03,5),pocket(.06,6),pocket(.5,6),pocket(.94,6),pocket(.97,5),pocket(1,4)],.045,'#98a3b0','cloth',4)
}

export function sculptLegs(m,p){
  const waist=at(p.world.hip,forward(p.hips),down,lateral(p.hips))
  trouser(m,p,true,waist)
  trouser(m,p,false,waist)
  waistband(m,waist)
}
