import {pt,add,sub,mul,unit,cross,lerp} from './mesh.js'

const tau=Math.PI*2
const royal='#1c4083', midnight='#11254c', navy='#14274a'
const white='#f0eee7', piping='#e4ebf3', trim='#8997ab'
const ease=x=>{ const t=Math.max(0,Math.min(x,1)); return t*t*(3-2*t) }

function polar(center,x,y,angle,rx,ry=rx){
  return add(add(center,x,rx*Math.cos(angle)),y,ry*Math.sin(angle))
}

// Distances are measured down the humerus. The loose jersey falls over the
// tighter compression knit; the edge turns back into the inside of the sleeve.
const jerseyRings=[
  [-3.12,.12],[-2.86,1.24],[-2.34,2.17],[-1.55,2.88],[-1.05,3.08],
  [-.77,3.17],[-.67,3.12],[-.5,3.2],[.2,3.27],[1.56,3.26],
  [2.5,3.13],[3.12,3.1],[3.5,3.2],[4,3.15],[4.9,3.02],[5.18,3.1],
  [5.5,3.1],[6.17,3.01],[6.5,3.06],[6.8,3.05],[6.9,2.96],[6.88,2.24]
]

function jerseySleeve(m,shoulder,upper,inside,side,lead,chest){
  const shift=lead?1.7:0
  function point(a,t,r){
    const free=ease((t+1)/3)
    const bias=(.18*Math.sin(a*3+shift)+.09*Math.cos(a*5+t*.7))*free
    const wrinkle=.1*Math.sin(.45*t+5*a+shift)+.047*Math.cos(a*9-t*.8)
    const lip=.25*Math.cos(a+shift)+.15*Math.cos(2*a+t)
    const radial=r+free*(wrinkle+.045*Math.sin(8*a+t*.33))
    const p=polar(add(shoulder,upper,t+bias+lip*free),inside,side,a,radial*.99,radial)
    // The top panel lies over the sloping shoulder, flattening into the yoke.
    const cap=ease((3.7-t)/4.4)
    p.y+=cap*Math.max(0,shoulder.y-p.y)*.41
    return lerp(p,chest,.085*cap)
  }
  m.grid(20,jerseyRings.length-1,(u,v)=>{
    const i=Math.round(v*(jerseyRings.length-1))
    const [s,r]=jerseyRings[i]
    const p=point(tau*u,s,r)
    p.tint=i===6?.91:i>19?.55:1+.052*Math.sin(5*tau*u+s*.45)
    return p
  },royal)
  function band(x,y,r1,r2,color){
    m.grid(20,1,(u,v)=>point(tau*u,v?y:x,v?r2:r1),color)
  }
  band(5.88,6.52,3.12,3.13,midnight)
  band(6.03,6.35,3.14,3.15,piping)
  band(5.64,5.74,3.13,3.12,trim)
}

// Noncircular sections follow the deltoid, biceps, elbow and taper from the
// pronator to the wrist. A common lateral axis prevents twist at the joint.
const biceps=[
  [4.5,2.47,2.24],[6,2.55,2.27],[7,2.57,2.26],[8.1,2.56,2.23],
  [9.5,2.45,2.13],[10.7,2.19,1.91],[11.4,2.06,1.83],[11.9,1.97,1.8],
  [12.1,2,1.87],[12.4,1.88,1.83],[13,1.79,1.8],[13.9,1.51,1.56],
  [14.5,.94,1],[14.82,.04,.04]
]
const forearm=[
  [-1.69,.08,.08],[-1.4,.97,.94],[-.81,1.56,1.58],[0,1.78,1.8],
  [.72,1.81,1.9],[1.15,1.89,1.96],[1.45,1.84,1.9],[1.72,1.98,2.03],
  [2.41,2.08,2.06],[3.36,2.08,2],[4.68,1.92,1.87],[6.8,1.53,1.59],
  [8.44,1.28,1.37],[9.13,1.25,1.36],[10.5,1.11,1.23],[11.56,1.04,1.2]
]
function knit(m,base,axis,side,rings,fore){
  const inside=cross(side,axis)
  function section(a,i,seam=0){
    const [t,rx,ry]=rings[i]
    const crumple=fore?i>=4&&i<=8:i>=5&&i<=9
    const offset=crumple?.17*Math.sin(a*2+t*.24)+.07*Math.cos(6*a+t):0
    const scale=fore?1-.057*Math.cos(a*3+t*.29):1+.035*Math.sin(3*a+t*.13)
    const p=polar(add(base,axis,t+offset),inside,side,a,rx*scale+seam,ry*scale+seam)
    p.tint=fore?i>=13?.75:i===6?.79:1:i<3?.62:i===7?.77:.97
    return p
  }
  m.grid(16,rings.length-1,(u,v)=>section(u*tau,Math.round(v*(rings.length-1))),navy)
  if(fore){
    const seam=[2,4,7,9,10,11,12,14].map(i=>section(.27+i*.045,i,.018))
    m.line(seam,.05,'#33486e')
  }
}

// A shared orthogonal frame for both gloves stays attached to the handle.
// In particular, it never depends on the bat's angle in the screen plane.
// The lead palm faces down and the trail palm up at impact; rotation through
// the follow-through happens progressively, even when the barrel faces us.
function gripFrame(p){
  const b=unit(sub(p.world.tip,p.world.knob))
  const lateral=unit(pt(-b.z,0,b.x))
  const up=cross(b,lateral)
  const t=p.tau
  const load=ease((t+.1)/.1)
  const wrap=ease((t-.004)/.23)
  const lower=ease((t-.54)/.21)
  const returnToSet=ease((t-.78)/.26)
  const roll=-1.08+1.3*load+2.8*wrap-.86*lower+(tau-3.24)*returnToSet
  return {b,up,lateral,roll}
}

const fingertips=[[-1.25,.393],[-.46,.416],[.37,.436],[1.23,.427]]
// Curved segments wrap around a 0.96 inch handle. Each fingertip ends in a
// rounded pad. Opposite winding gives left and right hands opposing thumbs.
function fingers(m,center,b,palm,across,sign){
  fingertips.forEach(([along,r],i)=>{
    const arc=(i===0?4.43:4.85)+.08*i
    m.grid(8,14,(u,v)=>{
      const a=arc*(1-(1-v)**1.36)-.65
      const bend=sign*a
      const end=Math.max(0,(v-.8)/.2)
      const radius=r*Math.sqrt(1-.995*end**2)*(.99+.06*Math.sin(4*Math.PI*v))
      const thickness=.88+.04*Math.cos(a*.8)
      const radial=polar(pt(0,0,0),palm,across,bend,1)
      const c=add(add(center,b,along+.07*Math.sin(a+i*.7)),radial,thickness)
      const p=polar(c,b,radial,u*tau,radius,radius*.98)
      p.tint=(.81+.19*Math.abs(Math.sin(tau*u)))*(1-.25*end)
      return p
    },white,'leather')
  })
}

function glove(m,p,lead,frame,fore){
  const {b,up,lateral,roll}=frame
  const center=lead?p.world.leadHand:p.world.trailHand
  const wrist=lead?p.world.leadWrist:p.world.trailWrist
  // With the shaft upright and the glove back facing the viewer,
  // the lead (left) hand closes toward the viewer's left.
  const sense=lead?-1:1
  const a=roll+(lead?.23:-2.14)
  const palm=add(mul(up,Math.cos(a)),lateral,Math.sin(a))
  const across=cross(b,palm)
  const joint=add(center,palm,.94)
  // The leather bridges from the heel of the palm to the wrist.
  m.ball(lerp(joint,wrist,.48),1.44,1.29,1.54,white,'leather',[b,palm,across],10)
  m.ball(joint,1.77,.88,1.32,white,'leather',[b,palm,across],12)
  fingers(m,center,b,palm,across,sense)
  const plate=add(center,palm,1.63)
  m.ball(plate,1.51,.26,.95,midnight,'leather',[b,palm,across],10)
  m.ball(add(plate,palm,.13),1.39,.19,.73,white,'leather',[b,palm,across],10)
  const chevron=(s,v,h)=>add(add(add(plate,b,s),across,v*sense),palm,h)
  m.line([chevron(-1.05,-.22,.24),chevron(-.24,.3,.34),chevron(.96,.25,.26)],.115,royal,'leather')
  // Thumb crosses the pad of the index finger diagonally.
  const thumb=[
    [1.13,.89,-.36],[1.34,.81,-.83],[1.36,.48,-1.11],
    [1.21,.03,-1.16],[1.04,-.47,-1.1],[.92,-.97,-.76]
  ].map(([s,r,v])=>add(add(add(center,b,s),palm,r),across,v*sense))
  m.line(thumb,.49,white,'leather',8)
  m.ball(thumb[5],.48,.47,.46,white,'leather',[b,palm,across],8)

  const cuff=t=>add(wrist,fore,t)
  m.tube(cuff(-2.29),cuff(-2.07),1.08,1.43,white,'leather',14)
  m.tube(cuff(-2.07),cuff(.19),1.43,1.34,white,'leather',14)
  m.tube(cuff(.19),cuff(.51),1.34,1.13,white,'leather',14)
  m.tube(cuff(-1.86),cuff(-.36),1.49,1.43,midnight,'leather',14)
  m.tube(cuff(-1.61),cuff(-1.47),1.51,1.5,trim,'leather',14)
  m.ball(wrist,1.29,1.29,1.29,white,'leather',null,10)
}

export function sculptArms(m,p){
  const frame=gripFrame(p)
  for(const lead of [true,false]){
    const w=p.world
    const shoulder=lead?w.leadShoulder:w.trailShoulder
    const elbow=lead?w.leadElbow:w.trailElbow
    const wrist=lead?w.leadWrist:w.trailWrist
    const upper=unit(sub(elbow,shoulder)),fore=unit(sub(wrist,elbow))
    const side=unit(cross(upper,fore))
    const inside=cross(side,upper)
    knit(m,shoulder,upper,side,biceps,false)
    knit(m,elbow,fore,side,forearm,true)
    jerseySleeve(m,shoulder,upper,inside,side,lead,w.chest)
    glove(m,p,lead,frame,fore)
  }
}
