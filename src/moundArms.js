// Sculpt in the pitcher's local frame, in inches. Mirror the entire figure
// only after building the throwing hand, the thumb and the web of the mitt.
import {pt,add,sub,mul,cross,unit,basis,lerp,mix,stride} from './mesh.js'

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
// Classic grip from the 113312 demo. At 2 s the nails press into the
// leather above the seam. At 7 s the two raised joints are visible from
// behind. Position sections in inches with the ball centred at (0,4.5,0).
// Each digit has a root, two joint bulges and a rounded fingertip.
const knuckleDigits=[
  [[.84,3.14,-1.31],[.88,3.81,-1.55],[.91,4.35,-1.75],[.94,5.02,-1.81],[.94,5.55,-1.75],
    [.89,5.88,-1.54],[.81,6.13,-1.24],[.72,6.33,-.91],[.65,6.32,-.58],[.58,6.19,-.28],[.55,6.05,-.09],[.54,5.91,.02]],
  [[.02,3.28,-1.49],[-.07,3.91,-1.81],[-.18,4.57,-1.92],[-.33,5.16,-1.9],[-.52,5.7,-1.82],
    [-.56,6,-1.6],[-.55,6.27,-1.24],[-.54,6.43,-.88],[-.51,6.38,-.52],[-.49,6.24,-.25],[-.48,6.07,-.1],[-.47,5.91,.01]],
  [[-.7,3.16,-1.34],[-.92,3.77,-1.46],[-1.2,4.25,-1.36],[-1.43,4.65,-1.17],[-1.67,4.94,-.91],
    [-1.78,5.04,-.61],[-1.8,5.07,-.28],[-1.77,5.02,.06],[-1.71,4.96,.33],[-1.61,4.85,.57],[-1.48,4.73,.76],[-1.35,4.58,.9]],
  [[-1.18,2.78,-1.13],[-1.43,3.21,-1.21],[-1.65,3.59,-1.09],[-1.8,3.9,-.9],[-1.95,4.12,-.67],
    [-2.01,4.18,-.37],[-2.01,4.17,-.09],[-1.94,4.12,.14],[-1.82,4.01,.37],[-1.68,3.87,.55],[-1.53,3.73,.67],[-1.4,3.62,.74]],
  [[.31,.68,-.32],[.67,1.27,-.08],[.99,1.8,.17],[1.25,2.26,.49],[1.29,2.64,.76],
    [1.17,2.88,1.04],[1,3.01,1.19],[.76,3.11,1.29],[.47,3.19,1.33],[.21,3.21,1.32],[-.03,3.21,1.27],[-.26,3.21,1.19]]
]
// Rivera's cutter at 167.6 s in the 114213 demo. The index lies across
// the upper seam. The middle pad reaches farther over the ball, with
// the thumb off centre below and the last two fingers folded underneath.
const cutterDigits=[
  [[.84,3.14,-1.31],[.76,3.81,-1.59],[.66,4.35,-1.72],[.58,4.89,-1.71],[.51,5.34,-1.58],
    [.46,5.72,-1.32],[.41,6,-.99],[.39,6.16,-.62],[.39,6.23,-.25],[.4,6.2,.11],[.41,6.12,.44],[.42,5.97,.69]],
  [[.02,3.28,-1.49],[-.12,3.91,-1.8],[-.25,4.55,-1.82],[-.4,5.14,-1.68],[-.51,5.61,-1.43],
    [-.56,5.97,-1.02],[-.59,6.16,-.6],[-.59,6.23,-.16],[-.57,6.18,.27],[-.54,6.04,.67],[-.5,5.81,1.03],[-.47,5.58,1.25]],
  [[-.7,3.16,-1.34],[-.94,3.68,-1.48],[-1.22,4.01,-1.36],[-1.49,4.26,-1.12],[-1.68,4.4,-.82],
    [-1.79,4.45,-.47],[-1.83,4.41,-.11],[-1.79,4.27,.23],[-1.68,4.08,.48],[-1.48,3.86,.68],[-1.22,3.67,.83],[-1,3.53,.93]],
  [[-1.18,2.78,-1.13],[-1.44,3.16,-1.2],[-1.64,3.39,-1.07],[-1.8,3.58,-.86],[-1.92,3.68,-.62],
    [-1.98,3.67,-.33],[-1.98,3.59,-.05],[-1.92,3.46,.18],[-1.79,3.29,.38],[-1.62,3.09,.55],[-1.4,2.92,.67],[-1.2,2.8,.74]],
  [[.31,.68,-.32],[.71,1.28,-.12],[1.08,1.77,.09],[1.35,2.22,.31],[1.51,2.57,.56],
    [1.51,2.83,.81],[1.42,3,1.03],[1.24,3.13,1.18],[1.03,3.22,1.23],[.8,3.26,1.2],[.59,3.24,1.1],[.42,3.19,.98]]
]
const gripPalm=[
  // height, width, depth, centre, transverse arch
  [-2.1,1.23,1.19,.18,0],[-.55,1.12,1.02,.1,0],[-.13,1.14,.94,.02,0],
  [.34,1.17,.93,-.14,.05],[.9,1.27,.95,-.42,.12],[1.54,1.51,.98,-.68,.16],
  [2.09,1.69,.95,-.98,.25],[2.7,1.72,.8,-1.28,.32],[3.28,1.64,.69,-1.61,.34],
  [3.78,1.49,.54,-1.82,.36],[4.05,1.23,.37,-1.82,.32],[4.19,.72,.16,-1.78,.15],[4.22,.07,.02,-1.79,0]
]
const jointWidths=[1.24,1.15,1.04,.98,1.06,.97,.91,.94,.88,.87,.69,.04]
const thumbWidths=[1.42,1.77,1.55,1.26,1.13,.98,.93,.97,.94,.92,.76,.04]

// Interpolate sections through the bend instead of capping each joint
// with a separate sphere. The same path defines the nail and skin.
function section(path,t){
  const i=Math.min(Math.floor(t),path.length-2),f=t-i
  const a=path[Math.max(0,i-1)],b=path[i],c=path[i+1],d=path[Math.min(i+2,path.length-1)]
  return b.map((v,j)=>v+.5*f*(c[j]-a[j]+f*(2*a[j]-5*v+4*c[j]-d[j]+f*(3*(v-c[j])+d[j]-a[j]))))
}

// Soften the knuckles and thumb web where their skin meets the palm.
// The neutral study can afford a local normal average around each join.
function softenGrip(m,start){
  const v=m.vertices,cell=.35,buckets=new Map()
  const key=i=>Math.floor(v[i]/cell)*4096+Math.floor(v[i+1]/cell)*64+Math.floor(v[i+2]/cell)
  for(let i=start*stride;i<m.count*stride;i+=stride){
    if(v[i+1]>4.65)continue
    const k=key(i)
    if(!buckets.has(k))buckets.set(k,[])
    buckets.get(k).push(i)
  }
  const normals=v.slice(start*stride,m.count*stride)
  for(const [k,indices] of buckets){
    const nearby=[]
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
      const bucket=buckets.get(k+x*4096+y*64+z)
      if(bucket)nearby.push(...bucket)
    }
    for(const i of indices){
      let x=0,y=0,z=0
      for(const j of nearby){
        const d=(v[i]-v[j])**2+(v[i+1]-v[j+1])**2+(v[i+2]-v[j+2])**2
        if(d>=cell*cell)continue
        const w=1-d/(cell*cell),n=j-start*stride
        x+=normals[n+3]*w;y+=normals[n+4]*w;z+=normals[n+5]*w
      }
      const n=unit(pt(x,y,z))
      v[i+3]=n.x;v[i+4]=n.y;v[i+5]=n.z
    }
  }
}

function pitchGrip(m,p,at,thumb,along,open,free){
  const start=m.count
  const detailed=p.detail,r=p.radius??1.45
  const palm=gripPalm.slice(detailed?0:1)
  m.grid(detailed?44:14,(palm.length-1)*(detailed?3:1),(u,v)=>{
    const [h,w,d,z,arch]=section(palm,v*(palm.length-1))
    const x=Math.cos(tau*u),depth=Math.sin(tau*u)
    const web=detailed?.4*ease(h/1.9)*ease((3.4-h)/1.55)*ease((x+.15)/.88):0
    const tendons=detailed?.039*Math.cos(7*x*w)*ease((h-1)/2)*ease(-depth):0
    const point=at(x*(w+web),h,(z+arch*x*x+web)*(1-.91*free)+d*depth+tendons)
    point.tint=1-.07*Math.exp(-((h-.11)**2)/.006)-.05*Math.max(0,depth)
    return point
  },skin,'skin')

  const curves=p.cutter?cutterDigits:knuckleDigits
  for(const [i,rows] of curves.entries()){
    const big=i===4,side=i===2||i===3
    const radii=big?thumbWidths:jointWidths
    const width=[.404,.422,.38,.33,.49][i]
    const path=rows.map(([x,y,z],j)=>{
      const s=j/11,root=rows[0],finger=[1.13,.35,-.5,-1.24,1.02][i]
      const out=finger+s*(big?1.14:finger*.39)*(.53+.47*open)
      const up=mix(root[1],[7.28,7.55,7.04,6.2,4.53][i],s)-s*s*(1-open)*(big?.29:1.32)
      const dz=big?.15+.94*s:s*s*(1-open)*1.7
      const size=(r/1.45-1)*ease((y-2.6)/1.38)
      return [mix(x*(1+size),out,free),mix(y+(y-4.5)*size,up,free),mix(z*(1+size),dz,free),radii[j]]
    })
    const hint=big?mul(along,-1):side?unit(add(thumb,along,1.4*(1-free))):thumb
    const ring=t=>{
      const [x,y,z,rad]=section(path,t)
      const a=section(path,Math.max(0,t-.12)),b=section(path,Math.min(11,t+.12))
      const [across,back]=basis(sub(at(...b),at(...a)),hint)
      const center=at(x,y,z)
      const size=width*(t>10?radii[10]*Math.sqrt(1.001-(t-10)**2):rad)
      return (angle,offset=0)=>polar(center,back,across,angle,size*.91+offset,size+offset)
    }
    let ringAt
    m.grid(detailed?24:8,detailed?66:11,(u,v)=>{
      const t=v*11
      if(u===0)ringAt=ring(t)
      const point=ringAt(tau*u)
      const joint=Math.min(Math.abs(t-4),Math.abs(t-7))
      const bend=t<5.5?4:7
      const crease=t-bend-.18*Math.sin(tau*u+.15*i)**2
      const fold=detailed?.114*Math.exp(-((crease+.08)**2)/.008)+.075*Math.exp(-((crease-.23)**2)/.009):0
      point.tint=1-.065*Math.exp(-joint*joint/.32)+.04*Math.cos(tau*u)-fold
      return point
    },skin,'skin')
    if(detailed){
      // Curved nail plate and pale free edge on the distal phalanx.
      const nail=(u,v)=>{
        const a=(u-.5)*1.52
        const t=mix(7.82+.49*a*a,10.07-.35*a*a,v)
        return ring(t)(a,.018+.013*(1-a*a))
      }
      m.grid(14,10,nail,'#e9ac92','skin',false)
      m.grid(14,2,(u,v)=>nail(u,1+.095*v),'#f5dac1','skin',false)
    }
  }
  if(detailed)softenGrip(m,start)
  if(p.holdingBall)gripLeather(m,at,r,detailed,p.cutter)
}

// A single closed figure-eight on the sphere. At close range, lay
// 108 pairs of stitches across the join at equal distances along it.
function gripLeather(m,at,r,detailed,cutter){
  if(detailed){
    // Contact shade at the pads and a little variation in the hide.
    m.grid(104,58,(u,v)=>{
      const h=(v-.5)*3.139,y=Math.sin(h),x=Math.cos(h)*Math.cos(tau*u),z=Math.cos(h)*Math.sin(tau*u)
      const q=at(r*x,4.5+r*y,r*z)
      const dist=cutter?(x<0?z-.52:z-.15):z
      const top=Math.exp(-((Math.abs(x)-.37)**2+dist*dist)/.104)*ease(y)
      const lower=ease((-y-.48)/.39)*ease((z+.2)/.83)
      q.tint=.98+.012*Math.sin(345*x+79*y+451*z)-.17*top-.16*lower-.19*ease(-x/.94)-.08*ease(-z)
      return q
    },'#fffefa','ink')
  }else m.ball(at(0,4.5,0),r,r,r,'#fffefa','ink',null,16)
  const seam=t=>{
    const x=.74*Math.cos(t)+.26*Math.cos(3*t)
    const y=.74*Math.sin(t)-.26*Math.sin(3*t)
    const z=2*Math.sqrt(.74*.26)*Math.sin(2*t)
    const a=(x+y)*Math.SQRT1_2,b=(x-y)*Math.SQRT1_2
    if(cutter){
      // Rotate the seam underneath both pads, leaving a transverse
      // band of stitches visible across the bottom of the palm view.
      return pt(.3782*b-.2206*a-.8991*z,.5951*b+.8019*a+.0536*z,.7091*b-.5553*a+.4345*z)
    }
    return pt(.669*b+.743*z,a,.669*z-.743*b)
  }
  const toWorld=q=>at(q.x,4.5+q.y,q.z)
  const n=detailed?324:36,points=[],arc=[0]
  for(let i=0;i<=n;i++){
    const q=seam(i*tau/n)
    points.push(toWorld(mul(q,r)))
    if(i){
      const d=sub(points[i],points[i-1])
      arc.push(arc[i-1]+Math.hypot(d.x,d.y,d.z))
    }
  }
  m.line(points,detailed?.012:.048,detailed?'#997569':'#a53937','ink',detailed?6:4)
  if(!detailed)return
  let k=1
  for(let i=0;i<108;i++){
    const s=arc[n]*(i+.5)/108
    while(s>arc[k])k++
    const t=tau/n*(k-1+(s-arc[k-1])/(arc[k]-arc[k-1]))
    const q=seam(t),along=unit(sub(seam(t+.001),seam(t-.001)))
    const across=cross(q,along)
    for(const side of [-1,1]){
      const thread=[0,.32,.72,1].map(u=>{
        const v=add(add(mul(q,r),across,side*.117*u),along,.035-.078*u)
        return toWorld(mul(unit(v),r+.008+.013*Math.sin(Math.PI*u)-.023*u**6))
      })
      m.line(thread,.018,'#ba2938','ink',6)
    }
  }
}

export function throwingHand(m,p){
  const {ball,wrist,t=-.12}=p
  const r=p.radius??1.45
  const along=unit(sub(ball,wrist))
  const grip=p.knuckleball||p.cutter
  const [palm,thumb]=basis(along,grip&&p.detail?pt(0,0,1):palmHint(t,p.armSlot??55))
  const at=frame(wrist,thumb,along,palm)
  const unload=ease((t+.014)/.058)
  const relax=ease((t-.075)/.34)
  const reset=ease((t-.99)/.39)
  const open=unload*(1-.83*relax)*(1-reset)
  if(grip)return pitchGrip(m,p,at,thumb,along,open,ease(t/.041)*(1-reset))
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
  if(!p.holdingBall)return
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
