import { pt, add, lerp } from './mesh.js'

const tau = Math.PI*2
const {sin,cos,sqrt,abs,exp} = Math
const navy = '#132e5b'
const rubber = '#091021'
const hair = '#322322'
const skin = '#b76e49'
const peak=(x,w)=>exp(-((x/w)**2))

// The frame follows the ear line, so the bill and chin track a dropping
// pitch together. The lower neck stays anchored to the jersey's collar.
export function sculptHead(m,p){
  const {head,neck}=p.world
  const x=cos(p.look),z=sin(p.look),c=cos(p.tilt),s=sin(p.tilt)
  const side=pt(z,0,-x),down=pt(-x*s,c,-z*s),front=pt(x*c,s,z*c)
  const axes=[side,down,front]
  const at=(r,y,f)=>pt(head.x+r*z+x*(f*c-y*s),head.y+y*c+f*s,head.z-r*x+z*(f*c-y*s))

  // Widen the neck as it enters the shoulders. The two muscle ridges
  // start behind the ears and run diagonally toward the clavicles.
  const nape=at(0,.35,-.55)
  const neckSections=[
    [add(neck,pt(0,2.5,0)),2.9],
    [add(neck,pt(0,.9,0)),2.75],
    [neck,2.53],
    [lerp(neck,nape,.14),2.36],
    [lerp(neck,nape,.35),2.27],
    [lerp(neck,nape,.6),2.28],
    [lerp(neck,nape,.82),2.47],
    [nape,2.57]
  ]
  m.grid(32,neckSections.length-1,(u,v)=>{
    const a=u*tau
    const [center,girth]=neckSections[Math.round(v*(neckSections.length-1))]
    const f=cos(a)
    const tendon=peak(f-.7+1.21*v,.25)
    const trap=peak(f+.76,.25)
    const radius=girth+.21*tendon+.26*trap*(1-v)
    const q=add(add(center,side,radius*sin(a)),pt(x,0,z),radius*f-.20)
    q.tint=.84-.33*v+.12*tendon+.1*trap-.23*Math.max(0,f)
    return q
  },skin,'skin')

  // Cheekbone, brow, lips, jaw angle and chin. Each horizontal section
  // has a separate depth towards the face and the back of the skull.
  const rings=[
    // down, width, front, back, nose, shade
    [-3.7,1.75,2.12,-2.3,0,.53],[-1.55,2.93,3.46,-4,0,.63],
    [-.66,2.98,3.66,-4,.05,.67],[-.29,3,3.49,-3.85,.25,.55],
    [.14,2.97,3.4,-3.61,.43,.72],[.59,2.93,3.55,-3.15,.57,.94],
    [.96,2.87,3.55,-2.86,.86,1],[1.27,2.73,3.5,-2.55,.64,.9],
    [1.41,2.71,3.47,-2.31,.13,.77],[1.85,2.57,3.68,-1.84,0,.85],
    [2,2.55,3.59,-1.46,0,.69],[2.18,2.53,3.68,-1.14,0,.83],
    [2.43,2.46,3.44,-.79,0,.75],[2.85,2.26,3.55,.22,0,.61],
    [3.32,1.77,3.46,1.13,0,.52],[3.64,.94,3.08,1.98,0,.43],
    [3.7,.05,2.62,2.54,0,.42]
  ]
  m.grid(32,rings.length-1,(u,v)=>{
    const [y,w,f,b,nose,light]=rings[Math.round(v*(rings.length-1))]
    const a=u*tau, depth=cos(a)
    const stubble=Math.max(0,Math.min(1,2.5*(y-1.03-1.32*depth*depth)))
    const cheek=peak(y-.91,.66)*peak(depth-.56,.39)
    const q=at((w+.13*cheek+.12*stubble)*sin(a),y,(f+b)*.5+(f-b)*.5*depth+nose*Math.max(0,depth)**26)
    q.tint=(light+.15*cheek)*(1-stubble*.53)
    return q
  },skin,'skin')

  // Only the near-side features can be seen from behind the plate.
  const mark=(path,r,color)=>m.line(path.map(v=>at(...v)),r,color,'skin',6)
  mark([[.42,-.5,3.54],[1.02,-.62,3.46],[1.66,-.58,3.06],[2.14,-.33,2.58]],.135,hair)
  m.ball(at(1.17,-.01,3.09),.47,.115,.14,'#c0a88e','skin',axes,8)
  m.ball(at(1.11,-.01,3.21),.14,.132,.10,'#251819','skin',axes,7)
  mark([[.81,-.04,3.27],[1.32,-.13,3.07],[1.79,-.01,2.74]],.085,'#311c19')
  mark([[.96,.59,3.32],[1.5,.64,3.03],[2,.66,2.56]],.14,'#271c1e')
  mark([[.02,2,3.62],[.48,2,3.54],[.93,2.02,3.41]],.061,'#4b2920')
  m.ball(at(.34,1.31,3.91),.16,.066,.15,'#341e19','skin',axes,7)

  // The hair follows the occiput into the nape. Break up the outline
  // with short curls tied to the skull instead of screen-space noise.
  m.grid(64,7,(u,v)=>{
    const angle=1.00+u*(tau-2.00)
    const temple=peak(cos(angle)-.1,.32)
    const rear=Math.max(0,-cos(angle))
    const wave=sin(44*u+3*v)+.59*cos(67*u-3*v)+.36*sin(29*u+v)
    const curl=sin(113*u+v*3)+.67*sin(87*u-v*5)+.4*cos(169*u+v*3)
    const a=angle+.017*wave*v
    const r=1-.132*v*v-.116*v**9+(.012*wave+.004*curl)*v
    const y=-1.52+v*(3.06+.73*rear-1.94*temple+.076*wave+.027*curl)-.24*v**9
    const q=at(3.32*r*sin(a),y,3.66*r*cos(a)-.29)
    q.tint=.53+.17*curl+.35*v+.11*wave
    return q
  },hair,'cloth',false)

  ear(m,at,axes)
  helmet(m,at,axes,p.mirror)
}

// A single ear guard protects the side facing the mound. Model the
// uncovered ear from its helix inward to the recessed central bowl.
function ear(m,at,axes){
  const rings=[
    [2.61,.83,1.22,.70],[3.14,.84,1.24,.88],[3.44,.75,1.13,1.17],
    [3.48,.62,.96,1.15],[3.28,.56,.86,.61],[3.21,.47,.73,.66],
    [3.32,.39,.63,.98],[3.16,.25,.4,.47],[3.09,.016,.024,.32]
  ]
  m.grid(16,rings.length-1,(u,v)=>{
    const [out,w,h,tone]=rings[Math.round(v*(rings.length-1))]
    const a=u*tau,sy=sin(a)
    const q=at(out-.16*sy-.11*sy*sy,.67+sy*h,.02+cos(a)*w*(1-.31*sy)+.26*sy)
    q.tint=tone*(.85+.21*Math.max(0,sy))
    return q
  },'#bc6943','skin')
  m.ball(at(3.26,.78,.42),.16,.25,.16,skin,'skin',axes,7)
}

// Crown with a rolled lower edge, raised channels and recessed vents.
function helmet(m,at,axes,mirror){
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
  edge('gloss','#3b5f99',-.041,.002,.01,.066)
  edge('gloss','#102347',.002,.026,.066,-.025)
  edge('rubber',rubber,.026,.054,-.025,-.45)
  edge('rubber','#0d1829',.054,-.16,-.45,-.46)

  for(const side of [-1,1]){
    for(const [offset,t] of [[1.2,.99],[1.54,.923],[1.91,.935],[2.3,1.01]]){
      const vent=(u,w,d)=>shell(side*(offset+.083*w*cos(tau*u)+.113*w*sin(tau*u)),
        t+.185*w*sin(tau*u),d)
      // A ring drawn back into the shell forms a narrow bevel.
      m.grid(12,2,(u,v)=>vent(u,[1,.84,.69][v*2],v===.5?.113:.042),'#31527e','gloss')
      m.grid(12,1,(u,v)=>vent(u,v?.72:.01,.063),'#020611','rubber')
    }
    // Two molded channels wrap above the soft liner and the rear number.
    const duct=(u,v,d=0)=>shell(side*(1.16+1.55*u),1.46+.098*cos(u*4.85)+v,d)
    m.grid(22,3,(u,v)=>duct(u,(v-.5)*.126,.013+.123*sin(Math.PI*v)*sin(Math.PI*u)),
      '#1b3a70','gloss',false)
    m.grid(22,1,(u,v)=>duct(u,.026+.024*v,.009+.103*sin(Math.PI*u)),'#0b1a35','rubber',false)
  }
  flap(m,at,axes,-1)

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
  patch(-1.02,-.14,-1.10,-.84)
  patch(-1.02,-.76,-.84,-.64)
  patch(-.42,-.14,-.84,-.4)
  patch(-.42,-.14,-.56,-.01,white,-.6)
  patch(-1.02,-.74,-.06,.28)
  patch(-1.02,-.14,.10,.37)
  patch(.59,.86,-1.10,.37)
  patch(.48,.76,-1.10,-.35,white,-.41)
  patch(.07,1.03,-.35,-.09)
  patch(-.62,.62,.49,.79,white)
  patch(-.56,-.11,.54,.75,'#4161a2')
  patch(.11,.56,.54,.75,'#cd4438')
}

// Recessed ear protection flares at the temple and wraps back under
// the jaw. The outer moulding, vent wall and liner have separate finishes.
function flap(m,at,axes,side){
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
