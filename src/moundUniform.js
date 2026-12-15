// The torso is a continuous set of cloth sections between the belt and
// the throwing shoulder. All measurements are in the delivery's inches.
import { pt,add,sub,dot,cross,unit,lerp } from './mesh.js'

const {sin,cos,sqrt,PI}=Math
const tau=PI*2
const up=pt(0,1,0)
const jersey='#e6e8ed',coach='#2a6794',navy='#11254a',ivory='#f6edda'
const skin='#c78660',hair='#2c201e'
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const index=(v,list)=>Math.round(v*(list.length-1))
function frame(origin,x,y,z){
  return (a,b,c)=>pt(origin.x+a*x.x+b*y.x+c*z.x,
    origin.y+a*x.y+b*y.y+c*z.y,origin.z+a*x.z+b*y.z+c*z.z)
}

// The two slanted bars are sewn onto the moving surface, so they
// turn and foreshorten with the cap and the upper chest.
function crest(m,point,color){
  for(const [x,w] of [[-.5,.43],[.083,.2]]){
    m.grid(3,5,(u,v)=>point(x+w*u+.44*v,v),color,'cloth',false)
  }
}

// Distance down from the clavicles, half width and half depth. The final
// row fits into the top of the pants and shares its axes with the belt.
const cut=[
  [-4.17,2.78,2.84],[-3.91,3.36,3.2],[-3.4,4.68,3.66],[-2.72,6.45,4.03],
  [-1.88,7.63,4.52],[-.77,8.61,5.16],[.56,9.04,5.59],[1.8,9.32,6.02],
  [3,9.39,6.24],[4.1,9.24,6.29],[5,8.98,6.22],[5.9,8.73,6.05],
  [6.8,8.45,5.89],[7.7,8.17,5.75],[8.55,7.98,5.69],[9.35,7.73,5.61],
  [10.1,7.55,5.55],[10.9,7.43,5.47],[11.6,7.29,5.43],[12.3,7.18,5.39],
  [13,7.15,5.44],[13.6,7.16,5.54],[14.2,7.26,5.57],[14.8,7.32,5.62],
  [15.4,7.37,5.69],[16,7.38,5.69],[16.45,7.19,5.56],[16.78,6.82,5.21],
  [17.3,6.61,5.07]
]
function fold(t){return 2*t/(1+t*t)**2}
function shirt(m,p){
  const spine=unit(sub(p.chest,p.hip))
  const waist=unit(sub(p.leadHip,p.driveHip))
  const beltFront=unit(cross(waist,lerp(up,spine,.45)))
  const belt=add(p.hip,cross(beltFront,waist),3.35)
  const shoulders=unit(sub(p.gloveShoulder,p.shoulder))
  const neck=unit(sub(p.head,p.chest))
  const chestFront=unit(cross(shoulders,spine))
  const twist=dot(waist,chestFront)
  const rows=cut.map(([d,w,r])=>{
    const f=clamp(d/17.3),weight=smooth(f)
    const center=d<0?add(p.chest,neck,-d):lerp(p.chest,belt,f)
    const side=unit(lerp(shoulders,waist,weight))
    const fore=unit(cross(side,cross(lerp(chestFront,beltFront,weight),side)))
    const local=frame(center,side,cross(fore,side),fore)
    return {d,w,r,local,collar:clamp((4.7-d)/8.87)**1.24,
      slack:smooth((d-1)/5)*smooth((17.1-d)/1.55)}
  })
  // Gather at the tuck and form diagonal tension lines under the
  // extended arm. The placket and crest sample the same folds.
  function fit(i,s,f,pad=0){
    const {d,w,r,local,collar,slack}=rows[i]
    const vee=collar*Math.max(0,f)**6
    const tension=twist*s
    const ripple=slack*(.5*s*s*fold(1.2*(d-6.7+1.9*s*s+tension))
      +.28*fold(1.32*(d-9.1+1.8*s-.4*tension))
      -.26*fold(1.5*(d-11.8-1.5*s+tension))
      +.42*fold(1.6*(d-13.4+.4*f+1.1*s+.8*tension))
      -.39*fold(1.84*(d-15.35-.9*s+.52*tension))
      +.13*smooth((d-9)/6)*sin(15*s-6*f+.6*d))
    const q=local(s*(w+ripple+pad)*(1+.07*f*f),-4.71*vee,
      f*(r+ripple+pad)*(1+.13*s*s)+1.49*vee)
    q.tint=1+.76*ripple-.24*s**6*smooth((11-d)/5)-.17*smooth((d-15.6)/1.36)
      -.19*collar*f*f
    return q
  }
  const surface=(i,a,h)=>fit(i,sin(a),cos(a),h)
  m.grid(32,rows.length-1,(u,v)=>surface(index(v,rows),tau*u),p.coach?coach:jersey)

  // Raised collar tape, with a dark compression inset up to the neck.
  const throat=add(p.chest,neck,4.58)
  const throatAt=frame(throat,shoulders,cross(chestFront,shoulders),chestFront)
  m.grid(32,3,(u,v)=>{
    const a=u*tau
    return lerp(surface(0,a),throatAt(2.06*sin(a),-.65,2.06*cos(a)),v)
  },'#0a1830')
  m.grid(32,3,(u,v)=>{
    const a=u*tau
    return lerp(surface(0,a,-.07),surface(1,a,.11),v)
  },navy)
  const seam=(a,h)=>Array.from({length:rows.length-1},(_,i)=>surface(i,a/rows[i].w,h))
  m.line(seam(-.4,.06),.104,navy)
  m.line(seam(.53,.046),.072,p.coach?'#194869':'#a4acbd')
  for(const i of [7,11,15,20,24]){
    m.ball(surface(i,0,.115),.21,.21,.21,p.coach?navy:'#9aa2b1','leather',null,6)
    m.ball(surface(i,0,.215),.16,.16,.145,ivory,'leather',null,5)
  }
  // Embroidered mark on the left breast, underarm seams taper into tuck.
  crest(m,(x,y)=>surface(12-Math.round(5*y),.47+x*.40,.12),p.coach?ivory:navy)
  for(const sign of [-1,1]){
    m.line(rows.slice(2,-1).map(({d},i)=>surface(i+2,sign*(1.61-.66*smooth((6-d)/9)),.01)),
      .067,p.coach?'#1a3f66':'#8792a4','cloth',4)
  }
}

// Anatomical sections through the brow, nose, cheek, lip and jaw.
// Height, width, facial depth, occipital depth, bridge relief, bill shade.
const face=[
  [3.5,2.08,2.55,-2.88,0,.74],[1.93,2.94,3.55,-4.01,0,.54],
  [1.15,3.03,3.63,-4.03,0,.62],[.79,3.05,3.74,-4.00,0,.65],
  [.41,3.01,3.54,-3.92,.16,.52],[.05,3,3.44,-3.71,.37,.62],
  [-.34,2.98,3.58,-3.43,.54,.84],[-.73,2.96,3.62,-3.18,.68,.96],
  [-1.09,2.87,3.58,-2.92,.91,1],[-1.39,2.83,3.5,-2.57,.66,.9],
  [-1.53,2.8,3.5,-2.34,.15,.77],[-1.94,2.71,3.59,-1.99,0,.8],
  [-2.15,2.61,3.69,-1.58,0,.8],[-2.36,2.59,3.57,-1.13,0,.65],
  [-2.52,2.53,3.67,-.83,0,.82],[-2.8,2.47,3.49,-.55,0,.75],
  [-3.13,2.32,3.61,.07,0,.68],[-3.61,1.91,3.52,.93,0,.55],
  [-3.95,1.18,3.29,1.6,0,.49],[-4.06,.11,2.63,2.34,0,.45]
]
function head(m,p){
  // Keep the gaze down the target line as the torso unwinds. A little
  // of the tilt of the shoulders carries through to the ear line.
  const shoulder=unit(sub(p.gloveShoulder,p.shoulder))
  const axis=unit(sub(p.head,p.chest))
  const side=unit(pt(1,.22*shoulder.y,.095*shoulder.z+.24*smooth((-shoulder.x-.02)/.42)))
  const nod=smooth(((p.t??0)-.012)/.142)
  const front=unit(cross(side,add(lerp(up,axis,.105+.24*nod),pt(0,0,.044))))
  const top=cross(front,side)
  const at=frame(p.head,side,top,front)
  const axes=[side,top,front]

  // The base of the neck is buried in the shirt. The nape reaches the
  // skull even when the chest folds over the front knee.
  const nape=at(0,-.45,-.84)
  const direction=unit(sub(nape,p.chest))
  const z=unit(cross(side,direction)),x=cross(direction,z)
  m.grid(24,8,(u,v)=>{
    const a=tau*u
    const muscle=clamp(1-7*(cos(a)-1.12+1.46*v)**2)
    const r=2.23+.91*(1-v)**3+.46*v**5+.13*muscle
    const q=add(add(lerp(p.chest,nape,v),x,r*sin(a)),z,r*cos(a))
    q.tint=.92-.56*v-.09*cos(a*3)+.11*muscle
    return q
  },skin,'skin')
  m.grid(32,face.length-1,(u,v)=>{
    const [y,w,f,b,nose,shade]=face[index(v,face)]
    const a=u*tau,t=cos(a)
    const bridge=nose*Math.max(0,t)**52
    const cheek=clamp(1-20*(t-.83)**2)*clamp(1-(y+.92)**2)
    const q=at(w*sin(a),y,.5*(f+b+(f-b)*t)+bridge+.24*cheek)
    const stubble=smooth((-y-1.17-1.57*t*t)/.82)
    q.tint=shade*(1-.5*stubble+.29*bridge+.11*cheek)
    return q
  },skin,'skin')
  for(const sign of [-1,1]){
    const arc=(nodes,r,color)=>m.line(nodes.map(([x,y,z])=>at(sign*x,y,z)),r,color,'skin')
    m.ball(at(3.03*sign,-.37,.02),.48,1.05,.52,'#a66348','skin',axes,8)
    m.ball(at(3.19*sign,-.37,.39),.22,.61,.18,'#623122','skin',axes,6)
    arc([[.43,.44,3.64],[1.15,.64,3.45],[1.72,.59,3.05],[2.13,.36,2.52]],.149,hair)
    arc([[.59,.03,3.43],[1.13,.14,3.23],[1.58,.16,2.96],[1.93,.07,2.66]],.099,'#40241e')
    arc([[.71,.017,3.39],[1.17,.045,3.23],[1.63,.06,2.96]],.086,'#c09a75')
    m.ball(at(1.17*sign,.07,3.23),.163,.161,.15,'#251816','skin',axes,7)
    m.ball(at(.34*sign,-1.43,3.87),.16,.065,.14,'#4e2a21','skin',axes,6)
    arc([[0,-2.31,3.62],[.51,-2.29,3.56],[1.02,-2.4,3.37]],.082,'#512921')
  }
  // Hair tapers to the temples. The detail stays locked to the skull.
  m.grid(30,5,(u,v)=>{
    const a=1.1+u*(tau-2.2),r=1-.14*v**5+.021*sin(79*u)
    const q=at(3.19*r*sin(a),1.96-v*(4.09-.73*cos(a)+.14*sin(62*u)),3.84*r*cos(a)-.24)
    q.tint=.85+.23*cos(98*u)
    return q
  },hair,'cloth',false)
  cap(m,at)
}

function cap(m,at){
  // Structured crown with six panel seams and a slightly wider front.
  const crown=(a,v,pad=0)=>{
    const angle=v*1.561
    const r=cos(angle)**.68+.012*cos(6*a)+pad
    return at(3.53*r*sin(a),1.21+.34*cos(a)*r+3.61*sin(angle),4.28*r*cos(a)-.08)
  }
  m.grid(24,9,(u,v)=>crown(tau*u,v),navy)
  for(let i=0;i<6;i++){
    const a=tau*i/6
    m.line(Array.from({length:7},(_,j)=>crown(a,.147*j,.005)),.048,'#1d3761','cloth',4)
  }
  m.ball(at(0,4.97,0),.37,.21,.4,navy,'cloth',null,8)
  crest(m,(x,y)=>crown(x*.58,.068+.348*y,.032),ivory)
  function bill(u,v,offset){
    const x=2*u-1
    const curve=sqrt(1-.96*x*x)
    return at(x*(3.43+.11*v),1.61-.65*x*x-.48*v*v+offset,
      .86+2.69*curve+v*(1.52+2.19*curve))
  }
  m.grid(18,4,(u,v)=>bill(u,v,0),navy,'cloth',false)
  m.grid(18,3,(u,v)=>bill(u,v,-.17),'#090f1e','cloth',false)
  m.grid(18,1,(u,v)=>bill(u,1,-.17*v),'#435978','cloth',false)
  for(const side of [0,1])m.grid(4,1,(u,v)=>bill(side,u,-.17*v),navy,'cloth',false)
}

export function sculptUniform(m,p){
  shirt(m,p)
  head(m,p)
}
