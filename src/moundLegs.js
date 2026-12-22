// Pitcher model in inches. Up is positive Y and the plate is along +Z.
import {pt,add,sub,mul,unit,dot,cross,lerp,mix} from './mesh.js'

const tau=2*Math.PI,up=pt(0,1,0)
const pants='#e9e8e6',navy='#13274a',ivory='#f3f3ed',red='#bf363f'
const beltProfile=[[2.24,-.17],[2.31,.01],[3,.05],[3.69,.01],[3.76,-.17]]
const local=(o,x,y,z)=>(a,b,c)=>pt(
  o.x+a*x.x+b*y.x+c*z.x,o.y+a*x.y+b*y.y+c*z.y,o.z+a*x.z+b*y.z+c*z.z)

// The tuck and the waistband share a frame partway between the shoulders
// and a vertical pelvis, so the waist bends without gaps on a low delivery.
function belt(m,at){
  const band=(a,h,pad)=>at((7+pad)*Math.cos(a),h,(5.3+pad)*Math.sin(a))
  m.grid(28,4,(u,v)=>{
    const [h,pad]=beltProfile[Math.round(v*4)]
    const q=band(tau*u,h,pad)
    q.tint=v===.5?1:.68
    return q
  },navy,'leather')
  for(let i=0;i<8;i++){
    const a=tau*(i+.5)/8
    m.grid(2,3,(u,v)=>band(a+.116*(u-.5),2.08+1.83*v,
      (v===0||v===1?-.2:.19)-.092*Math.abs(2*u-1)),pants,'cloth',false)
  }
  const loop=(x,y)=>at(x,y,5.43)
  m.line([loop(-1,2.5),loop(1,2.5),loop(1,3.54),loop(-1,3.54),loop(-1,2.5)],.135,'#aeb4bf','metal')
  // A continuous front rise under the panels stays closed in the leg lift.
  m.grid(24,7,(u,v)=>{
    const a=tau*u
    const radius=Math.sqrt(1-v*v)
    const q=at(6.2*radius*Math.cos(a),2.34-6.87*v,4.75*radius*Math.sin(a)-1.03*v)
    q.tint=.92-.19*v
    return q
  },pants)
}

// The ankle, toe and transverse foot vector define one rotating shoe.
// Stamp the outsole and eyelets on the same last so they roll with the toe.
const last=[
  // length, half width, top, sole
  [-3.18,.1,-.36,-1.3],[-2.8,1.42,1.04,-2.33],[-2.2,1.75,1.14,-2.56],
  [-.8,1.84,1.18,-2.64],[.6,1.71,.97,-2.6],[1.95,1.7,1.22,-2.36],
  [3.1,1.86,.97,-2.4],[4.3,2.12,.26,-2.61],[5.75,2.17,-.22,-2.64],
  [7.06,2.07,-.35,-2.61],[8.12,1.73,-.57,-2.44],[8.87,1.08,-.84,-2.08],
  [9.35,.08,-1.24,-1.67]
]
function cleat(m,ankle,toe,right){
  const top=cross(toe,right)
  const at=local(ankle,right,top,toe)
  const panel=(a,i)=>{
    const [z,w,h,b]=last[i]
    return at(w*Math.sin(a),mix(b+.24,h,.5+.5*Math.cos(a)),z)
  }
  m.grid(12,12,(u,v)=>{
    const q=panel(u*tau,Math.round(v*12))
    q.tint=.92+.13*Math.cos(tau*u)-.16*Math.sin(4*v)
    return q
  },navy,'leather')
  m.grid(12,12,(u,v)=>{
    const [z,w,,b]=last[Math.round(v*12)]
    const c=Math.cos(tau*u),s=Math.sin(tau*u)
    const q=at(1.012*w*Math.sign(s)*Math.sqrt(Math.abs(s)),
      b+.35+.35*Math.sign(c)*Math.sqrt(Math.abs(c)),z)
    q.tint=.76+.21*c+.05*Math.sin(6*u+27*v)
    return q
  },ivory,'rubber')
  for(const sign of [-1,1]){
    // Heel counter, spurs and diagonal quarter-panel inlay.
    m.grid(6,3,(u,v)=>{
      const i=1+Math.round(u*6)
      const edge=[.32,.6,1.2,1.52,1.13,1.46,2.1][i-1]
      return add(panel(sign*mix(edge,2.24,v),i),right,.052*sign)
    },red,'leather',false)
    for(const i of [2,4,8,10]){
      const [z,,,b]=last[i],x=sign*(i===8?1.34:.94)
      m.tube(at(x,b+.2,z),at(x,b-.36,z),.32,.17,'#303643','metal',5)
    }
    for(const k of [0,1]){
      const q=[4,5,6,7].map((i,j)=>add(panel(sign*(1.96-.38*j+.18*k),i+k),right,.105*sign))
      m.line(q,.147,ivory,'leather',4)
    }
  }
  // Cross the laces over a contrasting fabric tongue.
  m.grid(3,4,(u,v)=>add(panel((u-.5)*1.38,4+Math.round(v*4)),top,.062),'#2a4163','cloth',false)
  for(const i of [4,5,6,7])for(const sign of [-1,1]){
    m.line([panel(-sign*.68,i),add(lerp(panel(0,i),panel(0,i+1),.5),top,.155),
      panel(sign*.68,i+1)],.105,ivory,'cloth',4)
  }
  m.line([-.86,-.4,0,.4,.86].map(t=>panel(t,10)),.071,'#728299','leather',4)
}

// Rotate the stripe with the thigh then carry it around the knee, without
// choosing an arbitrary bend plane when the stride leg straightens.
function carry(v,from,to){
  return unit(add(v,add(from,to),-dot(v,to)/Math.max(.001,1+dot(from,to))))
}

// Knickers gather below the knee where the fabric meets the stocking.
const cut=[
  // distance, half width, depth, slope, tint
  [-14,4.21,5.08,.05,.98],[-10,4.08,4.49,.15,1],[-8,3.87,4.18,-.5,.99],
  [-6,3.65,3.86,-.83,.96],[-5.2,3.54,3.76,-.71,.95],[-4.6,3.6,3.72,-.56,1.01],
  [-3.7,3.53,3.61,-.05,1],[-2.8,3.35,3.48,.28,.97],[-2.1,3.39,3.58,.55,1],
  [-.8,3.27,3.44,.12,.98],[0,3.31,3.48,0,.99],[1.4,3.3,3.43,-.17,.99],
  [2.3,3.11,3.19,-.5,.86],[2.9,3.25,3.37,-.45,1],[3.51,3.29,3.41,-.32,.98],
  [3.92,2.99,3.14,-.28,.92],[4.19,2.41,2.67,-.27,.71],[3.8,2.21,2.37,-.24,.56]
]

// The inner ankle is narrower than the calf. The stocking and its knit
// bands share the shin's changing orientation, including the finish.
const calf=[
  // distance from knee, width, thickness, offset behind shin
  [2.8,2.3,2.63,.11],[4.14,2.59,2.82,.23],[5.13,2.65,2.91,.27],
  [5.67,2.66,2.91,.28],[6.14,2.65,2.88,.28],[7.14,2.59,2.75,.28],
  [7.61,2.54,2.69,.28],[8.15,2.47,2.59,.27],[9.36,2.26,2.41,.21],
  [11,1.89,2.12,.14],[13.42,1.59,1.81,.08],[14.4,1.54,1.76,.07],
  [15.5,1.55,1.79,.06],[16.3,1.65,1.76,.08],[17.65,1.59,1.68,0],[18.41,1.25,1.38,0]
]
function stocking(m,knee,shin,out){
  const frame=local(knee,out,shin,cross(shin,out))
  const at=(a,i,pad=0)=>{
    const [d,w,h,z]=calf[i]
    const c=Math.cos(a),s=Math.sin(a)
    const q=frame((w+pad)*c,d+.18*s,(h+pad)*s-z)
    q.tint=(i<=1?.62:i>=13?.71:1)+.055*c-.05*s
    return q
  }
  m.grid(16,calf.length-1,(u,v)=>at(u*tau,Math.round(v*(calf.length-1))),navy)
  for(const [i,color] of [[2,ivory],[4,red],[6,ivory]]){
    m.grid(16,1,(u,v)=>at(u*tau,i+v,.025),color)
  }
}

function leg(m,at,upAxis,side,sign,hip,knee,ankle){
  const thigh=unit(sub(knee,hip)),shin=unit(sub(ankle,knee))
  const lateral=carry(side,mul(upAxis,-1),thigh)
  const flex=Math.max(0,dot(thigh,upAxis)+.74)
  const stride=dot(thigh,side)*sign,reach=dot(thigh,cross(side,upAxis))
  stocking(m,knee,shin,carry(lateral,thigh,shin))
  const rings=cut.map(([d,w,h,slope,tint])=>{
    const t=Math.min(1,Math.max(0,.5+d/9))
    const along=unit(lerp(thigh,shin,t))
    const out=carry(lateral,thigh,along)
    // Ease the intersection into a curve over the patella.
    const ease=1.12*Math.max(0,1-Math.abs(d)/4.5)**2
    const center=add(add(knee,thigh,Math.min(0,d)-ease),shin,Math.max(0,d)+ease)
    return {frame:local(center,mul(out,sign),along,cross(along,out)),w,h,slope,tint}
  })
  const join=11
  const surface=(a,j,pad=0)=>{
    const c=Math.cos(a),s=Math.sin(a)
    // The two halves of the waistband meet at the inseam. Each panel
    // becomes an independent thigh tube below the front and back rise.
    const seat=(height,width,depth)=>at(sign*((width+pad)*Math.max(0,c)+Math.min(0,c)*.46),
      height,(depth+pad)*s-.61*(2.24-height)/5)
    if(j===0)return seat(3.56,6.77,5.05)
    if(j===1)return seat(2.24,6.85,5.22)
    if(j===2)return seat(1.78,7.08,5.51)
    const ring=k=>{
      const r=rings[k]
      const pull=.32+.68*(1-Math.max(0,s))
      const fold=pull*(.115*Math.cos(4*a+k*.61)+.085*Math.sin(7*a-.57*k)
        +.092*Math.sin(6*a+k*1.54))
      const relief=pad+fold
      const q=r.frame(c*(r.w+relief),r.slope*(s+c*.49),(r.h+relief)*s)
      q.tint=r.tint*(1-.19*Math.max(0,-c)**3+.41*fold)
      return q
    }
    if(j>=join)return ring(j-join+1)
    const f=(j-2)/(join-2)
    const t=f+.08*Math.sin(f*Math.PI)*Math.cos(a-.78),u=1-t
    const ripple=(.16*Math.sin(15*f-2.6*c+1.8*s)+.07*Math.cos(5*f+6*a))*Math.sin(f*Math.PI)
    pad+=ripple
    // As the thigh lifts, open the front crease instead of dragging
    // the cloth down through the quadriceps.
    const fold=Math.min(1,flex*1.86)*Math.max(0,s*reach+c*stride)
    const q=add(add(add(mul(seat(1.78,7.08,5.51),u**3),
      seat(-3.65+6.9*fold,7.77+1.5*fold,6.05+.9*fold),3*u*u*t),ring(0),3*u*t*t),ring(1),t**3)
    q.tint=1-.22*Math.max(0,-c)**2+.45*ripple-.11*(1-f)**2
    return q
  }
  const n=join+cut.length-2
  m.grid(16,n,(u,v)=>surface(u*tau,Math.round(v*n)),pants)
  m.grid(1,n-2,(u,v)=>surface((u-.5)*.14,1+Math.round(v*(n-2)),.067),navy,'cloth',false)
  m.line([0,.25,.5,.75,1].map(t=>surface(-.29-.68*t,4,.1)),.092,'#788499','cloth',4)
}

export function sculptLower(m,p){
  const side=unit(sub(p.leadHip,p.driveHip))
  const front=unit(cross(side,lerp(up,unit(sub(p.chest,p.hip)),.45)))
  const rise=cross(front,side)
  const at=local(p.hip,side,rise,front)
  belt(m,at)
  leg(m,at,rise,side,-1,p.driveHip,p.driveKnee,p.driveAnkle)
  leg(m,at,rise,side,1,p.leadHip,p.leadKnee,p.leadAnkle)
  cleat(m,p.driveAnkle,p.driveToe,p.driveRight)
  cleat(m,p.leadAnkle,p.leadToe,p.leadRight)
}
