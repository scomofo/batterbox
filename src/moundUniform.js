import { clothWave } from './playerDynamics.js'
// The torso is a continuous set of cloth sections between the belt and
// the throwing shoulder. All measurements are in the delivery's inches.
import { pt,add,sub,dot,cross,unit,lerp,length,mix } from './mesh.js'
import { moundHead } from './moundHead.js'

const {sin,cos,sqrt,PI}=Math
const tau=PI*2
const up=pt(0,1,0)
const jersey='#f2f0eb',coach='#2a6794',navy='#13274a',ivory='#f6edda'
const red='#bf363f'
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
  const flex=smooth((1-spine.y)*1.85)
  const chestFront=unit(cross(shoulders,spine))
  const twist=dot(waist,chestFront)
  // Keep the extension under each sleeve independent. A raised elbow
  // pulls on the armhole while the shorter side seam buckles at the ribs.
  const ease=(shoulder,hip)=>Math.tanh(.67*(21-length(sub(shoulder,hip))))
  const arm=(shoulder,elbow)=>smooth((dot(spine,unit(sub(elbow,shoulder)))+.8)/1.15)
  const driveEase=ease(p.shoulder,p.driveHip),leadEase=ease(p.gloveShoulder,p.leadHip)
  const reach=arm(p.shoulder,p.elbow),tuck=arm(p.gloveShoulder,p.gloveElbow)
  // The stride pulls loose cloth toward the braced leg before the
  // throwing shoulder comes through. Let the tail stay in the belt.
  const plant=p.t-p.plant
  const brace=smooth((plant+.23)/.23)-smooth(plant/.16)
  // Soft contact shade follows the glove as it moves off the chest.
  const shadow=(q,center,sq)=>Math.min(1,sq/((q.x-center.x)**2+(q.y-center.y)**2+(q.z-center.z)**2+.01))
  const rows=cut.map(([d,w,r])=>{
    const f=clamp(d/17.3),weight=smooth(f)
    const center=d<0?add(p.chest,neck,-d):lerp(p.chest,belt,f)
    // Let the material at the ribs follow the chest through release,
    // with a small delay that increases toward the bottom of the shirt.
    const band=smooth(d/5)*smooth((16.5-d)/6)
    const inhale=(p.breath??0)*band
    const time=p.t-.048*f
    const turn=(p.coach?.52:1)*(smooth((time+.13)/.117)
      -1.27*smooth((time+.006)/.128)+.27*smooth((time-.15)/.19))
    const lag=turn*band
    const ride=smooth((d-6)/6)*smooth((17-d)/3.5)*(.69*turn+.26*brace)
    const side=unit(add(lerp(shoulders,waist,weight),chestFront,.066*lag))
    const fore=unit(cross(side,cross(lerp(chestFront,beltFront,weight),side)))
    const local=frame(center,side,cross(fore,side),fore)
    const wave=clothWave(p.t,d)*(p.coach?.52:1)
    return {d,w,r,local,inhale,lag,ride,wave,collar:clamp((4.7-d)/8.87)**1.24,
      slack:smooth((d-1)/5)*smooth((17.1-d)/1.55)}
  })
  // Gather at the tuck and form diagonal tension lines under the
  // extended arm. The placket and crest sample the same folds.
  function fit(i,s,f,pad=0){
    const {d,w,r,local,inhale,lag,ride,wave,collar,slack}=rows[i]
    const vee=collar*Math.max(0,f)**6
    const compression=mix(driveEase,leadEase,.5+.5*s)
    const raised=s*s*mix(reach,tuck,.5+.5*s)
    const tension=(twist-.41*lag)*s
    const roll=wave*(.18+.82*s*s)*(1+.31*compression-.31*raised)
    const rise=ride*s*s*(1+.32*compression-.25*s-.2*raised)-.29*roll*s
    const pull=s*s*smooth((12-d)/6)
    // Bias fabric toward the loaded side as the shoulders rotate. Short
    // folds fan out below the armpit and gather on the compressed side.
    const dart=d-4.9+3.7*s*s+.96*tension+1.08*raised
    const pinch=s*s*clamp(1-.22*d)*clamp((d+3)*.6)
    const stretch=twist*(1-.58*flex)
    const foldSide=clamp(.55*s*s+.5*flex-.44*stretch*s)
    const wrinkles=pinch*(.38*fold(1.45*dart)+.26*fold(1.2*dart+2.67))
      +slack*(foldSide*(.48*fold(1.5*(d-6.1+4.8*s*s-1.6*stretch*s))
      +.34*fold(1.86*(d-9+3.5*s*s+.8*stretch))-.32*fold(2*(d-14.8-1.73*s)))
      +.61*pull*fold(1.2*(d-6.7+1.9*s*s+tension))
      +.34*fold(1.21*(d-8.6+2.62*s-.4*tension))
      -.32*fold(1.43*(d-11.8-3.67*s+tension+1.1*flex+.38*inhale+.6*compression))
      +.37*fold(1.6*(d-13.45+.4*f+1.28*s+.8*tension+.45*flex+.45*rise))
      -.54*fold(1.84*(d-15.35-.9*s+.52*tension+.44*compression+.24*rise))
      +.116*smooth((d-7)/7)*sin(17*s-5*f+.68*d)
      +.061*sin(32*s+f*6+.29*d))
    // A diagonal pull from the raised sleeve meets the opposing folds
    // at the ribs. Carry it around to the back, fading near the placket.
    const sweep=d-8.9+6.1*s*s+1.8*raised-1.67*stretch*s
    const fan=slack*s*s*(.76*fold(sweep)-.49*fold(1.4*(sweep-1.92)))
    const ripple=(wrinkles+fan)*(1.14+.47*compression-.22*inhale-.16*raised)+.44*rise+.23*roll
    const pec=clamp(1-((d-2.55)/3.5)**2)*f*f
    const chest=pec*(.16+.43*clamp(1-7.4*(Math.abs(s)-.49)**2))
    const q=local(s*(w+.13*inhale+ripple+pad)*(1+.09*f*f),-3.61*vee+.11*inhale+.48*raised*slack+rise,
      f*(r+(.16+.06*f)*inhale+ripple+pad)*(1+.145*s*s)+1.64*vee+chest)
    // Cavity shade at the placket, sleeve join and waistband.
    const stitch=clamp(1-9*Math.abs(Math.abs(s)*w-.62))
    q.tint=Math.max(.5,1+.53*ripple)-.31*pull*pull-.27*smooth((d-15.62)/1.24)
      -.27*collar*f*f-.13*stitch*clamp(f)-.11*pinch
    if(f>0){
      const glove=shadow(q,p.glove,25),chin=shadow(q,p.head,26)
      q.tint*=1-.38*glove*glove-.27*chin*chin
    }
    return q
  }
  const surface=(i,a,h)=>fit(i,sin(a),cos(a),h)
  m.grid(40,rows.length-1,(u,v)=>{
    const i=index(v,rows),a=tau*(u>.5?u-1:u),q=surface(i,a)
    // Lay out the lettering on the flat pattern so it bends with
    // the trunk. Each button stays between the two halves of the text.
    if(!p.coach)q.uv=[.5+a/1.98,(rows[i].d-1.15)/9.9]
    return q
  },p.coach?coach:jersey)

  // Raised collar tape, with a dark compression inset up to the neck.
  const throat=add(p.chest,neck,4.98)
  const throatAt=frame(throat,shoulders,cross(chestFront,shoulders),chestFront)
  m.grid(40,3,(u,v)=>{
    const a=u*tau
    return lerp(surface(0,a),throatAt(1.46*sin(a),-.32,1.46*cos(a)),v)
  },'#0a1830')
  // A single sewn collar edge keeps the trim connected as the chest
  // folds forward and the opening changes shape.
  const neckband=(u,v)=>lerp(surface(0,tau*u,.03),surface(1,tau*u,.12),v)
  m.grid(40,1,(u,v)=>neckband(u,.71*v),navy)
  m.grid(40,1,(u,v)=>neckband(u,.71+.29*v),p.coach?ivory:red)
  // Stitch to the actual facets. Sampling a smooth curve between grid
  // vertices can bury the piping inside the gathered fabric at the waist.
  const seam=(a,h)=>Array.from({length:rows.length-1},(_,i)=>{
    const edge=Math.sign(a)*tau/40
    return lerp(surface(i,0,h),surface(i,edge,h),a/(rows[i].w*edge))
  })
  m.line(seam(-.4,.112),.17,navy)
  m.line(seam(.48,.102),.125,p.coach?'#194869':red)
  for(const i of [7,11,15,20,24]){
    m.ball(surface(i,0,.115),.21,.21,.21,p.coach?navy:'#9aa2b1','leather',null,6)
    m.ball(surface(i,0,.215),.16,.16,.145,ivory,'leather',null,5)
  }
  // The coach wears a plain blue training top with a small crest.
  if(p.coach)crest(m,(x,y,h=0)=>{
    const t=13-5.8*y,i=Math.floor(t),a=.52+x*.615
    return lerp(surface(i,a,.133+h),surface(i+1,a,.133+h),t-i)
  },ivory)
  // Run the raglan seam from the collar to the pit, then continue
  // down the side in matching thread. Sample the two adjacent columns
  // so the tape stays on the folds even as the armhole rises.
  const step=tau/40
  for(const sign of [-1,1]){
    const gusset=rows.slice(1,-1).map(({d},i)=>{
      const a=1.64-.89*smooth((6-d)/9)
      const left=step*Math.floor(a/step)
      return lerp(surface(i+1,sign*left,.079),surface(i+1,sign*(left+step),.079),(a-left)/step)
    })
    m.line(gusset.slice(0,13),.087,p.coach?'#1a3f66':navy,'cloth',5)
    m.line(gusset.slice(12),.061,p.coach?'#234b70':'#a2a5ac','cloth',4)
  }
}

function cap(m,at){
  // Structured crown with six panel seams and a slightly wider front.
  const crown=(a,v,pad=0)=>{
    const angle=v*1.561
    const r=cos(angle)**.72-.009*cos(6*a)+.009*sin(12*a+.7)*sin(8*v)+pad
    return at(3.46*r*sin(a),1.08+.28*cos(a)*r+3.52*sin(angle),4.45*r*cos(a)-.08)
  }
  m.grid(36,10,(u,v)=>{
    const q=crown(tau*u,v)
    q.tint=.83+.2*smooth(5*v)-.125*cos(6*tau*u)**12
    q.uv=[u+3,v]
    return q
  },navy)
  for(let i=0;i<6;i++){
    const a=tau*i/6
    m.line(Array.from({length:9},(_,j)=>crown(a,.108*j,.008)),.048,'#203763','cloth',4)
  }
  m.grid(36,1,(u,v)=>crown(tau*u,v*.036,.009),'#0a1731')
  for(let i=0;i<6;i++){
    const a=tau*(i+.5)/6
    m.ball(crown(a,.56,.016),.123,.123,.123,'#30446a','cloth',null,5)
    m.ball(crown(a,.56,.035),.093,.093,.093,'#081122','cloth',null,5)
  }
  m.ball(at(0,4.68,0),.37,.21,.4,red,'cloth',null,8)
  crest(m,(x,y,h=0)=>crown(x*.66,.063+.384*y,.02+h*.25),ivory)
  function bill(u,v,offset){
    const x=2*u-1
    const curve=sqrt(1-.96*x*x)
    return at(x*(3.43+.11*v),1.54-.82*x*x-.48*v*v+offset,
      1.17+2.39*curve+v*(1.39+2.36*curve))
  }
  m.grid(18,4,(u,v)=>bill(u,v,0),navy,'cloth',false)
  m.grid(18,3,(u,v)=>bill(u,v,-.17),'#090f1e','cloth',false)
  m.line(Array.from({length:19},(_,i)=>bill(i/18,.91,.005)),.032,'#263b5b','cloth',4)
  m.grid(18,1,(u,v)=>bill(u,1,-.17*v),red,'cloth',false)
  for(const side of [0,1])m.grid(4,1,(u,v)=>bill(side,u,-.17*v),navy,'cloth',false)
}

export function sculptUniform(m,p){
  shirt(m,p)
  moundHead(m,p,cap)
}
