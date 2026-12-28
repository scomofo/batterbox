import { cuffWave } from './playerDynamics.js'
// Sculpt in the pitcher's local frame, in inches. Mirror the entire figure
// only after building the throwing hand, the thumb and the web of the mitt.
import {pt,add,sub,mul,cross,dot,unit,basis,lerp,mix,stride,bindPart,placePart} from './mesh.js'
import { stitches } from './leather.js'
import {armRelief,tintArm} from './sculptMuscle.js'

const tau=2*Math.PI
const navy='#13274a', bone='#f6edda', skin='#b47350'
const ease=n=>{
  const x=Math.max(0,Math.min(1,n))
  return x*x*(3-2*x)
}
const polar=(origin,x,y,a,rx,ry=rx)=>add(add(origin,x,rx*Math.cos(a)),y,ry*Math.sin(a))
const frame=(o,x,y,z)=>(u,v,w)=>pt(o.x+x.x*u+y.x*v+z.x*w,o.y+x.y*u+y.y*v+z.y*w,o.z+x.z*u+y.z*v+z.z*w)
const index=(v,rows)=>Math.round(v*(rows.length-1))

// Cut a sleeve in humerus space. The attached cap blends into the yoke.
// Leave the rolled hem loose enough to cast a shadow on the biceps.
const sleeve=[
  [-3.12,.09],[-2.94,1.64],[-2.31,2.78],[-1.58,3.41],[-.86,3.61],[-.73,3.55],
  [-.57,3.65],[.37,3.73],[1.28,3.66],[2.12,3.52],[2.69,3.38],[3.32,3.52],
  [3.81,3.33],[4.54,3.46],[5.02,3.28],[5.57,3.28],[6.28,3.19],[7.1,3.19],
  [7.28,3.24],[7.41,3.1],[7.38,2.22]
]
const bell=t=>1/(1+t*t)**2
const segments=20
const ring=Array.from({length:segments},(_,i)=>{
  const a=tau*i/segments
  return {a,x:Math.cos(a),y:Math.sin(a)}
})
function panel(t,r){
  const free=ease((t+1)/3)
  const yoke=.065*ease((3.4-t)/4.5)+.38*ease((1.5-t)/4.4)
  return ring.map(({a,x,y})=>{
    const skew=.23*x+.14*Math.cos(3*a+t*.38)+.12*Math.sin(a*4-.4*t)
    const dart=t-3.06+.67*Math.sin(2*a)-.84*x
    const fold=.17*Math.sin(4*a+.34*t)+.103*Math.cos(6*a-.24*t)
      +.65*dart*bell(dart)+.07*Math.cos(8*a+.28*t)
      -.24*bell(1.24*(dart-1.23))+.12*bell(1.14*(dart-2.19))
    const radius=r+fold*free
    return {t:t+free*skew,x:x*radius,y:y*radius,yoke,loose:ease((t-.25)/6.6),
      tint:t>7.33?.48:t===-.73?.89:1+.57*free*fold}
  })
}
const panels=sleeve.map(([t,r])=>panel(t,r))
const piping=[
  [panel(5.5,3.36),panel(5.83,3.35),'#bf363f'],
  [panel(6.04,3.32),panel(7.06,3.29),navy],
  [panel(7.07,3.28),panel(7.26,3.29),bone]
]
function jersey(m,shoulder,upper,x,y,p,gloved){
  const {chest,coach}=p
  const at=frame(shoulder,upper,x,y)
  // The glove reaches out at plant, well before the throwing arm
  // accelerates. Let each opening trail its arm and settle separately.
  const time=gloved?p.t-p.plant:p.armTime
  const lag=(gloved?.62:p.armRate)*(ease((time+.106)/.108)
    -1.4*ease((time-.002)/.116)+.4*ease((time-.118)/.169))
  const drift=add(pt(0,-.18,-.34*lag),upper,-.23*lag)
  const flutter=.036*cuffWave(time)*(gloved?.62:p.armRate)
  function sew(u,row){
    const s=row[Math.round(u*segments)]
    const oval=flutter*s.loose
    const q=lerp(at(s.t,s.x*(1+oval),s.y*(1-oval)),chest,s.yoke)
    q.x+=s.loose*drift.x
    q.y+=s.loose*drift.y
    q.z+=s.loose*drift.z
    q.tint=s.tint
    q.uv=[3+u,s.t*.095]
    return q
  }
  m.grid(segments,panels.length-1,(u,v)=>sew(u,panels[index(v,panels)]),coach?'#2a6794':'#f2f0eb')
  for(const [a,b,color] of piping)m.grid(segments,1,(u,v)=>sew(u,v?b:a),color)
}

// Distances from the elbow in inches along each bone, followed by radii
// in and across the bend plane. Build both arms from the same continuous
// surface so even a fully tucked glove has no overlapping elbow caps.
const limbRings=[
  [-8.35,2.46,2.22],[-7.15,2.55,2.31],[-6.1,2.56,2.32],[-5.15,2.48,2.22],
  [-4.18,2.32,2.09],[-3.25,2.12,1.94],[-2.15,1.91,1.86],[-1.1,1.79,1.8],[-.51,1.74,1.79],
  ...Array(7).fill([0,1.72,1.8]),
  [.54,1.75,1.85],[1.35,1.86,1.95],[2.19,2,2.06],[3.1,2.06,2.04],[4.15,2,1.94],
  [5.45,1.8,1.76],[6.8,1.58,1.55],[8.3,1.37,1.4],[9.7,1.2,1.31],[10.9,1.1,1.24],
  [11.66,1.08,1.22],[12.18,1.05,1.16],[12.8,.99,1.06]
]
const profile=limbRings.map(([t,r,s],i)=>{
  const turn=Math.max(0,Math.min(1,(i-9)/6))
  const roll=Math.sin(Math.PI*turn)
  const taper=ease(Math.abs(t)/(t<0?8.35:9.7))
  const cuff=.4+.6*ease((t+6.9)/3)
  const points=ring.map(({a,x,y})=>{
    const inside=ease((x+.19)/1.14)
    const {shape:muscle,flex,shade,skin}=armRelief(t,x,y)
    const bone=roll*Math.max(0,-x)**6
    const wrinkle=.051*Math.sin(4*t+3*a)*bell(.48*t)*(1-roll)
    const occlusion=.3*inside*bell(.35*t)
    return {x,y,skin,muscle,wrinkle,occlusion,flex:flex+.083*bone,shade:cuff*shade*(1-.057*bone)}
  })
  return {t,r,s,turn,roll,taper,points,twist:ease((t-6)/6)}
})

function arm(m,shoulder,elbow,wrist,p,gloved){
  const upper=unit(sub(elbow,shoulder)),lower=unit(sub(wrist,elbow))
  const [inside,side]=basis(upper,lower)
  jersey(m,shoulder,upper,inside,side,p,gloved)
  const angle=Math.acos(Math.max(-1,Math.min(1,dot(upper,lower))))
  const flex=ease((angle-.52)/1.88),tan=Math.tan(angle*.5)
  const planes=profile.map(({turn})=>{
    const axis=add(mul(upper,Math.cos(turn*angle)),inside,Math.sin(turn*angle))
    return frame(elbow,axis,cross(side,axis),side)
  })
  // Round the outer elbow about the joint. Each inner strip runs along
  // a smaller tangent fillet that compresses as the glove folds inward.
  const squeeze=Math.min(1,2.17/tan)
  const hinge=ring.map(({x})=>{
    const reach=.17+.5*(Math.sqrt((1.72*x)**2+.14)+1.72*x)
    const offset=reach*squeeze
    return {shift:add(mul(upper,-offset*tan),inside,offset),offset,compress:(reach-offset)*ease((x+.18)/.5)}
  })
  // Flatten the distal radius along the rotating palm. Quadratic weights
  // avoid any sudden flip when the thumb turns through the viewing axis.
  const palm=gloved?p.gloveBack:p.throwPalm
  const radial=palm?dot(palm,cross(side,lower)):0,lateral=palm?dot(palm,side):0
  function section(j,i,pad=0){
    const {t,r,s,turn,roll,taper,points,twist}=profile[i]
    const {x,y,muscle,wrinkle,occlusion,flex:bulge,shade}=points[j]
    const {shift,offset,compress}=hinge[j]
    const dr=gloved?wrinkle:.084*twist*(1-2*(radial*x+lateral*y)**2)
    const scale=1+muscle+bulge*flex+dr
    // Spread the rings at extension so the nearly straight elbow shades
    // smoothly. On a tight fold, flatten the inside instead of inverting it.
    const distance=t+(t>0?-1:1)*offset*tan*taper+(turn-.5)*.5*(1-flex)*(1-taper)
    const depth=x*(r*scale+pad)-offset-compress*(1-taper)
    const q=add(planes[i](distance,depth,y*(s*(scale+.022*roll*flex)+pad)),shift)
    q.tint=shade*(1+.69*muscle-occlusion*flex+(gloved?wrinkle:0))
    // Keep skin grain on the same strip of forearm when the wrist rolls.
    // Positive heights keep these samples above the jaw shading band.
    if(!gloved)q.uv=[r*x+.29*y,t+13+.82*y]
    return q
  }
  const base=m.count
  m.grid(segments,profile.length-1,(u,v)=>section(Math.round(u*segments),index(v,profile)),
    gloved?navy:skin,gloved?'cloth':'skin')
  if(!gloved)tintArm(m,base,profile)
  if(gloved){
    m.line([16,18,19,20,22,24,25].map(i=>section(6,i,.018)),.056,'#465d81','cloth',4)
    m.grid(segments,1,(u,v)=>{
      const j=Math.round(u*segments)
      return lerp(section(j,25,.05),section(j,26,.05),v*.5)
    },'#bf363f')
  }
}

// In the unmirrored rig this is a left-hand glove. Viewed from the
// back with fingers up, the thumb is on the left. All dimensions are
// in inches, with the origin inside the pocket, 4.5" above the wrist.
const hide='#7e4023',dark='#261417',binding='#b37644',braid='#deb16d'
const pocket=[
  // height, half width, padding, depth
  [-4.76,.18,.12,.18],[-4.47,1.6,1.15,.26],[-3.9,2.18,1.36,.36],
  [-3,2.55,1.37,.59],[-1.65,2.96,1.16,.84],[0,3.23,.83,1.04],
  [1.45,3.31,.72,1.07],[2.52,3.26,.62,1.02],[3.4,3.01,.57,.92],
  [4,2.31,.4,.89],[4.42,1.35,.32,.87],[4.6,.12,.1,.83]
]
// The little finger and the padded thumb close around the ball.
const stalls=[
  // base X, tip X, height, half width, inward curl
  [-1.57,-3.32,4.16,.78,.5],[-.76,-2.25,4.78,.74,.39],
  [.02,-1.12,4.99,.73,.27],[.78,.07,4.96,.75,.27],
  [1.43,3.23,3.23,1.06,.79]
]
const sections=[[0,.18],[.11,.72],[.23,.96],[.4,1],[.63,.95],[.8,.89],[.91,.85],[.951,.8],[.985,.56],[1,.06]]
let mitt
export function pitchingGlove(m,p){
  const up=unit(sub(p.glove,p.gloveWrist))
  const back=p.gloveBack,thumb=cross(back,up)
  mitt??=bindPart(makeMitt)
  placePart(m,mitt,p.glove,mul(thumb,-1),up,back)
}

// Build all welts and lacing in glove space once. The thumb is left of
// the palm in this frame, before the pitcher is mirrored for a lefty.
function makeMitt(m){
  const thumb=pt(-1,0,0),up=pt(0,1,0),back=pt(0,0,1)
  const local=(x,y,z)=>pt(-x,y,z)
  // Carry the same cupped shape through the shell, rolled welts and
  // fingers, with a flatter heel where the sleeve enters the glove.
  const at=(x,y,z)=>local(x,y,z-(.05+.062*ease((y+3.9)/5))*x*x-.066*Math.max(0,y-.7)**2)
  const line=(points,r=.085,color=binding)=>m.line(points,r,color,'leather',5)
  const shell=(a,i,extra=0)=>{
    const [h,w,d,z]=pocket[i]
    const x=(w+extra)*Math.cos(a),side=Math.sin(a)
    const pos=at(x-.52*ease(h/4),h,z+side*(d+extra))
    pos.tint=.53+.37*Math.abs(x/3.4)+.13*side
    return pos
  }
  m.grid(20,pocket.length-1,(u,v)=>shell(u*tau,index(v,pocket)),hide,'leather')
  for(const edge of [-1,1]){
    const curve=(i,a)=>shell(-Math.PI/2+edge*a,i,.04)
    line([1,2,3,4,5,6,7,8,9].map(i=>curve(i,1.22)),.12,binding)
    for(const i of [3,4,5,6,7]){
      line([curve(i,1.46),curve(i,1.15),curve(i,.84)],.099,dark)
    }
  }
  function finger(i,t,offset=0,front=0){
    const [base,x,end,width,curl]=stalls[i]
    return at(mix(base,x,t)+offset*width,mix(-3.52,end,t)+front*.31*t*t,
      .94+.82*Math.sin(t*Math.PI*.94)-curl*t*t*t+front*width)
  }
  for(const [i,[,,,width]] of stalls.entries()){
    m.grid(10,sections.length-1,(u,v)=>{
      const [t,r]=sections[index(v,sections)]
      const a=u*tau
      const pos=finger(i,t,r*Math.cos(a),r*Math.sin(a))
      // Recess the channels between stalls and darken the heel. Light
      // worn leather comes through on the curved tops of the fingers.
      pos.tint=.48+(.4+.18*ease(t/.7))*Math.abs(Math.sin(a))-.11*ease((.5-t)*3)
      return pos
    },i===4?'#874421':'#9a5428','leather')
    const edge=i===4?1:-1
    line(sections.slice(2).map(([t,r])=>finger(i,t,edge*r*.69,r*.75)),.087*width)
    for(const t of [.77,.87]){
      line([-.64,-.32,0,.32,.64].map(s=>finger(i,t+.024*s,s,.93-.58*s*s)),.093,dark)
    }
    if(i>0&&i<4)line([finger(i-1,.898,0,.79),finger(i-1,.917,.43,.73),
      finger(i,.913,-.59,.64),finger(i,.882,0,.84)],.11,binding)
  }
  // A solid, arched web between index finger and thumb hides the grip.
  const web=(s,v,h=0)=>{
    const left=finger(3,.48+v*.466,.24,.5)
    const right=finger(4,.46+v*.5,-.27,.69)
    const arch=4*s*(1-s)
    return add(add(lerp(left,right,s),up,arch*v*.79),back,h+arch*.65)
  }
  m.grid(6,6,(s,v)=>web(s,v),hide,'leather',false)
  for(const t of [.4,.65,.95]){
    line([0,.25,.5,.75,1].map(s=>web(s,t,.08)),t>.9?.26:.17,dark)
    line([0,.25,.5,.75,1].map(s=>web(s,t,.29)),.072,braid)
  }
  for(const s of [.2,.43,.66,.86]){
    line([web(s,.64,.21),web(s+.04,.91,.38),web(s+.04,.997,.08),web(s,.95,-.23),web(s,.65,-.1)])
  }
  for(const edge of [-1,1]){
    const i=edge<0?0:4
    const welt=sections.slice(2).map(([t,r])=>finger(i,t,edge*r*.94,-r*.21))
    line(welt,.105,'#65331d')
  }
  m.ball(pt(0,-4.5,0),1.36,1.3,1.33,dark,'leather',[thumb,up,back],10)
  m.ball(at(0,-3.81,.37),2.21,.93,1.29,hide,'leather',[thumb,up,back],12)
  const strap=(x,y,z=0)=>at(x,y+.085*x*x,1.87-.145*x*x+z)
  m.grid(12,3,(u,v)=>strap(-2.12+4.24*u,-4.77+v*1.56),dark,'leather',false)
  const across=y=>[-2.1,-1.25,0,1.25,2.1].map(x=>strap(x,y))
  for(const h of [-4.74,-3.23])line(across(h),.087,binding)
  line([-1.27,-.66,0,.66,1.27].map(x=>strap(x,-3.92,-.24)),.55,navy)
  for(const x of [-.29,.3])line([strap(x+.18,-4.26,.36),strap(x-.18,-3.59,.36)],.145,bone)
  for(const s of [-1,1])for(const x of [1.45,1.82]){
    line([strap(s*(x-.1),-4.51,.04),strap(s*(x+.1),-3.39,.05)],.066,braid)
  }
}

// Local Y points from wrist toward the ball, Z out of the palm. Each
// section follows the arch of the palm, leaving room for a regulation ball.
const palmSections=[
  [-.72,.74,.69,0],[-.4,1.07,.9,0],[-.09,1.14,.94,-.04],[.24,1.18,.94,-.11],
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
// At close range average nearby normals in the heel of the hand.
function softenGrip(m,start,wrist,along){
  const v=m.vertices,cell=.35,buckets=new Map()
  const key=i=>Math.floor(v[i]/cell)*4096+Math.floor(v[i+1]/cell)*64+Math.floor(v[i+2]/cell)
  for(let i=start*stride;i<m.count*stride;i+=stride){
    const h=wrist?(v[i]-wrist.x)*along.x+(v[i+1]-wrist.y)*along.y+(v[i+2]-wrist.z)*along.z:v[i+1]
    if(h>4.65)continue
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

// Use the same continuous 108-stitch pattern as the airborne ball.
// At playing distance a single narrow join resolves the visible seam.
function heldLeather(m,ball,{cover,handDetail:threads,radius:r}){
  const [a,b,c]=cover
  const at=([x,y,z])=>add(add(add(ball,a,x*r),b,y*r),c,z*r)
  m.ball(ball,r,r,r,'#fffefa','ink',null,threads?40:16)
  const seam=[]
  for(let i=0;i<stitches.length;i+=threads?1:3){
    const [center,left,right]=stitches[i]
    const q=at(center)
    seam.push(q)
    if(threads)m.line([at(left),q,at(right)],.021*r,'#ae1d21','ink',5)
  }
  seam.push(seam[0])
  m.line(seam,threads?.011*r:.035*r,'#88252a','ink',4)
}

// Rounded knuckles and pads for close camera positions. Interpolate
// along the curved bones and taper each last ring to a rounded tip.
function fingerDetail(m,path,width,radii,hint){
  const sections=path.map(({x,y,z},j)=>[x,y,z,width*radii[j]])
  let center,axes,rad
  m.grid(18,35,(u,v)=>{
    const t=v*7
    if(u===0){
      const [a,b,c,r]=section(sections,t)
      center=pt(a,b,c)
      const from=section(sections,Math.max(0,t-.12)),to=section(sections,Math.min(7,t+.12))
      const tangent=sub(pt(...to),pt(...from))
      axes=basis(tangent,hint)
      rad=t>6?width*radii[6]*Math.sqrt(1.001-(t-6)**2):r
    }
    const q=polar(center,axes[0],axes[1],u*tau,rad,rad*.91)
    const fold=Math.min(Math.abs(t-3),Math.abs(t-5))
    q.tint=1-.095*ease((3-t)*.4)-.064*bell(2.2*fold)-.115*bell(10*fold)
    return q
  },skin,'skin')
}

// The same leather sits higher in a smaller hand. Flatten only the
// soft surface of the pads against it. A thin allowance for compression
// avoids a visible gap where the triangle mesh touches the ball.
function padContact(m,start,center,radius){
  const v=m.vertices,r=radius-.025
  for(let i=start*stride;i<m.count*stride;i+=stride){
    const x=v[i]-center.x,y=v[i+1]-center.y,z=v[i+2]-center.z
    const d2=x*x+y*y+z*z
    if(d2>=r*r||d2<1e-8)continue
    const k=r/Math.sqrt(d2)-1
    v[i]+=x*k;v[i+1]+=y*k;v[i+2]+=z*k
  }
}

export function throwingHand(m,p){
  const {ball,wrist,t=-.12}=p
  const r=p.radius??1.45
  const along=unit(sub(ball,wrist))
  const grip=p.knuckleball||p.cutter
  const [palm,thumb]=basis(along,p.throwPalm??pt(0,0,1))
  const at=frame(wrist,thumb,along,palm)
  const unload=ease((t+.014)/.058)
  const time=p.armTime??t
  const relax=p.motion?ease((t-.075)/.34):.67*ease((time-.041)/.144)+.33*ease((time-.175)/.24)
  const reset=ease((t-.99)/.39)
  const open=unload*(1-.83*relax)*(1-reset)
  if(grip)return pitchGrip(m,p,at,thumb,along,open,ease(t/.041)*(1-reset))
  // In the stock grip the thumb abducts before the ball exits. Keep
  // the two pressure fingers against the leather until separation,
  // then extend them on the back of the ball before the palm relaxes.
  // The pressure release follows the ball clock and the final curl
  // follows the arm clock, which lags on slower pitches.
  const clear=(1-reset)*ease(t/.031)
  const spread=ease((t+.018)/.021)*(1-ease((t-.003)/.032))
  const peel=ease((t+.001)/.011)*(1-ease((time-.008)/.017))
  // After the pads clear, flex the distal joints first. The middle
  // finger trails the index slightly as pressure comes off the seam.
  const curl=ease((time-.008)/.014)
  const pressure=ease((t+.38)/.03)*(1-ease((t-.012)/.02))
  // The ball occupies more of the palm on a smaller rig. Cup the palm
  // and move the thumb farther out to clear that same ball diameter.
  const extra=Math.max(0,r-1.45)
  const angle=(.5+.38*extra)*spread,ct=Math.cos(angle),st=Math.sin(angle)
  const detail=p.handDetail,start=m.count
  m.grid(detail?44:20,(palmSections.length-1)*(detail?5:1),(u,v)=>{
    const [h,width,depth,z]=detail?section(palmSections,v*(palmSections.length-1)):palmSections[index(v,palmSections)]
    const x=Math.cos(tau*u)*width,side=Math.sin(tau*u)
    const tendon=.037*Math.cos(7*x)*ease(h/2)*ease(-side)
    const arch=(.064+1.6*extra)*pressure*ease((h-2.24)/.96)
    const q=at(x,h,z*(1-.92*clear)+depth*side+tendon-arch)
    q.tint=1+.86*tendon-.075*bell((h-.12)*3)
    if(detail&&side>0){
      const web=bell(8*(x-.63+.18*h))*ease(3-h)
      const crease=bell(10*(h-2.74-.16*x+.1*x*x))+bell(12*(h-2.06-.27*x))
      q.tint-=side*(.12*web+.105*crease+.08*bell(18*(h-.13)))
    }
    return q
  },skin,'skin')
  m.ball(at(.72,1.58,-.34+.52*clear),.85,1.34,.71,skin,'skin',[thumb,along,palm],detail?28:10)
  for(const [i,knuckles] of digits.entries()){
    const path=knuckles.map(([x,y,z],j)=>{
      const reach=j/6
      const s=[1.17,.36,-.52,-1.27,1.05][i]
      const end=[6.95,7.26,6.91,6.1,4.3][i]
      const out=s+reach*(i===4?1.07:s*.39)*(.51+.49*open)
      const straight=mix(knuckles[0][1],end,reach)
      const up=straight-reach*reach*(1-open)*(i===4?.28:1.32)
      const across=i===4?.15+.94*reach:reach*reach*(1-open)*1.69
      const size=(r/1.45-1)*ease((y-2.6)/1.38)
      const a=mix(x*(1+size),out,clear),h=mix(y+(y-4.5)*size,up,clear)
      const d=mix(z*(1+size),across,clear)
      if(i===4&&spread){
        // Pivot the whole thumb around its base instead of drawing
        // the tip on a straight chord through the departing ball.
        const [x0,y0]=knuckles[0]
        return at(x0+ct*(a-x0)+st*(h-y0),y0+ct*(h-y0)-st*(a-x0),d)
      }
      if(i===2&&spread)return at(a-.25*spread*ease(j/3),h,d)
      if(i<2&&(pressure||peel)){
        const arch=(i===1?.14:.05)*pressure*ease(j/2)*(1-ease((j-2)/2))
        const pad=h-(.1+.19*(r-1.45))*pressure*ease((j-3)/2)
        const flex=(i?1.26:1.52)*curl
        const depth=-1.85-.05*reach+flex*reach**2
        const height=straight-(.42*flex)*reach**3
        return at(a,mix(pad,height,peel),mix(d-arch,depth,peel*ease(j/2)))
      }
      return at(a,h,d)
    })
    path.push(lerp(path[5],path[6],1.35))
    const size=i===4?.5:i===3?.34:.406
    const radii=extension[i===4?0:1],hint=i===4?along:thumb
    if(detail){
      fingerDetail(m,path,size,radii,hint)
      continue
    }
    const axis=path.map((v,j)=>basis(sub(path[Math.min(7,j+1)],path[Math.max(0,j-1)]),hint))
    m.grid(10,7,(u,v)=>{
      const j=Math.round(v*7),[x,y]=axis[j]
      const rad=size*radii[j]
      const point=polar(path[j],x,y,u*tau,rad,rad*.91)
      point.tint=(j===3||j===5?.9:1)-.1*ease((3-j)*.4)
      return point
    },skin,'skin')
  }
  const contact=p.holdingBall?(p.heldCenter??ball):p.departing
  if(contact)padContact(m,start,contact,r)
  if(detail)softenGrip(m,start,wrist,along)
  if(!p.holdingBall)return
  if(p.cover)return heldLeather(m,contact,p)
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
  pitchingGlove(m,p)
  throwingHand(m,p)
}
