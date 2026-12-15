// Sculpt in the pitcher's local frame, in inches. Mirror the entire figure
// only after building the throwing hand, the thumb and the web of the mitt.
import {pt,add,sub,mul,cross,unit,basis,lerp,mix} from './mesh.js'

const tau=2*Math.PI
const navy='#11254a', bone='#f6edda', skin='#c78660'
const ease=n=>{
  const x=Math.max(0,Math.min(1,n))
  return x*x*(3-2*x)
}
const polar=(origin,x,y,a,rx,ry=rx)=>add(add(origin,x,rx*Math.cos(a)),y,ry*Math.sin(a))
const frame=(o,x,y,z)=>(u,v,w)=>pt(o.x+x.x*u+y.x*v+z.x*w,o.y+x.y*u+y.y*v+z.y*w,o.z+x.z*u+y.z*v+z.z*w)
const index=(v,rows)=>Math.round(v*(rows.length-1))

// Drive pronation from the delivery clock. A fixed camera axis would
// make the palm flip over as the pitching forearm points at the plate.
// Rotate the reference vectors in the same plane as the pitcher's arm.
function palmHint(t,slot){
  const breakHands=ease((t+.34)/.164)
  const cock=ease((t+.13)/.07)*ease((-.022-t)/.032)
  const whip=ease((t+.009)/.036)
  const roll=ease((t-.016)/.062)
  const down=ease((t-.116)/.255)
  const reset=ease((t-.368)/.312)
  const angle=(55-slot)*Math.PI/180*ease((t+.28)/.18)*ease((.115-t)/.087)
  const x=-.23*cock+.19*whip-1.17*roll+.74*down
  const y=.38*cock-whip+.83*roll+.17*down
  const z=1-whip-.74*roll-.26*down
  const c=Math.cos(angle),s=Math.sin(angle)
  return lerp(pt(1,0,0),pt(x*c-y*s,x*s+y*c,z),breakHands*(1-reset))
}
function mittHint(t){
  const reach=ease((t+.385)/.112)*ease((-.02-t)/.102)
  const tuck=ease((t-.055)/.25)*ease((.885-t)/.419)
  return pt(-.17+1.57*reach-.06*tuck,.22+.48*reach+.58*tuck,1-.46*reach)
}

// Distance down the humerus and sleeve radius. The last row turns inside
// the hem and meets the upper arm. Piping follows the same cloth ripples.
const sleeve=[
  [-3.14,.08],[-2.85,1.49],[-2.22,2.51],[-1.42,3.16],[-.15,3.55],
  [1,3.51],[2.63,3.34],[3.3,3.39],[3.67,3.28],[4.54,3.3],[5.13,3.15],
  [5.65,3.26],[6.74,3.18],[7.25,3.24],[7.44,3.1],[7.37,2.25]
]

function jersey(m,shoulder,upper,x,y,chest,coach){
  function panel(a,t,r){
    const free=ease((t+1)/3)
    const skew=.3*Math.cos(a)+.18*Math.cos(3*a+t*.38)
    const fold=.14*Math.sin(4*a+.34*t)+.095*Math.cos(6*a-.24*t)
    const point=polar(add(shoulder,upper,t+free*skew),x,y,a,r+fold*free)
    const p=lerp(point,chest,.08*ease((3.3-t)/4))
    p.tint=t>7.33?.76:1+.053*free*Math.sin(4*a+t*.68)
    return p
  }
  m.grid(16,sleeve.length-1,(u,v)=>panel(u*tau,...sleeve[index(v,sleeve)]),coach?'#2a6794':'#e6e8ed')
  const band=(t,w,r,color)=>m.grid(16,1,(u,v)=>panel(u*tau,t+w*v,r),color)
  band(5.71,.21,3.29,navy)
  band(6.14,.9,3.31,navy)
  band(6.41,.29,3.34,bone)
}

// Elliptical sections in fractions of bone length. The bend plane follows
// the elbow so the biceps gather on the inside as the forearm folds up.
const biceps=[
  [.39,2.47,2.19,.17,.62],[.51,2.54,2.29,.15,.7],[.63,2.6,2.24,.14,1],
  [.74,2.46,2.06,.16,1],[.83,2.11,1.86,.12,.98],[.91,1.91,1.75,.09,.92],
  [.97,1.82,1.79,0,1],[1.02,1.75,1.7,-.07,.94],[1.091,1.23,1.22,-.1,.96],[1.13,.08,.1,0,.89]
]
const forearm=[
  [-.14,.08,.08,0,1],[-.097,1.34,1.21,-.06,.97],[0,1.74,1.73,0,.93],
  [.1,1.83,1.97,.02,.98],[.19,2.03,2.05,.11,1],[.275,2.08,1.99,.1,1],
  [.4,1.89,1.83,.07,1],[.56,1.58,1.63,.05,1],[.73,1.25,1.4,.03,1],
  [.85,1.12,1.26,0,1],[.93,1.06,1.2,0,.93],[.975,1.03,1.2,0,1],[1.04,1,1.1,0,.94]
]

function arm(m,shoulder,elbow,wrist,p,gloved){
  const upper=unit(sub(elbow,shoulder)),lower=unit(sub(wrist,elbow))
  const [inside,side]=basis(upper,lower)
  jersey(m,shoulder,upper,inside,side,p.chest,p.coach)
  function segment(a,b,x,rings){
    const at=(angle,i,extra=0)=>{
      const [t,r,s,bias,shade]=rings[i]
      const center=add(lerp(a,b,t),x,bias)
      const fold=gloved?.05*Math.sin(4*angle+t*12):0
      const p=polar(center,x,side,angle,r+fold+extra,s+fold+extra)
      p.tint=shade
      return p
    }
    m.grid(14,rings.length-1,(u,v)=>at(tau*u,index(v,rings)),gloved?navy:skin,gloved?'cloth':'skin')
    return at
  }
  segment(shoulder,elbow,inside,biceps)
  const fore=segment(elbow,wrist,cross(side,lower),forearm)
  if(gloved){
    m.line([2,4,5,6,8,10].map(i=>fore(2.3-.04*i,i,.02)),.076,'#435578','cloth',4)
    m.tube(lerp(elbow,wrist,.87),lerp(elbow,wrist,.902),1.31,1.29,'#71839e','cloth',12)
  }
}

// The shell, finger stalls and closed web share one local frame. Y is
// measured from the pocket toward the fingertips. Z faces the glove back.
const hide='#854122', dark='#3a1b19', binding='#d68a46', braid='#edaf66'
const pocket=[
  [-5,.13,.12,.1],[-4.71,1.77,1.25,.23],[-4.03,2.85,1.63,.32],
  [-3,3.62,1.73,.63],[-1.75,4.05,1.66,.89],[.1,4.19,1.45,1.16],
  [1.4,4.16,1.06,1.19],[2.6,3.92,.78,1.05],[3.81,3.33,.67,.6],
  [4.67,2.45,.37,.08],[5.4,.1,.1,-.14]
]
// Base, tip, length, half width, fingertip curled toward pocket.
const stalls=[
  [-2.2,-4.18,4.75,.97,1.71],[-1.08,-2.67,5.71,.97,1.32],
  [.21,-1.15,6.28,1.01,1.27],[1.3,.61,6.11,1.04,1.15],
  [1.94,4.68,2.54,1.34,2.21]
]
const sections=[[0,.15],[.08,.76],[.19,.96],[.35,1],[.55,.93],[.8,.86],[.92,.81],[.976,.59],[1,.06]]
function mitt(m,p){
  const up=unit(sub(p.glove,p.gloveWrist))
  const [back,thumb]=basis(up,mittHint(p.t))
  const at=frame(p.glove,thumb,up,back)
  const line=(points,r=.1,color=binding)=>m.line(points,r,color,'leather',5)
  m.grid(18,pocket.length-1,(u,v)=>{
    const [h,w,d,z]=pocket[index(v,pocket)]
    const x=w*Math.cos(u*tau),side=Math.sin(u*tau)
    const pos=at(x-.45*ease(h/4),h,z+side*d-.1*x*x)
    pos.tint=.69+.31*Math.abs(x/4)
    return pos
  },hide,'leather')
  function finger(i,t,offset=0,front=0){
    const [base,x,end,width,curl]=stalls[i]
    return at(mix(base,x,t)+offset*width,mix(-3.96,end,t),
      .91+.93*Math.sin(t*Math.PI*.86)-curl*t*t*t+front*width)
  }
  for(const [i,[,,,width]] of stalls.entries()){
    m.grid(10,sections.length-1,(u,v)=>{
      const [t,r]=sections[index(v,sections)]
      const a=u*tau
      const pos=finger(i,t,r*Math.cos(a),1.03*r*Math.sin(a))
      pos.tint=.8+.2*Math.abs(Math.sin(a))
      return pos
    },i===4?'#9d5029':'#a4532c','leather')
    const edge=i===4?1:-1
    line(sections.slice(2).map(([t,r])=>finger(i,t,edge*r*.71,r*.73)),.093*width)
    for(const t of [.68,.83]){
      line([-.64,0,.64].map(s=>finger(i,t+.026*s,s,.93-.58*s*s)),.109,dark)
    }
    if(i>0&&i<4)line([finger(i-1,.924,0,.54),finger(i-1,.97,.49,.59),
      finger(i,.94,-.65,.48),finger(i,.89,0,.69)],.151,braid)
  }
  // Web flares from the thumb to the index. Rawhide laces fold around
  // the top rail and across the two leather crossbars.
  const web=(s,v,h=0)=>{
    const left=finger(3,.52+v*.418,.25,.08)
    const right=finger(4,.42+v*.541,-.23,.08)
    return add(lerp(left,right,s),back,h-.6*s*(1-s))
  }
  m.grid(6,6,(s,v)=>web(s,v),dark,'leather',false)
  for(const t of [.44,.73,.94]){
    line([0,.25,.5,.75,1].map(s=>web(s,t,.12)),t>.9?.35:.24,'#ae6232')
    line([0,.25,.5,.75,1].map(s=>web(s,t,.35)),.084,braid)
  }
  for(const s of [.28,.52,.76]){
    line([web(s,.58,.25),web(s+.055,.86,.51),web(s+.055,1.07,.07),web(s,1,-.3),web(s,.55,-.14)],.1,binding)
  }
  // Wide padded heel, wrist strap and the club's two slashes.
  m.ball(p.gloveWrist,1.56,1.67,1.54,dark,'leather',[thumb,up,back],10)
  m.ball(at(0,-3.93,.52),2.88,1.09,1.62,hide,'leather',[thumb,up,back],12)
  const strap=(x,y,z=0)=>at(x,y+.077*x*x,2.08-.169*x*x+z)
  m.grid(12,3,(u,v)=>strap(-2.78+5.56*u,-4.88+v*1.83),dark,'leather',false)
  const across=(y,z)=>[-2.76,-1.6,0,1.6,2.76].map(x=>strap(x,y,z))
  for(const h of [-4.82,-3.09])line(across(h,.01),.116,binding)
  line([-1.65,-1,0,1,1.65].map(x=>strap(x,-3.92,-.45)),.71,navy)
  for(const x of [-.56,.23])line([strap(x-.22,-4.34,.29),strap(x+.22,-3.52,.31)],.23,bone)
  for(const s of [-1,1])for(const x of [1.83,2.27]){
    line([strap(s*(x-.12),-4.63,.04),strap(s*(x+.12),-3.35,.05)],.08,braid)
  }
}

// Local Y points from wrist toward the ball, Z out of the palm. Each
// section follows the arch of the palm, leaving room for a regulation ball.
const palmSections=[
  [-.66,.15,.15,.0],[-.24,1.07,.99,0],[.24,1.19,.94,-.11],
  [.88,1.28,.91,-.36],[1.59,1.56,.91,-.66],[2.23,1.74,.87,-1],
  [2.97,1.72,.79,-1.32],[3.37,1.62,.58,-1.42],[3.74,1.34,.17,-1.48]
]

// The two pressure fingers roll over the leather. The ring and little
// fingers fold beside the ball and the thumb supports from underneath.
const digits=[
  [[.81,2.74,-1.23],[.76,3.63,-1.58],[.64,4.28,-1.69],[.54,4.89,-1.67],[.56,5.5,-1.41],[.6,5.96,-.94],[.63,6.18,-.38]],
  [[-.07,2.81,-1.31],[-.13,3.62,-1.56],[-.32,4.29,-1.75],[-.4,4.93,-1.71],[-.46,5.58,-1.41],[-.5,6.06,-.84],[-.48,6.23,-.25]],
  [[-.88,2.82,-1.29],[-1.13,3.49,-1.3],[-1.42,4.14,-1.09],[-1.61,4.7,-.83],[-1.69,5,-.36],[-1.66,4.98,.26],[-1.53,4.64,.74]],
  [[-1.38,2.44,-1],[-1.63,3,-1.18],[-1.86,3.5,-.96],[-2.02,3.99,-.72],[-2.12,4.28,-.17],[-2.09,4.08,.35],[-1.95,3.67,.64]],
  [[.68,1.02,-.14],[1.18,1.8,.15],[1.48,2.52,.34],[1.33,3.05,.81],[1.08,3.55,1.23],[.62,3.95,1.56],[.14,4.33,1.71]]
]
const extension=[
  [.99,1.44,1.12,.99,.94,.79,.62,.09],
  [.96,1.17,1.08,.99,.95,.9,.74,.1]
]
function throwingHand(m,p){
  const {ball,wrist,t}=p
  const r=p.radius??1.45
  const along=unit(sub(ball,wrist))
  const [palm,thumb]=basis(along,palmHint(t,p.armSlot??55))
  const at=frame(wrist,thumb,along,palm)
  const unload=ease((t+.014)/.058)
  const relax=ease((t-.075)/.34)
  const reset=ease((t-.99)/.39)
  const open=unload*(1-.83*relax)*(1-reset)
  const clear=(1-reset)*ease((t+.005)/.036)
  m.ball(wrist,1.13,1.09,1.11,skin,'skin',[thumb,along,palm],10)
  m.grid(14,palmSections.length-1,(u,v)=>{
    const [h,width,depth,z]=palmSections[index(v,palmSections)]
    return at(Math.cos(tau*u)*width,h,z*(1-.92*clear)+depth*Math.sin(tau*u))
  },skin,'skin')
  m.ball(at(.72,1.58,-.34+.52*clear),.85,1.34,.71,skin,'skin',[thumb,along,palm],10)
  for(const [i,knuckles] of digits.entries()){
    const path=knuckles.map(([x,y,z],j)=>{
      const reach=j/6
      const s=[1.17,.36,-.52,-1.27,1.05][i]
      const end=[6.95,7.26,6.91,6.1,4.3][i]
      const out=s+reach*(i===4?1.07:s*.39)*(.51+.49*open)
      const up=mix(knuckles[0][1],end,reach)-reach*reach*(1-open)*(i===4?.28:1.32)
      const across=i===4?.15+.94*reach:reach*reach*(1-open)*1.69
      const size=(r/1.45-1)*ease((y-2.6)/1.38)
      return at(mix(x*(1+size),out,clear),mix(y+(y-4.5)*size,up,clear),mix(z*(1+size),across,clear))
    })
    path.push(lerp(path[5],path[6],1.35))
    const axis=path.map((v,j)=>basis(sub(path[Math.min(7,j+1)],path[Math.max(0,j-1)]),i===4?along:thumb))
    const size=i===4?.5:i===3?.34:.406
    m.grid(8,7,(u,v)=>{
      const j=Math.round(v*7),[x,y]=axis[j]
      const rad=size*extension[i===4?0:1][j]
      const point=polar(path[j],x,y,u*tau,rad,rad*.91)
      point.tint=j===3||j===5?.86:1
      return point
    },skin,'skin')
  }
  if(t<-.35||t>=0)return
  m.ball(ball,r,r,r,'#fffefa','ink',null,16)
  for(const side of [-1,1]){
    const seam=[]
    for(let j=-6;j<=6;j++){
      const a=j*.234
      const x=(.49+.26*Math.sin(a)**2)*side
      seam.push(add(ball,add(mul(thumb,x*r),add(mul(along,Math.sin(a)),palm,Math.cos(a)),r*Math.sqrt(1-x*x))))
    }
    m.line(seam,.055,'#a53937','ink',4)
  }
}

export function sculptArms(m,p){
  arm(m,p.shoulder,p.elbow,p.wrist,p,false)
  arm(m,p.gloveShoulder,p.gloveElbow,p.gloveWrist,p,true)
  mitt(m,p)
  throwingHand(m,p)
}
