// Pitcher model in inches. Up is positive Y and the plate is along +Z.
import {pt,add,sub,mul,unit,dot,cross,lerp,mix} from './mesh.js'

const tau=2*Math.PI,up=pt(0,1,0)
const pants='#dde2ea',navy='#11254a',ivory='#f3f3ed'
const beltProfile=[[2.24,-.17],[2.31,.01],[3,.05],[3.69,.01],[3.76,-.17]]
const local=(o,x,y,z)=>(a,b,c)=>pt(
  o.x+a*x.x+b*y.x+c*z.x,o.y+a*x.y+b*y.y+c*z.y,o.z+a*x.z+b*y.z+c*z.z)

// The tuck and the waistband share a frame partway between the shoulders
// and a vertical pelvis, so the waist bends without gaps on a low delivery.
function belt(m,at){
  const band=(a,h,pad)=>at((7+pad)*Math.cos(a),h,(5.3+pad)*Math.sin(a))
  m.grid(28,4,(u,v)=>{
    const [h,pad]=beltProfile[Math.round(v*4)]
    return band(tau*u,h,pad)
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
    const q=at(6.56*radius*Math.cos(a),2.34-6.87*v,5.17*radius*Math.sin(a)-.9*v)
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
  m.grid(12,12,(u,v)=>panel(u*tau,Math.round(v*12)),navy,'leather')
  m.grid(12,12,(u,v)=>{
    const [z,w,,b]=last[Math.round(v*12)]
    const c=Math.cos(tau*u),s=Math.sin(tau*u)
    const q=at(1.012*w*Math.sign(s)*Math.sqrt(Math.abs(s)),
      b+.35+.35*Math.sign(c)*Math.sqrt(Math.abs(c)),z)
    q.tint=.81+.19*c
    return q
  },ivory,'rubber')
  for(const sign of [-1,1]){
    // Heel counter, spurs and diagonal quarter-panel inlay.
    m.grid(6,3,(u,v)=>{
      const i=1+Math.round(u*6)
      const edge=[.32,.6,1.2,1.52,1.13,1.46,2.1][i-1]
      return add(panel(sign*mix(edge,2.24,v),i),right,.052*sign)
    },'#355181','leather',false)
    for(const i of [2,4,8,10]){
      const [z,,,b]=last[i],x=sign*(i===8?1.34:.94)
      m.tube(at(x,b+.2,z),at(x,b-.36,z),.32,.17,'#303643','metal',5)
    }
    for(const k of [0,1]){
      const q=[4,5,6,7].map((i,j)=>add(panel(sign*(1.96-.38*j+.18*k),i+k),right,.105*sign))
      m.line(q,.147,ivory,'leather',4)
    }
  }
  for(const i of [5,6,7,8]){
    m.line([panel(-.6,i),add(panel(0,i),top,.025),panel(.6,i)],.099,ivory,'cloth',4)
  }
}

// Rotate the stripe with the thigh then carry it around the knee, without
// choosing an arbitrary bend plane when the stride leg straightens.
function carry(v,from,to){
  return unit(add(v,add(from,to),-dot(v,to)/Math.max(.001,1+dot(from,to))))
}

// Fold spacings relative to the knee. The paired ridges at the cuff
// gather the fabric just above the shoe, where a sliding leg bunches it.
const cut=[
  // distance, half width, depth, slope, tint
  [-14,4.04,5.05,.05,.98],[-10,3.88,4.35,.15,1],[-8,3.71,4.08,-.5,.99],
  [-6,3.36,3.64,-.72,.95],[-5.2,3.16,3.52,-.71,.88],[-4.6,3.28,3.54,-.56,1.05],
  [-3.7,3.22,3.4,-.05,1],[-2.8,3.06,3.22,.22,.91],[-2.1,3.18,3.37,.41,1],
  [-.8,3,3.14,.12,.98],[0,3.03,3.21,0,1],[1.4,3,3.15,-.17,1],
  [2.3,2.92,2.96,-.38,.93],[3.2,3,3.16,-.31,1],[4.4,2.98,3.13,-.24,.99],
  [6.7,2.82,3.07,-.22,.98],[9,2.55,2.78,.05,.99],[10.8,2.4,2.57,.64,.96],
  [11.4,2.37,2.42,.61,.9],[12,2.51,2.53,.51,1.03],[12.7,2.37,2.4,.27,.97],
  [13.3,2.28,2.29,.33,.8],[13.9,2.52,2.57,.34,1],[14.6,2.56,2.6,.02,.99],
  [15.2,2.29,2.39,-.19,.92],[16,2.49,2.53,-.13,1.02],[16.7,2.47,2.51,.05,.98],
  [17,2.12,2.21,.05,.74],[16.91,1.09,1.21,-.02,.58]
]

function leg(m,at,upAxis,side,sign,hip,knee,ankle){
  const thigh=unit(sub(knee,hip)),shin=unit(sub(ankle,knee))
  const lateral=carry(side,mul(upAxis,-1),thigh)
  const flex=Math.max(0,dot(thigh,upAxis)+.74)
  m.tube(add(ankle,shin,-2),ankle,1.72,1.59,navy)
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
      const relief=pad+.084*Math.cos(4*a+k*.61)+.037*Math.sin(7*a-.57*k)
      const q=r.frame(c*(r.w+relief),r.slope*(s+c*.49),(r.h+relief)*s)
      q.tint=r.tint*(1-.11*Math.max(0,-c)**3)
      return q
    }
    if(j>=join)return ring(j-join+1)
    const f=(j-2)/(join-2)
    const t=f+.08*Math.sin(f*Math.PI)*Math.cos(a-.78),u=1-t
    const ripple=.14*Math.sin(15*f-1.4*c+.63*s)*Math.sin(f*Math.PI)
    pad+=ripple
    // As the thigh lifts, open the front crease instead of dragging
    // the cloth down through the quadriceps.
    const fold=flex*Math.max(0,s)
    const q=add(add(add(mul(seat(1.78,7.08,5.51),u**3),
      seat(-3.65+3.38*fold,7.77,6.05+2.8*fold),3*u*u*t),ring(0),3*u*t*t),ring(1),t**3)
    q.tint=1-.12*Math.max(0,-c)**2+.55*ripple
    return q
  }
  const n=join+cut.length-2
  m.grid(16,n,(u,v)=>surface(u*tau,Math.round(v*n)),pants)
  m.grid(1,n-2,(u,v)=>surface((u-.5)*.14,1+Math.round(v*(n-2)),.043),navy,'cloth',false)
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
