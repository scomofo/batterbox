import {pt,add,mul,sub,unit,lerp,basis,mix,dot,stride} from './mesh.js'
import {cleatPose} from './hitterPose.js'

const tau=2*Math.PI
const down=pt(0,1,0)
const forward=a=>pt(Math.cos(a),0,Math.sin(a))
const lateral=a=>pt(-Math.sin(a),0,Math.cos(a))
const cloth='#d7d9dc', navy='#14274a', blue='#1c4083', white='#f0eee7', red='#bd3a37'
const at=(origin,x,y,z)=>(a,b,c)=>pt(origin.x+x.x*a+y.x*b+z.x*c,
  origin.y+x.y*a+y.y*b+z.y*c,origin.z+x.z*a+y.z*b+z.z*c)
const row=(v,count)=>Math.round(v*(count-1))

function waistband(m,waist){
  function belt(angle,h,r=0){
    return waist((5.72+r)*Math.sin(angle),h,(6.82+r)*Math.cos(angle))
  }
  m.grid(32,6,(u,v)=>{
    const j=Math.round(v*6)
    const q=belt(u*tau,[-.68,-.65,-.5,0,.5,.65,.72][j],[-.19,.02,.09,.05,.09,.02,-.2][j])
    q.tint=[.56,.93,1.49,.88,1.53,1,.64][j]
    return q
  },'#232c44','leather')
  // Eight raised keepers, bar-tacked into the waistband.
  for(let i=0;i<8;i++){
    const angle=(i+.5)*tau/8
    m.grid(3,4,(u,v)=>{
      const j=Math.round(v*4)
      const p=belt(angle+(u-.5)*.115,-.84+v*1.92,[-.16,.135,.17,.155,-.11][j]-.115*(2*u-1)**4)
      p.tint=(.84+.2*Math.sin(v*Math.PI))*(u===0||u===1?.74:1)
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
  [-3,.006,-.72,2.08],[-2.77,1.19,-1.12,2.29],[-2.2,1.66,-1.32,2.47],
  [-1.15,1.78,-1.25,2.48],[.3,1.72,-.96,2.44],[1.5,1.72,-1.22,2.25],
  [2.6,1.73,-1.39,2.14],[3.65,1.87,-.77,2.33],[4.68,2.06,-.11,2.45],
  [5.9,2.17,.26,2.44],[7.15,2.03,.34,2.4],[8.22,1.68,.53,2.22],
  [8.89,1.06,.77,1.94],[9.27,.06,1.25,1.61]
]
export function solePoint(p,lead){
  const pose=cleatPose(p.pivot)
  const yaw=lead?p.frontYaw:Math.acos(pose.width)
  const pitch=lead?p.frontPitch:pose.angle
  const f=forward(yaw), c=Math.cos(pitch),s=Math.sin(pitch)
  const x=add(mul(f,c),down,s),y=add(mul(down,c),f,-s),z=lateral(yaw)
  const ankle=lead?p.world.leadAnkle:p.world.trailHeel
  const rigid=at(ankle,x,y,z)
  if(lead||!pitch)return rigid
  // The cleat bends across the ball of the foot. Roll the heel up with
  // the ankle and let the front stud plate settle toward the dirt. Use the
  // same deformation for the upper, outsole, seams and studs.
  const flat=at(rigid(7.6,2.8,0),f,down,z)
  return (l,h,w)=>{
    const q=rigid(l,h,w)
    if(l<=.5)return q
    const t=Math.min(1,(l-.5)/6.45)
    return lerp(q,flat(l-7.6,h-2.8,w),.72*t*t*(3-2*t))
  }
}
function cleat(m,p,lead){
  const shoe=solePoint(p,lead)
  const ankle=shoe(0,0,0)
  const profile=(a,i,pad=0)=>{
    const [l,w,h,b]=last[i]
    const ca=Math.cos(a),sa=Math.sin(a)
    const side=Math.sign(sa)*Math.abs(sa)**.77
    const rise=Math.sign(ca)*Math.abs(ca)**.83
    return shoe(l,mix(h-pad,b-.22+pad,.5-.5*rise),side*(w+pad))
  }
  // Scuffs on the toe and around the outsole carry the color of the clay.
  const upper=m.count
  m.grid(16,last.length-1,(u,v)=>profile(u*tau,row(v,last.length)),white,'leather')
  for(let i=0;i<last.length;i++)for(let j=0;j<16;j++){
    const edge=1-Math.abs(1-j/8)
    const wear=(.08+.38*edge+.21*clamp((i-9)/3))*(.67+.33*Math.sin(i*2.7+j*5))
    clay(m,upper+i*16+j,wear)
  }
  m.grid(14,last.length-1,(u,v)=>{
    const [l,w,h,b]=last[row(v,last.length)]
    const t=u*tau,ca=Math.cos(t),sa=Math.sin(t)
    const q=shoe(l,b-.34+Math.sign(ca)*Math.abs(ca)**.45*.34,
      w*1.014*Math.sign(sa)*Math.abs(sa)**.48)
    q.tint=.92-.26*ca
    return q
  },navy,'rubber')
  // The rounded back of the heel becomes visible as the foot turns.
  function counter(a,v,pad=0){
    const r=1-.15*(2*v-1)**4
    return shoe(-2.17-(.98+pad)*Math.cos(a)*r,-1.04+2.75*v,
      (1.77+pad)*Math.sin(a)*r)
  }
  m.grid(10,6,(u,v)=>counter(2.2*u-1.1,v),blue,'leather',false)
  m.grid(10,2,(u,v)=>counter(2.2*u-1.1,.295+.205*v,.026),red,'leather',false)
  for(const sign of [-1,1]){
    // Reinforcement panel wraps heel and rises around eyelets.
    m.grid(9,4,(u,v)=>{
      const i=1+Math.round(u*9)
      const top=[.28,.44,.79,1.11,.56,.49,.64,.86,1.23,1.94][i-1]
      const q=profile(sign*mix(top,2.26,v),i,.064)
      q.tint=.75+.2*Math.sin(v*Math.PI)+.12*Math.cos(u*9)
      return q
    },blue,'leather',false)
    // Rolled midsole, heel tab and stitched leather quarter.
    m.grid(11,2,(u,v)=>{
      const i=1+Math.round(u*11),[l,w,,b]=last[i]
      const q=shoe(l,b-.66+v*.43,sign*(w+[0,.085,.008][v*2]))
      q.tint=1-.36*v
      return q
    },'#d9d6cd','rubber',false)
    m.grid(3,2,(u,v)=>profile(sign*(1.21+.38*u+.25*v),1+u*3,.1),red,'leather',false)
    m.line([2,3,4,5,6,7].map((i,j)=>profile(sign*(1.81-.132*j),i,.109)),.099,white,'leather',4)
    m.line([5,6,7,8,9].map((i,j)=>profile(sign*[.58,.5,.65,.88,1.24][j],i,.079)),.054,navy,'leather',4)
    for(const i of [2,4,9,11]){
      const [l,,,b]=last[i]
      const dx=i===11?7.6:l,offset=sign*(i>=9?1.16:.97)
      m.tube(shoe(dx,b-.24,offset),shoe(dx,2.8,offset),.245,.165,'#464652','metal',6)
    }
  }
  // Follow the curve of the tongue over the instep, ending each lace
  // against the blue leather eyestay.
  m.grid(6,4,(u,v)=>profile((u-.5)*1.6,5+v*4,.074),navy,'cloth',false)
  for(let i=0;i<5;i++){
    const s=i%2?1:-1
    const points=[-.94,-.37,0,.37,.94].map(a=>{
      const f=5.35+i*.84+s*a*.24,j=Math.floor(f)
      return lerp(profile(a,j,.16),profile(a,j+1,.16),f-j)
    })
    m.line(points,.104,white,'cloth',4)
  }
  m.line(Array.from({length:9},(_,i)=>profile((i-4)*.4,10,.036)),.056,'#8e8175','leather',5)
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
  [2.65,3.96,5.03,.25,.96],[7.5,3.95,4.35,.05,.98],
  [8.54,3.81,4.21,-.51,1],[9.45,3.68,4.08,-.83,1],
  [10.2,3.6,3.97,-1,1],[11.46,3.43,3.72,-1.03,.97],
  [12.12,3.39,3.69,-.95,1],[12.53,3.22,3.5,-.86,.95],
  [12.98,3.24,3.47,-.61,1],[13.55,3.21,3.39,-.35,.99],
  [14.06,3.16,3.36,.05,1],[14.54,3.06,3.25,.31,.95],
  [15.03,3.1,3.3,.41,.99],[15.68,3.02,3.24,.37,1],
  [16.66,2.99,3.19,.12,.99],[17.8,2.93,3.19,0,.98],
  [18.79,2.85,3.05,-.14,.98],[19.3,2.85,3.0,-.27,.98],
  [20.08,2.81,2.94,-.53,.94],[20.74,2.96,3.08,-.71,1],
  [21.44,2.87,3.1,-.71,.95],[22.36,2.97,3.22,-.48,1],
  [23.43,2.97,3.29,-.03,.99],[24.26,2.88,3.14,.45,.96],
  [25.66,2.7,2.92,.62,.99],[27,2.51,2.7,.93,.99],
  [28.3,2.44,2.58,.86,.99],
  [29.37,2.35,2.39,.63,.92],[29.91,2.54,2.55,.62,1.02],
  [30.4,2.61,2.63,.39,.99],[31.12,2.27,2.37,.18,.85],
  [31.81,2.5,2.5,-.12,1],[32.48,2.55,2.61,-.22,1],
  [33.31,2.32,2.34,-.1,.9],[33.7,2.38,2.46,-.14,1],
  [34.17,2.44,2.53,-.14,.96],[34.36,2.11,2.11,-.13,.74],
  [34.2,1.08,1.15,-.05,.57]
]
const clamp=x=>Math.max(0,Math.min(1,x))
function clay(m,index,amount){
  const i=index*stride+6,v=m.vertices
  v[i]*=1-.17*amount
  v[i+1]*=1-.46*amount
  v[i+2]*=1-.67*amount
}
// Parameter and relief along the cubic section of cloth from waist to thigh.
const transition=[[.12,0],[.26,0],[.4,0],[.54,0],[.68,.056],[.78,-.115],[.855,.09],[.91,.04]]
const thighRow=4+transition.length
// A small rolled lip over a darker valley. Peaks are sewn into the profile
// at the thigh, knee and cuff rather than moving in camera coordinates.
const roll=x=>1.65*x/(1+x*x)**2
function trouser(m,p,lead,waist){
  const sign=lead?1:-1
  const joint=lead?p.world.leadHip:p.world.trailHip
  const ankle=cleat(m,p,lead)
  const knee=lead?p.world.leadKnee:p.world.pivotKnee
  const thigh=unit(sub(knee,joint)),shin=unit(sub(ankle,knee))
  const bend=clamp(1-dot(thigh,shin))
  const angle=lead?.49+p.stride*.45:p.pivot*1.12
  const rings=folds.map(([d,w,h,shear,tint])=>{
    const lower=clamp((d-14)/7.6)
    const axis=unit(lerp(thigh,shin,lower))
    const [outer,f]=basis(axis,lateral(mix(p.hips,angle,clamp(d/18))))
    // Round over the patella, avoiding a sharp crease at the joint.
    const offset=.94*clamp(1-Math.abs(d-17.8)/3.8)**2
    const origin=add(add(knee,thigh,Math.min(d-17.8,0)-offset),shin,Math.max(d-17.8,0)+offset)
    return {frame:at(origin,mul(outer,sign),axis,f),w,h,shear,tint,d}
  })
  function ring(a,j,pad){
    const ca=Math.cos(a),sa=Math.sin(a)
    if(j<seat.length){
      const [height,w,h,tint]=seat[j]
      const pos=waist((h+pad)*sa-.61*height/5.4,height,sign*((w+pad)*Math.max(0,ca)+Math.min(0,ca)*.1))
      pos.tint=tint
      return pos
    }
    const r=rings[j-seat.length],d=r.d
    // Tighten the front panel over the patella. Cloth piles up behind it
    // under compression and fans out diagonally towards the side seam.
    const rear=clamp(.89-.93*sa)
    const loaded=(.45+.55*bend)*rear
    const diagonal=sa+.64*ca
    let crease
    if(d<16){
      crease=.28*roll((d-9.2+.85*ca)*1.55)*clamp(.6-sa)
        -.31*roll((d-12.34+.46*sa)*2.34)*(.73+.2*ca)
        +.38*roll((d-14.38+.58*sa)*2.18)*loaded
    }else if(d<26){
      crease=loaded*(.27*roll((d-16.47+.93*sa)*1.67)
        -.34*roll((d-19.11-.66*ca)*1.97)
        +.27*roll((d-21.62-.32*sa)*1.89))
    }else{
      crease=-.24*roll((d-29.54-.28*sa)*2.45)
        +.3*roll((d-31.52-.26*ca)*2.4)
        -.21*roll((d-33.24-.43*sa)*2.94)
    }
    const ripple=crease+.09*Math.cos(5*a+d*.43+sign)+.057*Math.sin(3*a-.57*d)
    const dy=r.shear*diagonal
    const q=r.frame((r.w+pad+ripple)*ca,dy,(r.h+pad+ripple)*sa)
    q.tint=r.tint*(1-.155*Math.max(0,-ca)**3+.62*crease)
    return q
  }
  function surface(a,j,pad=0){
    if(j<=3)return ring(a,j,pad)
    if(j>=thighRow)return ring(a,j-thighRow+6,pad)
    // Keep the seat continuous when a raised thigh rolls up towards
    // the belt. The upper panels leave the waist and join at the inseam.
    const [progress,rise]=transition[j-4]
    const relief=rise*(.92-.83*Math.sin(a))-.12*roll((progress-.65+.22*Math.sin(a))*9)
    const t=progress+.052*Math.sin(a+sign*.57)*Math.sin(progress*Math.PI),k=1-t
    pad+=relief
    const a0=ring(a,3,pad),a1=ring(a,4,pad),a2=ring(a,5,pad),a3=ring(a,6,pad)
    let pos=add(add(add(mul(a0,k*k*k),a1,3*k*k*t),a2,3*k*t*t),a3,t*t*t)
    // Keep the rear panels joined from waistband to the seat while the
    // two thighs pull away from one another on the follow-through.
    const back=clamp((-Math.sin(a)-.85)/.15)
    if(back>0){
      const seam=waist(-5.85-.54*Math.sin(progress*Math.PI)+2.85*progress**2,1.43+progress*7.8,0)
      pos=lerp(pos,seam,back**3*clamp((.91-progress)/.47))
    }
    const inside=clamp(-Math.cos(a)*3.35)
    pos.tint=1+.52*relief-.16*back**3*progress-.49*inside*clamp(1.8*t)*(1-t**4)
    return pos
  }
  const n=thighRow+rings.length-1
  const cols=20,base=m.count
  m.grid(cols,n-1,(u,v)=>{
    const a=u*tau,j=row(v,n),q=surface(a,j)
    const distance=j<4?seat[j][0]:j<thighRow?mix(1.43,11.5,transition[j-4][0]):4+rings[j-thighRow+1].d
    // Fold the UV at each seam. A linear run along both panels keeps
    // knit spacing even over the front of the knee as the leg bends.
    q.uv=[-1.75-3.8*Math.abs(u-.5),distance]
    return q
  },cloth)
  // Uneven clay stains stay on the same part of the knee and cuff
  // throughout the pivot. Keep the back of the shin mostly clean.
  for(let j=thighRow;j<n;j++){
    const d=rings[j-thighRow+1].d
    const knee=clamp(1-Math.abs(d-17.8)/4.8)
    const cuff=clamp((d-26)/8)
    if(!knee&&!cuff)continue
    for(let i=0;i<cols;i++){
      const angle=i*tau/cols
      const wear=.4+.34*Math.sin(i*5.61+j*2.8+sign)+.24*Math.cos(i*4+j)
      const scuff=knee*clamp(Math.sin(angle+.53))*(lead?.59:.32)
      clay(m,base+j*cols+i,Math.max(0,wear)*(scuff+cuff*.52))
    }
  }
  // Woven side stripe follows the same folds as the trouser mesh.
  m.grid(3,n-1,(u,v)=>{
    const j=row(v,n),depth=j<thighRow?mix(5.5,4.28,j/thighRow):rings[j-thighRow+1].h
    const q=surface((u-.5)*.39/depth,j,.035+.027*Math.sin(u*Math.PI))
    q.tint*=.58+.68*Math.sin(u*Math.PI)
    return q
  },blue,'cloth',false)
  // Place the pocket welt along actual seat vertices so that it doesn't
  // float in silhouette when the hitter turns through the ball.
  const pocket=(u,j,pad=.04)=>surface(-tau/cols*(1+2.5*u),j,pad)
  m.grid(5,3,(u,v)=>{
    const q=lerp(pocket(u,4,[.02,.025,.09,.04][v*3]),pocket(u,5),v*.43)
    q.tint=[.58,.67,1.01,.89][v*3]
    return q
  },cloth,'cloth',false)
  m.line([pocket(0,4),pocket(0,5),pocket(0,6),pocket(.4,7),pocket(.8,7),pocket(1,6),pocket(1,5),pocket(1,4)],.037,'#b2b3b6','cloth',4)
}

export function sculptLegs(m,p){
  const waist=at(p.world.hip,forward(p.hips),down,lateral(p.hips))
  trouser(m,p,true,waist)
  trouser(m,p,false,waist)
  waistband(m,waist)
}
