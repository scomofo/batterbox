// Pitcher model in inches. Up is positive Y and the plate is along +Z.
import {kneeRelief} from './sculptMuscle.js'
import { pitchingSole as sole } from './cleats.js'
import {pt,add,sub,mul,unit,dot,cross,lerp,mix,bindPart,placePart,stride as vertexStride} from './mesh.js'

const tau=2*Math.PI,up=pt(0,1,0)
const pants='#e9e8e6',navy='#13274a',ivory='#f3f3ed',red='#bf363f'
const clamp=x=>Math.max(0,Math.min(1,x))
const roll=x=>1.59*x/((1+x*x)*(1+x*x))
const beltProfile=[[2.24,-.17,.53],[2.29,.02,.97],[2.42,.08,1.31],[3,.06,.86],
  [3.58,.08,1.18],[3.69,.02,.96],[3.76,-.17,.52]]
const local=(o,x,y,z)=>(a,b,c)=>pt(
  o.x+a*x.x+b*y.x+c*z.x,o.y+a*x.y+b*y.y+c*z.y,o.z+a*x.z+b*y.z+c*z.z)

// The tuck and the waistband share a frame partway between the shoulders
// and a vertical pelvis, so the waist bends without gaps on a low delivery.
function belt(m){
  const at=pt
  const band=(a,h,pad)=>at((7+pad)*Math.cos(a),h,(5.3+pad)*Math.sin(a))
  m.grid(32,6,(u,v)=>{
    const [h,pad,tint]=beltProfile[Math.round(v*6)]
    const q=band(tau*u,h,pad)
    q.tint=tint
    return q
  },navy,'leather')
  for(let i=0;i<8;i++){
    const a=tau*(i+.5)/8
    m.grid(3,4,(u,v)=>{
      const edge=(2*u-1)**4
      const q=band(a+.124*(u-.5),2.08+1.83*v,[-.22,.16,.19,.15,-.21][v*4]-.136*edge)
      q.tint=(1-.26*edge)*(.71+.28*Math.sin(v*Math.PI))
      return q
    },pants,'cloth',false)
  }
  const loop=(x,y)=>at(x,y,5.43)
  m.line([loop(-1,2.5),loop(1,2.5),loop(1,3.54),loop(-1,3.54),loop(-1,2.5)],.135,'#aeb4bf','metal')
  m.tube(loop(-.13,3),loop(1.08,3),.095,.069,'#9ea3aa','metal',6)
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
  [-2.78,.1,-.36,-1.3],[-2.48,1.31,.8,-2.33],[sole.heel,1.62,.96,-2.56],
  [-.71,1.71,.99,-2.64],[sole.arch,1.62,.9,-2.6],[1.72,1.58,1.01,-2.36],
  [2.74,1.69,.77,-2.4],[3.81,1.88,.08,-2.61],[sole.ball,1.95,-.43,-2.64],
  [6.24,1.81,-.55,-2.61],[sole.front,1.51,-.74,-2.44],[7.85,.93,-.96,-2.08],
  [sole.tip,.08,-1.24,-sole.tipDepth]
]
// Build the leather and the clay scuffs in shoe space, then roll the
// whole assembly with the same toe and spike locations as the plant.
function cleat(m){
  const at=pt
  const panel=(a,i,pad=0)=>{
    const [z,w,h,b]=last[i]
    const s=Math.sin(a),c=Math.cos(a)
    return at((w+pad)*Math.sign(s)*Math.abs(s)**.8,
      mix(b+.24,h+pad,.5+.5*Math.sign(c)*Math.abs(c)**.84),z)
  }
  m.grid(16,12,(u,v)=>{
    const q=panel(u*tau,Math.round(v*12))
    q.tint=.93+.16*Math.cos(tau*u)-.31*Math.sin(4*v)
    return q
  },navy,'leather')
  const plate=m.count
  m.grid(14,12,(u,v)=>{
    const [z,w,,b]=last[Math.round(v*12)]
    const c=Math.cos(tau*u),s=Math.sin(tau*u)
    const q=at(1.012*w*Math.sign(s)*Math.sqrt(Math.abs(s)),
      b+.27+.27*Math.sign(c)*Math.sqrt(Math.abs(c)),z)
    q.tint=.76+.21*c+.05*Math.sin(6*u+27*v)
    return q
  },ivory,'rubber')
  // Reinforce the toe box where it drags through the clay. Concentrate
  // discoloration around the edge of the cap and the exposed stud plate.
  const cap=m.count
  m.grid(10,3,(u,v)=>{
    const q=panel((u-.5)*4.14,9+3*v,.058)
    q.tint=1-.28*(2*u-1)**2-.1*v
    return q
  },'#bfc3c3','leather',false)
  for(let i=plate;i<m.count;i++){
    const k=i*vertexStride,v=m.vertices
    const wear=(.22+.34*clamp((v[k+2]-sole.ball)/(sole.tip-sole.ball))+.19*Number(i<cap))*(.7+.3*Math.cos(7.43*i))
    v[k+6]*=1-.19*wear
    v[k+7]*=1-.41*wear
    v[k+8]*=1-.61*wear
  }
  // Padded ankle collar and a folded pull tab over the heel counter.
  m.grid(20,4,(u,v)=>{
    const a=tau*u,c=Math.cos(a),j=v*4
    const pad=[-.19,.12,.15,.083,-.67][j]
    const q=at((1.69+pad)*Math.sin(a),[-.21,.68,1.04,1.32,1.06][j]+.29*c*c,(2.32+pad)*c)
    q.tint=[.66,.83,1.37,1.16,.47][j]
    return q
  },'#213b66','leather')
  // Narrow braid follows the rolled edge below the ankle.
  m.grid(20,1,(u,v)=>{
    const a=tau*u,c=Math.cos(a)
    return at(1.85*Math.sin(a),.86+.13*v+.29*c*c,2.48*c)
  },'#a1b4c4','leather')
  m.grid(2,4,(u,v)=>at((u-.5)*.63,[-.51,.77,1.55,1.82,1.21][v*4],
    [-2.85,-2.62,-2.56,-2.3,-1.84][v*4]),red,'cloth',false)
  for(const sign of [-1,1]){
    // Heel counter, spurs and diagonal quarter-panel inlay.
    m.grid(6,3,(u,v)=>{
      const i=1+Math.round(u*6)
      const edge=[.32,.6,1.2,1.52,1.13,1.46,2.1][i-1]
      const q=panel(sign*mix(edge,2.24,v),i,.08)
      q.tint=.77+.26*Math.sin(v*Math.PI)
      return q
    },'#234779','leather',false)
    m.grid(4,2,(u,v)=>panel(sign*(1.24+.42*v-.24*u),1+u*4,.13),red,'leather',false)
    for(const i of [2,4,8,10]){
      const [z,,,b]=last[i],x=sign*(i===8?1.19:.84)
      const tip=i===10?-sole.frontDepth:b-.36
      m.tube(at(x,b+.2,z),at(x,tip,z),.27,.15,'#303643','metal',5)
    }
    for(const k of [0,1]){
      const q=[4,5,6,7].map((i,j)=>panel(sign*(1.96-.38*j+.18*k),i+k,.18))
      m.line(q,.116,ivory,'leather',4)
    }
  }
  // Cross the laces over a contrasting fabric tongue.
  m.grid(6,4,(u,v)=>panel((u-.5)*1.48,4+v*4,.09),'#2a4163','cloth',false)
  for(const i of [4,5,6,7])for(const sign of [-1,1]){
    const thread=[-1,-.49,0,.49,1].map(a=>{
      const pad=sign>0?.153:.183
      return lerp(panel(a*.71,i,pad),panel(a*.71,i+1,pad),.5+sign*a*.42)
    })
    m.line(thread,.078,ivory,'cloth',4)
  }
  m.line([-.86,-.4,0,.4,.86].map(t=>panel(t,10,.082)),.071,'#728299','leather',4)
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
  [-1.56,3.28,3.49,.31,.95],[-.8,3.27,3.44,.12,.98],[0,3.31,3.48,0,.99],
  [.84,3.26,3.42,-.08,.98],[1.4,3.3,3.43,-.17,.99],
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
  [11,1.89,2.12,.14],[13.42,1.59,1.81,.08],[14.1,1.58,1.78,.07],[14.49,1.64,1.87,.09],
  [14.76,1.51,1.71,.065],
  [15.5,1.54,1.72,.06],[16.3,1.46,1.58,.08],[17.65,1.31,1.44,0],[18.41,1.12,1.24,0]
]
function stocking(m,knee,shin,out,sign){
  const frame=local(knee,out,shin,cross(shin,out))
  const at=(a,i,pad=0)=>{
    const [d,w,h,z]=calf[i]
    const c=Math.cos(a),s=Math.sin(a)
    // Twin calf heads, a straighter ridge down the tibia and a little
    // compression where the hose meets the padded mouth of the cleat.
    const calfHead=clamp(1-((d-6+.78*c*sign)/4.6)**2)*clamp(-1.7*s)
    const ridge=clamp(1-((c-.13*sign)*3.65)**2)*clamp(s)*clamp(1-((d-9)/6)**2)
    const q=frame((w+pad+.105*calfHead)*c,d+.18*s+.11*c*clamp((d-12)/2),
      (h+pad+.15*calfHead+.14*ridge)*s-z)
    q.tint=(i<2?.62:i>12?.79:1)+.13*ridge-.09*calfHead-.05*Math.cos(8*a)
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
  const bend=clamp(1-dot(thigh,shin))
  stocking(m,knee,shin,carry(lateral,thigh,shin),sign)
  const rings=cut.map(([d,w,h,slope,tint])=>{
    const t=Math.min(1,Math.max(0,.5+d/9))
    const along=unit(lerp(thigh,shin,t))
    const out=carry(lateral,thigh,along)
    // Ease the intersection into a curve over the patella.
    const ease=1.12*Math.max(0,1-Math.abs(d)/4.5)**2
    const center=add(add(knee,thigh,Math.min(0,d)-ease),shin,Math.max(0,d)+ease)
    return {frame:local(center,mul(out,sign),along,cross(along,out)),d,w,h,slope,tint}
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
      const r=rings[k],d=r.d
      // Compression folds gather behind the knee. The raised front
      // panel smooths out as it stretches over the kneecap.
      const rear=clamp(1-.92*s),loaded=rear*(.44+.51*bend)
      const hem=clamp((d-1.92)*.65)
      const crease=d<-3?
        .48*roll((d+6-.67*c+.27*s)*1.97)*clamp(.83-s)
        -.42*roll((d+4.43+.85*s-.34*c)*2.25):
        loaded*(.53*roll((d+1.73-.75*c)*2.15)
        -.48*roll((d-.8+.44*c)*2.25))
        +.39*roll((d-2.8-.5*c)*2.45)
      const muscle=kneeRelief(d,c,s,bend)
      const relief=pad+muscle+crease+(.4+.6*rear)*(.091*Math.cos(4*a+.63*d)
        +.074*Math.sin(7*a-.52*d))+.086*hem*Math.cos(8*a+.48*d)
      const q=r.frame(c*(r.w+relief),r.slope*(s+c*.49)*(1-.28*rear*bend)+.17*hem*c,
        (r.h+relief)*s-.11*hem)
      q.tint=r.tint*(1-.21*Math.max(0,-c)**3+.79*crease+.21*muscle-.1*hem*clamp(-c))
      return q
    }
    if(j>=join)return ring(j-join+1)
    const f=(j-2)/(join-2)
    const t=f+.08*Math.sin(f*Math.PI)*Math.cos(a-.78),u=1-t
    const ripple=(.123*Math.sin(15*f-2.6*c+1.8*s)+.067*Math.cos(5*f+6*a)
      -.31*roll((f-.64+.17*s-.13*c)*14)*(.56+.58*flex))*Math.sin(f*Math.PI)
    pad+=ripple
    // As the thigh lifts, open the front crease instead of dragging
    // the cloth down through the quadriceps.
    const fold=Math.min(1,flex*1.86)*Math.max(0,s*reach+c*stride)
    let q=add(add(add(mul(seat(1.78,7.08,5.51),u**3),
      seat(-3.65+6.9*fold,7.77+1.5*fold,6.05+.9*fold),3*u*u*t),ring(0),3*u*t*t),ring(1),t**3)
    // Keep a continuous rise between the fronts of the two panels
    // as the legs open into the stride. Blend away below the inseam.
    const seam=clamp((Math.abs(s)-.74)/.26)**2*clamp((.82-f)/.46)
    if(seam>0){
      const z=s>0?5.45-6.42*f*f:-5.56-1.32*f+6.28*f**3
      q=lerp(q,at(0,1.78-7.6*f,z),seam*(1-.5*fold))
    }
    const inside=clamp(-3*c)
    q.tint=1-.39*inside*clamp(1.84*t)*(1-t**4)+.57*ripple-.14*(1-f)**2-.08*seam
    return q
  }
  const n=join+cut.length-2
  m.grid(20,n,(u,v)=>{
    const q=surface(u*tau,Math.round(v*n))
    q.uv=[3+u,2.3*v]
    return q
  },pants)
  m.grid(1,n-2,(u,v)=>surface((u-.5)*.14,1+Math.round(v*(n-2)),.067),navy,'cloth',false)
  m.line([0,.25,.5,.75,1].map(t=>surface(-.29-.68*t,4,.1)),.092,'#788499','cloth',4)
}

let shoe,waist
export function sculptLower(m,p){
  shoe??=bindPart(cleat)
  waist??=bindPart(belt)
  const side=unit(sub(p.leadHip,p.driveHip))
  const front=unit(cross(side,lerp(up,unit(sub(p.chest,p.hip)),.45)))
  const rise=cross(front,side)
  const at=local(p.hip,side,rise,front)
  placePart(m,waist,p.hip,side,rise,front)
  leg(m,at,rise,side,-1,p.driveHip,p.driveKnee,p.driveAnkle)
  leg(m,at,rise,side,1,p.leadHip,p.leadKnee,p.leadAnkle)
  placePart(m,shoe,p.driveAnkle,p.driveRight,cross(p.driveToe,p.driveRight),p.driveToe)
  placePart(m,shoe,p.leadAnkle,p.leadRight,cross(p.leadToe,p.leadRight),p.leadToe)
}
