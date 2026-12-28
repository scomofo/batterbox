import { sculptHair } from './playerHair.js'
import { pt,bindPart,placePart } from './mesh.js'
import { playerStyle } from './playerStyle.js'
import { placeEyes, skinHead } from './headRig.js'

const equipment=[]
const tau = Math.PI*2
const {sin,cos,sqrt,abs,exp} = Math
const rubber = '#091021'
const hair = '#322322'
const peak=(x,w)=>exp(-((x/w)**2))

// The frame follows the ear line, so the bill and chin track a dropping
// pitch together. The lower neck stays anchored to the jersey's collar.
export function sculptHead(m,p){
  // Portrait views may supply only the face rig.
  if(!p.style)p={...p,style:playerStyle()}
  const {head}=p.world
  const x=cos(p.look),z=sin(p.look),c=cos(p.tilt),s=sin(p.tilt)
  const side=pt(z,0,-x),down=pt(-x*s,c,-z*s),front=pt(x*c,s,z*c)
  const axes=[side,down,front]
  const at=(r,y,f)=>pt(head.x+r*z+x*(f*c-y*s),head.y+y*c+f*s,head.z-r*x+z*(f*c-y*s))

  skinHead(m,p,axes)
  placeEyes(m,head,side,down,front,p)
  for(const dir of [-1,1]){
    // Thin eye black laid along the cheekbone, tapering at both ends.
    const stripe=[[.82,.36,3.48],[1.2,.433,3.408],[1.65,.46,3.267],[1.93,.397,3.1]]
    m.grid(3,2,(u,v)=>{
      const [x,y,z]=stripe[Math.round(3*u)]
      return at(x*dir,y+(v-.5)*(.18-.07*(2*u-1)**2),z+.016-.06*(v-.5))
    },'#292025','rubber',false)
  }

  // The helmet decal needs a separate mirrored template so its number
  // stays legible from either box.
  // Keep only one kit per side when a player browses all 100 numbers.
  const key=p.style.gear+p.style.jerseyNumber
  if(equipment[+p.mirror]?.key!==key){
    const mesh=bindPart(part=>buildKit(part,p.mirror,p.style))
    equipment[+p.mirror]={key,mesh}
  }
  placePart(m,equipment[+p.mirror].mesh,head,side,down,front)
}

function buildKit(m,mirror,style){
  const at=pt,axes=[pt(1,0,0),pt(0,1,0),pt(0,0,1)]
  // The hair follows the occiput into the nape. Break up the outline
  // with short curls tied to the skull instead of screen-space noise.
  m.grid(96,9,(u,v)=>{
    const angle=1.00+u*(tau-2.00)
    const temple=peak(cos(angle)-.1,.32)
    const rear=Math.max(0,-cos(angle))
    const wave=sin(44*u+3*v)+.59*cos(67*u-3*v)+.36*sin(29*u+v)
    const curl=sin(113*u+v*3)+.67*sin(87*u-v*5)+.4*cos(169*u+v*3)
    const edge=Math.max(0,1-9*Math.min(u,1-u))
    const a=angle+.017*wave*v+.122*edge*v*v*Math.sign(.5-u)
    const r=1-.104*v*v-.139*v**9+(.015*wave+.019*curl)*v
    const y=-1.52+v*(2.78+.83*rear-1.56*temple+.139*wave+.103*curl)-.18*v**9-.43*edge*edge*v
    const q=at(3.32*r*sin(a),y,3.66*r*cos(a)-.29)
    q.tint=.61+.18*curl+.52*v+.12*wave
    q.uv=[-24+3.65*u+.024*wave,2*v]
    return q
  },hair,'cloth',false)

  sculptHair(m)
  helmet(m,at,axes,mirror,style)
}

// Crown with a rolled lower edge, raised channels and recessed vents.
function helmet(m,at,axes,mirror,style){
  const {helmet:navy,accent,strap}=style.kit
  const cols=48
  function shell(a,t,d=0){
    const r=sin(t), f=cos(a), side=sin(a)*r
    const groove=.096*peak(abs(side)-.52,.095)*peak(t-.77,.8)
    const ridge=.061*cos(6*a)*r*r*r-groove
    const width=3.67+d+ridge,depth=4.64+d+ridge
    const q=at(width*side*(1+.025*f),-1.32-(4.18+d-groove)*cos(t),
      depth*r*f-.21)
    q.tint=1-2.5*groove
    return q
  }
  const rim=a=>1.83-.28*cos(a)-.139*peak(cos(a)-.03,.45)
  m.grid(cols,15,(u,v)=>shell(u*tau,.008+(rim(u*tau)-.008)*v),navy,'gloss')
  const edge=(material,color,t0,t1,d0,d1)=>m.grid(cols,1,(u,v)=>{
    const a=u*tau
    return shell(a,rim(a)+(v?t1:t0),v?d1:d0)
  },color,material)
  edge('gloss',style.gear==='Royal'?'#3b5f99':accent,-.041,.002,.01,.066)
  edge('gloss',style.gear==='Royal'?'#102347':strap,.002,.026,.066,-.025)
  edge('rubber',rubber,.026,.054,-.025,-.45)
  edge('rubber','#0d1829',.054,-.16,-.45,-.46)

  for(const side of [-1,1]){
    for(const [offset,t] of [[1.2,.99],[1.54,.923],[1.91,.935],[2.3,1.01]]){
      const vent=(u,w,d)=>shell(side*(offset+.083*w*cos(tau*u)+.113*w*sin(tau*u)),
        t+.185*w*sin(tau*u),d)
      // A ring drawn back into the shell forms a narrow bevel.
      m.grid(12,2,(u,v)=>vent(u,[1,.84,.69][v*2],v===.5?.113:.042),style.gear==='Royal'?'#31527e':accent,'gloss')
      m.grid(12,1,(u,v)=>vent(u,v?.72:.01,.063),'#020611','rubber')
    }
    // Two molded channels wrap above the soft liner and the rear number.
    const duct=(u,v,d=0)=>shell(side*(1.16+1.55*u),1.46+.098*cos(u*4.85)+v,d)
    m.grid(22,3,(u,v)=>duct(u,(v-.5)*.126,.013+.123*sin(Math.PI*v)*sin(Math.PI*u)),
      style.gear==='Royal'?'#1b3a70':accent,'gloss',false)
    m.grid(22,1,(u,v)=>duct(u,.026+.024*v,.009+.103*sin(Math.PI*u)),'#0b1a35','rubber',false)
  }
  flap(m,at,axes,-1,navy)

  // Cambered visor with a dark underside and a narrow contrasting lip.
  function bill(u,v,h){
    const x=2*u-1
    const toe=sqrt(1-.96*x*x)
    return at(x*(3.35+v*.13),-1.75+.81*x*x+.51*v*v+.16*v+h,
      1.28+1.96*toe+v*(1.03+3.01*toe))
  }
  m.grid(20,4,(u,v)=>bill(u,v,0),navy,'gloss',false)
  m.grid(20,2,(u,v)=>bill(u,v,.18),rubber,'rubber',false)
  m.grid(20,1,(u,v)=>bill(u,1,.18*v),'#b43935','gloss',false)
  for(const side of [0,1])m.grid(4,1,(u,v)=>bill(side,u,.18*v),navy,'gloss',false)

  // The helmet number and equipment decal follow the curved rear shell.
  const decal=(x,y,d)=>shell(Math.PI+(mirror?1:-1)*x/3.64,Math.PI/2+(y+1.19)/4.18,d)
  const white='#eef3fa'
  // Flat vinyl letters sit against the curvature of the crown.
  const patch=(left,right,top,bottom,color=white,slant=0)=>m.grid(4,2,(u,v)=>
    decal(left+u*(right-left)+slant*v,top+v*(bottom-top),color===white?.032:.052),color,'ink',false)
  // Each stripe follows the curvature of the back of the helmet.
  for(const [i,digit] of [...style.jerseyNumber].entries()){
    const left=style.jerseyNumber.length===1?-.45:i*1.09-1.02
    const strokes=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'][digit]
    if(strokes.includes('a'))patch(left,left+.9,-1.10,-.86)
    if(strokes.includes('b'))patch(left+.64,left+.9,-1.10,-.36)
    if(strokes.includes('c'))patch(left+.64,left+.9,-.36,.37)
    if(strokes.includes('d'))patch(left,left+.9,.13,.37)
    if(strokes.includes('e'))patch(left,left+.26,-.36,.37)
    if(strokes.includes('f'))patch(left,left+.26,-1.10,-.36)
    if(strokes.includes('g'))patch(left,left+.9,-.48,-.24)
  }
  patch(-.62,.62,.49,.79,white)
  patch(-.56,-.11,.54,.75,'#4161a2')
  patch(.11,.56,.54,.75,'#cd4438')
}

// Recessed ear protection flares at the temple and wraps back under
// the jaw. The outer moulding, vent wall and liner have separate finishes.
function flap(m,at,axes,side,navy){
  function guard(a,v){
    const [out,r,h]=[[3.59,.54,.67],[3.91,.58,.71],[4,.71,.86],[3.92,1.38,1.92],[3.78,1.61,2.21],[3.19,1.59,2.19]][v]
    const dy=sin(a)*h
    return at(side*(out-.075*dy-.076*dy*dy),.34+dy,.21+r*cos(a)+.15*dy)
  }
  m.grid(14,1,(u,v)=>guard(tau*u,v),'#090e1d','rubber')
  m.grid(14,3,(u,v)=>guard(tau*u,1+Math.round(v*3)),navy,'gloss')
  m.grid(14,1,(u,v)=>guard(tau*u,4+v),'#0c1b36','rubber')
  m.ball(at(3.44*side,.34,.21),.28,.9,.77,'#080d18','rubber',axes,10)
  m.ball(at(3.66*side,1.49,.97),.14,.16,.16,'#8b98a8','metal',axes,7)
}
