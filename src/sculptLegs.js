import {kneeRelief} from './sculptMuscle.js'
import { battingSole as sole } from './cleats.js'
import {pt,add,cross,mul,sub,unit,lerp,basis,mix,dot,stride,bindPart} from './mesh.js'
import {cleatPose} from './hitterPose.js'

const tau=2*Math.PI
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
  [-2.68,.006,-.45,2.1],[-2.48,1.08,-.79,2.3],[sole.heel,1.53,-1,2.47],
  [-1.02,1.67,-1.04,2.48],[.27,1.67,-1.02,2.44],[1.33,1.62,-1.21,2.25],
  [2.32,1.63,-1.29,2.14],[3.24,1.69,-.54,2.33],[4.16,1.85,.08,2.45],
  [sole.ball,1.93,.36,2.44],[6.32,1.8,.52,2.4],[7.25,1.46,.68,2.22],
  [7.88,.89,.9,1.94],[8.2,.06,1.22,1.61]
]
export function solePoint(p,lead){
  const pose=cleatPose(p.pivot)
  const yaw=lead?p.frontYaw:Math.acos(pose.width)
  const pitch=lead?p.frontPitch:pose.angle
  const f=forward(yaw), c=Math.cos(pitch),s=Math.sin(pitch)
  const ankle=lead?p.world.leadAnkle:p.world.trailHeel
  // Bend across the ball of the foot. The rear heel rolls with the
  // ankle while the front stud plate stays close to flat on the dirt.
  // This transform also drives the projected shadow and stir of clay.
  return (l,h,w,mesh,j)=>{
    let x=c*l-s*h,y=s*l+c*h
    let a=c,b=-s,d=s,e=c
    if(!lead&&pitch&&l>.5){
      const span=sole.front-.65-.5
      const t=Math.min(1,(l-.5)/span)
      const weight=.72*t*t*(3-2*t),slope=4.32*t*(1-t)/span
      const dx=(1-c)*(l-sole.front)+s*(h-sole.depth)
      const dy=(1-c)*(h-sole.depth)-s*(l-sole.front)
      x+=weight*dx
      y+=weight*dy
      a+=weight*(1-c)+slope*dx
      b+=weight*s
      d+=slope*dy-weight*s
      e+=weight*(1-c)
    }
    const X=ankle.x+f.x*x-f.z*w,Y=ankle.y+y,Z=ankle.z+f.z*x+f.x*w
    if(!mesh)return pt(X,Y,Z)
    const v=mesh.vertices
    // Apply the cofactor matrix to the normals through the same flex.
    // This keeps highlights attached to the leather as the studs roll.
    const nx=e*v[j+3]-d*v[j+4],ny=a*v[j+4]-b*v[j+3],nz=(a*e-b*d)*v[j+5]
    const k=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
    v[j]=X;v[j+1]=Y;v[j+2]=Z
    v[j+3]=(f.x*nx-f.z*nz)*k;v[j+4]=ny*k;v[j+5]=(f.z*nx+f.x*nz)*k
    const scale=112/(112+Z),sx=X*scale,sy=(Y+16)*scale-16
    if(sx<mesh.left)mesh.left=sx
    if(sx>mesh.right)mesh.right=sx
    if(sy<mesh.top)mesh.top=sy
    if(sy>mesh.bottom)mesh.bottom=sy
  }
}

// Both shoes share a last. Build the laces, pull tabs, outsole and wear
// only once in local space. Apply the stance and toe flex at draw time.
let boot
function cleat(m,p,lead){
  boot??=bindPart(buildCleat)
  const shoe=solePoint(p,lead),base=m.count*stride,v=m.vertices
  v.set(boot.vertices,base)
  for(let j=base;j<base+boot.vertices.length;j+=stride)shoe(v[j],v[j+1],v[j+2],m,j)
  for(let i=0;i<boot.elements;i++)m.indices[m.elements+i]=m.count+boot.indices[i]
  m.elements+=boot.elements
  m.count+=boot.count
  return shoe(0,0,0)
}

function buildCleat(m){
  const shoe=pt
  const profile=(a,i,pad=0)=>{
    const [l,w,h,b]=last[i]
    const ca=Math.cos(a),sa=Math.sin(a)
    const side=Math.sign(sa)*Math.abs(sa)**.77
    const rise=Math.sign(ca)*Math.abs(ca)**.83
    return shoe(l,mix(h-pad,b-.22+pad,.5-.5*rise),side*(w+pad))
  }
  // Scuffs on the toe and around the outsole carry the color of the clay.
  const upper=m.count
  m.grid(16,last.length-1,(u,v)=>profile(u*tau,row(v,last.length)),navy,'leather')
  for(let i=0;i<last.length;i++)for(let j=0;j<16;j++){
    const edge=1-Math.abs(1-j/8)
    const wear=(.08+.38*edge+.21*clamp((i-9)/3))*(.67+.33*Math.sin(i*2.7+j*5))
    clay(m,upper+i*16+j,wear)
  }
  m.grid(14,last.length-1,(u,v)=>{
    const [l,w,h,b]=last[row(v,last.length)]
    const t=u*tau,ca=Math.cos(t),sa=Math.sin(t)
    const q=shoe(l,b-.27+Math.sign(ca)*Math.abs(ca)**.45*.27,
      w*1.014*Math.sign(sa)*Math.abs(sa)**.48)
    q.tint=.92-.26*ca
    return q
  },navy,'rubber')
  // Collar wraps from the Achilles around the instep. Recess the top
  // of the lining in shadow where the sock passes into the cleat.
  m.grid(18,5,(u,v)=>{
    const c=Math.cos(u*tau),s=Math.sin(u*tau)
    const j=Math.round(v*5)
    const pad=[-.27,.04,.1,.03,-.28,-.8][j]
    const h=[1.04,.12,-.49,-.72,-.78,-.63][j]
    const throat=[.04,.04,.06,.14,.32,.46][j]
    const q=shoe(throat+(2.24+pad)*c,-.86+h-.26*c*c+.22*s*s,(1.67+pad)*s)
    q.tint=[.67,.93,1,1.23,.72,.41][j]
    return q
  },navy,'leather')
  m.grid(18,2,(u,v)=>{
    const c=Math.cos(u*tau),s=Math.sin(u*tau)
    const q=shoe(.04+2.35*c,-.89-.26*c*c+.22*s*s-.19*v,1.79*s)
    q.tint=.77+.22*Math.sin(v*Math.PI)
    return q
  },white,'leather')
  // A leather toe protector, shaded toward the edge of the stud plate.
  const cap=m.count
  m.grid(12,3,(u,v)=>{
    const i=10+Math.round(v*3)
    const q=profile((u-.5)*4.15,i,.056)
    q.tint=.98-.22*(2*u-1)**4-.14*v
    return q
  },'#bac0c3','leather',false)
  for(let i=0;i<m.count-cap;i++)clay(m,cap+i,(.06+i*.005)*(.75+.25*Math.cos(4.1*i)))
  // The rounded back of the heel becomes visible as the foot turns.
  function counter(a,v,pad=0){
    const r=1-.15*(2*v-1)**4
    return shoe(-1.9-(.9+pad)*Math.cos(a)*r,-1.44+3.14*v+.33*a*a*(1-v),
      (1.61+pad)*Math.sin(a)*r)
  }
  m.grid(10,6,(u,v)=>counter(2.2*u-1.1,v),blue,'leather',false)
  m.grid(10,2,(u,v)=>counter(2.2*u-1.1,.39+.14*v,.042),red,'leather',false)
  m.grid(10,2,(u,v)=>{
    const q=counter(2.2*u-1.1,.945+.14*v,.03)
    q.tint=.9-.35*v
    return q
  },'#d9d6cd','rubber',false)
  // Stitch the pull tab into the heel counter and roll it over the collar.
  m.grid(4,4,(u,v)=>{
    const j=Math.round(v*4)
    const q=shoe([-2.84,-2.78,-2.66,-2.45,-2.08][j],
      [-.54,-1.21,-1.72,-1.95,-1.58][j],(u-.5)*.54)
    q.tint=(.71+.38*v)*(u===0||u===1?.71:1)
    return q
  },red,'cloth',false)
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
    m.grid(13,3,(u,v)=>{
      const i=Math.round(u*13),[l,w,,b]=last[i]
      const q=shoe(l,b-.54+v*.36,sign*(w+[.04,.09,.085,.008][v*3]))
      q.tint=1-.36*v
      return q
    },'#d9d6cd','rubber',false)
    // A leather saddle crosses the quarter from the heel to the top
    // pair of eyelets. Closer to the toe, the upper bends over the flex line.
    m.grid(5,3,(u,v)=>{
      const a=mix([1.12,1.18,1.15,1.21,.81,.62][Math.round(u*5)],1.95-.49*u,v)
      const q=profile(sign*a,1+Math.round(u*5),.094)
      q.tint=.72+.23*Math.sin(v*Math.PI)
      return q
    },navy,'leather',false)
    m.grid(3,2,(u,v)=>profile(sign*(1.25+.34*u+.24*v),1+Math.round(u*3),.122),red,'leather',false)
    m.line([2,3,4,5,6,7].map((i,j)=>profile(sign*(1.81-.132*j),i,.149)),.075,white,'leather',4)
    m.line([5,6,7,8,9].map((i,j)=>profile(sign*[.58,.5,.65,.88,1.24][j],i,.079)),.054,navy,'leather',4)
    // The edge of the toe cap wraps down over the white foam.
    m.line([8,9,10,11,12,13].map((i,j)=>profile(sign*[1.14,1.37,1.5,1.52,1.59,1.64][j],i,.09)),.116,blue,'rubber',5)
    for(const i of [2,4,9,11]){
      const [l,,,b]=last[i]
      const dx=i===11?sole.front:l,offset=sign*(i>=9?sole.spread:.87)
      m.tube(shoe(dx,b-.24,offset),shoe(dx,sole.depth,offset),.22,.15,'#464652','metal',6)
    }
  }
  // Follow the curve of the tongue over the instep, ending each lace
  // against the blue leather eyestay.
  m.grid(6,4,(u,v)=>profile((u-.5)*1.6,5+v*4,.121),blue,'cloth',false)
  // Lace across matched eyelets. Interpolation between sections keeps
  // the Xs on the tongue even when the toe box bends under load.
  for(let i=0;i<5;i++)for(const sign of [-1,1]){
    const points=[-1,-.46,0,.46,1].map(a=>{
      const f=5.19+i*.86+sign*a*.28,j=Math.floor(f)
      const pad=sign<0?.17:.204
      const width=.67+.17*((i-1)/4)**2
      return lerp(profile(width*a,j,pad),profile(width*a,j+1,pad),f-j)
    })
    m.line(points,.074,white,'cloth',4)
    if(i<4){
      const t=points[sign>0?0:4]
      m.ball(t,.135,.13,.14,'#a7b0be','metal',null,5)
    }
  }
  m.line(Array.from({length:9},(_,i)=>profile((i-4)*.4,11,.094)),.044,'#847567','leather',5)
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
  [2.65,4.13,5.12,.25,.96],[7.5,4.17,4.52,.05,.98],
  [8.22,4.07,4.41,-.36,1],[8.71,3.98,4.29,-.53,.96],[9.25,4,4.37,-.7,1],
  [10.2,3.85,4.22,-1,1],[11.12,3.68,3.96,-1.03,.98],
  [11.6,3.65,3.89,-.95,1],[12.19,3.49,3.76,-.86,.95],
  [12.63,3.47,3.69,-.61,.99],[13.25,3.59,3.73,-.35,1],
  [13.88,3.44,3.62,.05,1],[14.33,3.28,3.46,.31,.96],
  [14.83,3.26,3.39,.41,.98],[15.36,3.27,3.47,.37,.99],
  [15.88,3.13,3.33,.26,1],[16.49,3.07,3.25,.1,.99],
  [17.12,3.1,3.27,0,.99],[17.8,3.02,3.25,0,.99],
  [18.42,3,3.19,-.14,.98],[18.93,2.98,3.13,-.27,.98],
  [19.37,3.13,3.21,-.42,1],[19.97,3.04,3.12,-.55,.99],
  [20.53,3.14,3.24,-.53,.97],[21.01,3.15,3.29,-.43,.99],
  [21.38,2.92,3.11,-.32,.92],[21.65,3,3.17,-.24,.98],
  [22.1,3.13,3.22,-.2,1],[22.47,3.03,3.05,-.15,.96],
  [22.52,2.69,2.75,-.15,.66],[22.35,2.31,2.56,-.17,.51]
]
// Knitted hose under the folded hem. The two heads of the calf taper
// into the Achilles behind a straighter tibia. Heights are measured from
// the knee so the bands travel with the shin, even when the heel lifts.
const hose=[
  // height, breadth, depth, offset, shade
  [3.3,2.18,2.32,0,.54],[4.56,2.31,2.45,-.14,.55],[5.05,2.43,2.56,-.22,.7],
  [5.57,2.48,2.63,-.27,1],[6.13,2.51,2.68,-.29,1],
  [6.48,2.5,2.68,-.3,1],[6.77,2.49,2.66,-.32,1],[7.55,2.41,2.58,-.33,1],
  [7.84,2.36,2.53,-.32,1],[8.19,2.31,2.49,-.31,1],
  [9.04,2.17,2.37,-.3,1],[10.17,1.98,2.17,-.27,1],[11.44,1.72,1.99,-.16,1],
  [12.46,1.58,1.87,-.15,1],[13.53,1.47,1.76,-.1,.99],
  [14.11,1.49,1.79,-.08,.95],[14.51,1.57,1.84,-.04,1],
  [14.78,1.48,1.78,0,.87],[15.14,1.55,1.83,0,.92],
  [15.63,1.48,1.62,.03,.74],[16.39,1.38,1.52,0,.64],
  [17.34,1.28,1.52,0,.42]
]
function sock(m,knee,axis,angle,sign){
  const [outer,front]=basis(axis,lateral(angle))
  const frame=at(knee,mul(outer,sign),axis,front)
  function band(first,last,color){
    m.grid(20,last-first,(u,v)=>{
      const [d,w,h,dz,shade]=hose[first+Math.round((last-first)*v)]
      const c=Math.cos(u*tau),s=Math.sin(u*tau)
      const calf=clamp(1-((d-6.1+c*.73)/4.6)**2)*clamp(-s*2)
      const ridge=clamp(1-((c-.15)*3.2)**2)*clamp(s)*clamp(1-((d-9)/6)**2)
      const ankle=clamp((d-12)/2)
      const q=frame((w+.13*calf)*c,d+ankle*(s*.19+c*.085),dz+(h+.12*calf+.13*ridge)*s)
      q.tint=shade*(.99-.1*calf+.085*ridge-.035*Math.cos(tau*u*10))
      q.uv=[-1.82-3.05*Math.abs(u-.5),d]
      return q
    },color)
  }
  band(0,4,navy)
  band(4,5,white)
  band(5,6,navy)
  band(6,7,red)
  band(7,8,navy)
  band(8,9,white)
  band(9,hose.length-1,navy)
}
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
const roll=x=>1.65*x/((1+x*x)*(1+x*x))
function trouser(m,p,lead,waist){
  const sign=lead?1:-1
  const joint=lead?p.world.leadHip:p.world.trailHip
  const ankle=cleat(m,p,lead)
  const knee=lead?p.world.leadKnee:p.world.pivotKnee
  const thigh=unit(sub(knee,joint)),shin=unit(sub(ankle,knee))
  const bend=clamp(1-dot(thigh,shin))
  const angle=lead?.49+p.stride*.45:p.pivot*1.12
  sock(m,knee,shin,angle,sign)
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
      const pos=waist((h+pad)*sa-.69*height/5.4,height,sign*((w+pad)*Math.max(0,ca)+Math.min(0,ca)*.1))
      pos.tint=tint
      return pos
    }
    const r=rings[j-seat.length],d=r.d
    // Tighten the front panel over the patella. Cloth piles up behind it
    // under compression and fans out diagonally towards the side seam.
    const rear=clamp(.98-1.25*sa)
    const loaded=(.49+.31*bend)*rear
    const diagonal=sa+.53*ca
    const slack=clamp((d-6)/3)
    const pull=ca*sa*(lead?p.stride:p.pivot)
    let crease
    if(d<16){
      crease=.47*roll((d-8.85+.85*ca+.3*pull)*1.83)*clamp(.6-sa)
        -.6*roll((d-12.15+.91*sa-.4*ca)*2.45)*(.77+.23*ca)
        +.38*roll((d-14.38+.74*sa-.24*pull)*2.18)*loaded
    }else{
      crease=loaded*(.53*roll((d-16.82+.93*sa)*2.2)
        -.47*roll((d-18.83-.66*ca)*2.47)
        +.51*roll((d-20.62-.52*sa)*2.69))
        +.41*roll((d-21.38+.38*ca)*3.24)
    }
    const hem=clamp((d-19)/3)
    const muscle=kneeRelief(d-17.8,ca,sa,bend)
    const bulk=p.style.mass*3.7*clamp((16-d)/7)
    const ripple=bulk+muscle+crease+.089*Math.cos(5*a+d*.43+sign)+.063*Math.sin(3*a-.57*d)
      +.11*hem*Math.sin(8*a+.75*d)+.085*slack*sa*ca
    const dy=r.shear*diagonal*(1-.28*rear*bend)+.16*hem*ca
    const q=r.frame((r.w+pad+ripple)*ca,dy,(r.h+pad+ripple)*sa-.15*hem)
    q.tint=r.tint*(1-.155*Math.max(0,-ca)**3+.82*crease+.21*muscle-.08*hem*clamp(-ca))
    return q
  }
  function surface(a,j,pad=0){
    if(j<=3)return ring(a,j,pad)
    if(j>=thighRow)return ring(a,j-thighRow+6,pad)
    // Keep the seat continuous when a raised thigh rolls up towards
    // the belt. The upper panels leave the waist and join at the inseam.
    const [progress,rise]=transition[j-4]
    const relief=1.17*rise*(.92-.83*Math.sin(a))-.33*roll((progress-.65+.19*Math.sin(a))*13)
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
    pos.tint=1+.64*relief-.16*back**3*progress-.49*inside*clamp(1.8*t)*(1-t**4)
    return pos
  }
  const n=thighRow+rings.length-1
  const cols=28,base=m.count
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
    const cuff=clamp((d-20)/2.2)
    if(!knee&&!cuff)continue
    for(let i=0;i<cols;i++){
      const angle=i*tau/cols
      const wear=.4+.34*Math.sin(i*5.61+j*2.8+sign)+.24*Math.cos(i*4+j)
      const scuff=knee*clamp(Math.sin(angle+.73))*(lead?.77:.42)
      clay(m,base+j*cols+i,Math.max(0,wear)*(scuff+cuff*.19))
    }
  }
  // Woven stripe with a narrow raised cord on the edge. Give each
  // edge its own shade so the centre stays legible at playing distance.
  function stripe(offset,j,pad){
    const depth=j<thighRow?mix(5.5,4.28,j/thighRow):rings[j-thighRow+1].h
    return surface(offset/depth,j,pad)
  }
  m.grid(3,n-1,(u,v)=>{
    const q=stripe((u-.5)*.46,row(v,n),.035+.027*Math.sin(u*Math.PI))
    q.tint*=.58+.68*Math.sin(u*Math.PI)
    return q
  },p.style.gear==='Royal'?blue:p.style.kit.accent,'cloth',false)
  for(const side of [-1,1])m.grid(2,n-1,(u,v)=>{
    const q=stripe(side*(.23+u*.104),row(v,n),u===.5?.072:.035)
    q.tint*=u===.5?1.12:u?.75:.9
    return q
  },'#a5bbd4','cloth',false)
  // Place the pocket welt along actual seat vertices so that it doesn't
  // float in silhouette when the hitter turns through the ball.
  const pocket=(u,j,pad=.097)=>surface(-tau/cols*(1+4*u),j,pad)
  m.grid(8,4,(u,v)=>{
    const pad=[.065,.076,.151,.143,.078][v*4]
    const q=lerp(pocket(u,4,pad),pocket(u,5,pad),v*.58)
    q.tint=[.4,.51,1.07,.92,.76][v*4]
    return q
  },cloth,'cloth',false)
  m.line([pocket(0,4),pocket(0,5),pocket(0,6),pocket(.25,7),pocket(.5,7),pocket(.75,7),pocket(1,6),pocket(1,5),pocket(1,4)],.046,'#8994a4','cloth',4)
}

export function sculptLegs(m,p){
  const front=forward(p.hips)
  const across=unit(sub(p.world.leadHip,p.world.trailHip))
  const waist=at(p.world.hip,front,cross(across,front),across)
  trouser(m,p,true,waist)
  trouser(m,p,false,waist)
  waistband(m,waist)
}
