// The torso is a continuous set of cloth sections between the belt and
// the throwing shoulder. All measurements are in the delivery's inches.
import { pt,add,sub,dot,cross,unit,lerp,mul } from './mesh.js'

const {sin,cos,sqrt,PI}=Math
const tau=PI*2
const up=pt(0,1,0)
const jersey='#f2f0eb',coach='#2a6794',navy='#13274a',ivory='#f6edda'
const skin='#c78155',hair='#261920',red='#bf363f'
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const index=(v,list)=>Math.round(v*(list.length-1))
function frame(origin,x,y,z){
  return (a,b,c)=>pt(origin.x+a*x.x+b*y.x+c*z.x,
    origin.y+a*x.y+b*y.y+c*z.y,origin.z+a*x.z+b*y.z+c*z.z)
}

// Symmetric varsity A. Each stroke hugs the cloth, including the little
// foot serifs and the contrasting thread across the top of the crossbar.
function crest(m,point,color){
  for(const side of [-1,1]){
    m.grid(2,6,(u,v)=>point(side*(.315-.256*v+.19*(u-.5)),v),color,'cloth',false)
    m.grid(3,2,(u,v)=>point(side*(.108+.396*u),v*.144),color,'cloth',false)
  }
  m.grid(3,2,(u,v)=>point(.39*(u-.5),.255+v*.148),color,'cloth',false)
  m.grid(4,1,(u,v)=>point(.58*(u-.5),.352+v*.076,.04),red,'cloth',false)
}

// Distance down from the clavicles, half width and half depth. The final
// row fits into the top of the pants and shares its axes with the belt.
const cut=[
  [-4.57,2.78,2.84],[-4.24,3.36,3.2],[-3.78,4.68,3.66],[-3.33,6.45,4.03],
  [-2.81,7.81,4.52],[-1.66,8.88,5.16],[-.11,9.17,5.59],[1.5,9.39,6.02],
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
    const pull=s*s*smooth((12-d)/6)
    const ripple=slack*(.63*pull*fold(1.2*(d-6.7+1.9*s*s+tension))
      +.34*fold(1.21*(d-8.6+2.62*s-.4*tension))
      -.31*fold(1.43*(d-11.8-2.58*s+tension))
      +.45*fold(1.6*(d-13.45+.4*f+1.68*s+.8*tension))
      -.49*fold(1.84*(d-15.35-.9*s+.52*tension))
      +.21*smooth((d-7)/7)*sin(17*s-5*f+.57*d)
      +.061*sin(32*s+f*6+.29*d))
    const q=local(s*(w+ripple+pad)*(1+.09*f*f),-4.18*vee,
      f*(r+ripple+pad)*(1+.145*s*s)+1.49*vee)
    q.tint=1+.60*ripple-.38*pull*pull-.22*smooth((d-15.6)/1.36)
      -.19*collar*f*f
    return q
  }
  const surface=(i,a,h)=>fit(i,sin(a),cos(a),h)
  m.grid(32,rows.length-1,(u,v)=>surface(index(v,rows),tau*u),p.coach?coach:jersey)

  // Raised collar tape, with a dark compression inset up to the neck.
  const throat=add(p.chest,neck,4.98)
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
  m.line(seam(-.4,.098),.159,navy)
  m.line(seam(.48,.066),.087,p.coach?'#194869':red)
  for(const i of [7,11,15,20,24]){
    m.ball(surface(i,0,.115),.21,.21,.21,p.coach?navy:'#9aa2b1','leather',null,6)
    m.ball(surface(i,0,.215),.16,.16,.145,ivory,'leather',null,5)
  }
  // Embroidered mark on the left breast, underarm seams taper into tuck.
  // Interpolate between the sculpted mesh rows for the embroidered crest.
  crest(m,(x,y,h=0)=>{
    const t=13-5.8*y,i=Math.floor(t),a=.52+x*.615
    return lerp(surface(i,a,.133+h),surface(i+1,a,.133+h),t-i)
  },p.coach?ivory:navy)
  for(const sign of [-1,1]){
    m.line(rows.slice(1,14).map(({d},i)=>surface(i+1,sign*(1.68-.93*smooth((6-d)/9)),.06)),
      .082,p.coach?'#1a3f66':navy,'cloth',4)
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
  const yaw=(p.play?.gaze??0)*PI/180
  const lift=(p.play?.lift??0)*PI/180
  const side=unit(pt(cos(yaw),.22*shoulder.y,sin(yaw)+.095*shoulder.z+.24*smooth((-shoulder.x-.02)/.42)))
  const nod=smooth(((p.t??0)-.012)/.142)
  const down=unit(cross(side,add(lerp(up,axis,.105+.24*nod),pt(0,0,.044))))
  const front=lift?add(mul(down,cos(lift)),cross(down,side),sin(lift)):down
  const top=cross(front,side)
  const at=frame(add(p.head,top,-.64),side,top,front)
  const axes=[side,top,front]

  // The base of the neck is buried in the shirt. The nape reaches the
  // skull even when the chest folds over the front knee.
  const nape=at(0,-.45,-.84)
  const direction=unit(sub(nape,p.chest))
  const z=unit(cross(side,direction)),x=cross(direction,z)
  m.grid(24,8,(u,v)=>{
    const a=tau*u
    const muscle=clamp(1-7*(cos(a)-1.12+1.46*v)**2)
    const r=2.33+1.48*(1-v)**2+.46*v**5+.18*muscle
    const q=add(add(lerp(p.chest,nape,v),x,r*sin(a)),z,r*cos(a))
    q.tint=.92-.56*v-.09*cos(a*3)+.11*muscle
    return q
  },skin,'skin')
  m.grid(42,face.length-1,(u,v)=>{
    const [y,w,f,b,nose,shade]=face[index(v,face)]
    const a=u*tau,t=cos(a)
    const bridge=nose*Math.max(0,t)**44
    const cheek=clamp(1-28*(t-.81)**2)*clamp(1-(y+.92)**2)
    const socket=clamp(1-68*(t-.905)**2)*clamp(1-4*y*y)
    const q=at(w*sin(a)*(1+.06*cheek),y,.5*(f+b+(f-b)*t)+bridge+.31*cheek-.115*socket)
    const jaw=smooth((.19-y-2.31*t*t)/.67)
    const lip=clamp(1-22*(t-1)**2)*clamp(1-8*(y+2.36)**2)
    const beard=jaw*(1-.72*lip)
    q.tint=shade*(1-.51*beard+.29*bridge+.16*cheek-.18*socket)
    return q
  },skin,'skin')
  for(const sign of [-1,1]){
    const arc=(nodes,r,color)=>m.line(nodes.map(([x,y,z])=>at(sign*x,y,z)),r,color,'skin')
    m.ball(at(3.03*sign,-.37,.02),.48,1.05,.52,'#a66348','skin',axes,8)
    m.ball(at(3.19*sign,-.37,.39),.22,.61,.18,'#623122','skin',axes,6)
    arc([[.42,.44,3.69],[1.15,.62,3.45],[1.72,.59,3.14],[2.13,.36,2.64]],.156,hair)
    arc([[.58,.03,3.49],[1.13,.16,3.31],[1.58,.19,3.01],[1.93,.07,2.75]],.107,'#311915')
    arc([[.71,-.012,3.43],[1.17,.01,3.28],[1.67,.06,3]],.094,'#e6b99a')
    m.ball(at(1.17*sign,.04,3.31),.17,.18,.16,'#261615','skin',axes,7)
    m.ball(at(.36*sign,-1.43,3.94),.19,.084,.15,'#3c211a','skin',axes,6)
    arc([[0,-2.29,3.68],[.51,-2.31,3.62],[1.02,-2.4,3.43]],.096,'#351914')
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
  m.ball(at(0,4.97,0),.37,.21,.4,red,'cloth',null,8)
  crest(m,(x,y,h=0)=>crown(x*.69,.055+.415*y,.032+h*.25),ivory)
  function bill(u,v,offset){
    const x=2*u-1
    const curve=sqrt(1-.96*x*x)
    return at(x*(3.43+.11*v),1.61-.65*x*x-.48*v*v+offset,
      .86+2.69*curve+v*(1.52+2.19*curve))
  }
  m.grid(18,4,(u,v)=>bill(u,v,0),navy,'cloth',false)
  m.grid(18,3,(u,v)=>bill(u,v,-.17),'#090f1e','cloth',false)
  m.grid(18,1,(u,v)=>bill(u,1,-.17*v),red,'cloth',false)
  for(const side of [0,1])m.grid(4,1,(u,v)=>bill(side,u,-.17*v),navy,'cloth',false)
}

export function sculptUniform(m,p){
  shirt(m,p)
  head(m,p)
}
