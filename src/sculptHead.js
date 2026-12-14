import { pt, add, lerp } from './mesh.js'

const tau = Math.PI*2
const {sin,cos,sqrt} = Math
const navy = '#132e5b'
const rubber = '#091021'
const hair = '#221b1b'

// The frame follows the ear line, so the bill and chin track a dropping
// pitch together. The lower neck stays anchored to the jersey's collar.
export function sculptHead(m,p){
  const {head,neck}=p.world
  const x=cos(p.look),z=sin(p.look),c=cos(p.tilt),s=sin(p.tilt)
  const side=pt(z,0,-x),down=pt(-x*s,c,-z*s),front=pt(x*c,s,z*c)
  const axes=[side,down,front]
  const at=(r,y,f)=>pt(head.x+r*z+x*(f*c-y*s),head.y+y*c+f*s,head.z-r*x+z*(f*c-y*s))

  const nape=at(0,.42,-.64)
  const neckSections=[
    [add(neck,pt(0,2.5,0)),2.84],
    [add(neck,pt(0,.9,0)),2.65],
    [neck,2.39],
    [lerp(neck,nape,.09),2.32],
    [lerp(neck,nape,.42),2.26],
    [lerp(neck,nape,.78),2.38],
    [nape,2.49]
  ]
  m.grid(16,neckSections.length-1,(u,v)=>{
    const a=u*tau
    const [center,girth]=neckSections[Math.round(v*(neckSections.length-1))]
    const q=add(add(center,side,girth*sin(a)),pt(x,0,z),girth*cos(a))
    q.tint=.83-.43*v
    return q
  },'#9d5c40','skin')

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
  m.grid(24,rings.length-1,(u,v)=>{
    const [y,w,f,b,nose,light]=rings[Math.round(v*(rings.length-1))]
    const a=u*tau, depth=cos(a)
    const q=at(w*sin(a),y,(f+b)*.5+(f-b)*.5*depth+nose*Math.max(0,depth)**39)
    const stubble=Math.min(1,Math.max(0,1.5*(y-1.45-depth*depth)))
    q.tint=light*(1-stubble*.54)
    return q
  },'#ae6947','skin')

  // Only the near-side features can be seen from behind the plate.
  const mark=(path,r,color)=>m.line(path.map(v=>at(...v)),r,color,'skin',6)
  mark([[.42,-.5,3.54],[1.02,-.62,3.46],[1.66,-.58,3.06],[2.14,-.33,2.58]],.135,hair)
  mark([[.81,.04,3.33],[1.32,-.04,3.09],[1.79,.06,2.79]],.085,'#311c19')
  mark([[.96,.52,3.43],[1.5,.58,3.11],[2,.66,2.61]],.145,'#271c1e')
  mark([[.02,2,3.62],[.48,2,3.54],[.93,2.02,3.41]],.061,'#4b2920')
  m.ball(at(.34,1.31,3.91),.16,.066,.15,'#341e19','skin',axes,7)

  // Taper the hairline towards the sideburns. The small variation is
  // locked to the skull, avoiding any shimmer when he turns his head.
  m.grid(38,6,(u,v)=>{
    const a=1.03+u*(tau-2.06)
    const r=1-.15*v*v-.13*v**12+.012*sin(87*u)*v
    const y=-1.36+v*(3.68+.13*sin(41*u)+.055*cos(89*u))-.48*v**8
    const q=at(3.26*r*sin(a),y,3.49*r*cos(a)-.32)
    q.tint=.68+.19*cos(112*u)+.25*v
    return q
  },hair,'cloth',false)

  helmet(m,at,axes,p.mirror)
}

// Crown with a rolled lower edge, raised channels and recessed vents.
function helmet(m,at,axes,mirror){
  function shell(a,t,d=0){
    const ridge=.048*cos(6*a)*sin(t)**3
    const width=3.68+d+ridge,depth=4.52+d+ridge
    return at(width*sin(t)*sin(a),-1.32-(4.12+d)*cos(t),depth*sin(t)*cos(a)-.13)
  }
  const rim=a=>1.81-.275*cos(a)
  m.grid(28,12,(u,v)=>shell(u*tau,.008+(rim(u*tau)-.008)*v),navy,'gloss')
  const edge=(material,color,t0,t1,d0,d1)=>m.grid(28,1,(u,v)=>{
    const a=u*tau
    return shell(a,rim(a)+(v?t1:t0),v?d1:d0)
  },color,material)
  edge('gloss','#264570',-.034,.002,.01,.056)
  edge('gloss','#102347',.002,.022,.056,-.025)
  edge('rubber',rubber,.022,.046,-.025,-.45)
  edge('rubber','#0d1829',.046,-.16,-.45,-.46)

  for(const side of [-1,1]){
    for(const offset of [1.26,1.58,1.91,2.51]){
      const t=offset>2.4?1.02:.93
      // A ring drawn back into the shell forms a narrow bevel.
      m.grid(8,2,(u,v)=>{
        const w=[1,.92,.81][v*2]
        return shell(side*(offset+.057*w*cos(tau*u)+.035*w*sin(tau*u)),
          t+.157*w*sin(tau*u),v===.5?.091:.044)
      },'#213b5d','gloss')
      m.grid(8,1,(u,v)=>{
        const w=v?.83:.01
        return shell(side*(offset+.057*w*cos(tau*u)+.035*w*sin(tau*u)),
          t+.157*w*sin(tau*u),.067)
      },'#040915','rubber')
    }
    flap(m,at,axes,side)
  }

  // Cambered visor with a dark underside and a narrow contrasting lip.
  function bill(u,v,h){
    const x=2*u-1
    const toe=sqrt(1-.96*x*x)
    return at(x*(3.35+v*.13),-1.75+.81*x*x+.51*v*v+.16*v+h,
      1.28+1.96*toe+v*(1.03+3.01*toe))
  }
  m.grid(20,4,(u,v)=>bill(u,v,0),navy,'gloss',false)
  m.grid(20,2,(u,v)=>bill(u,v,.18),rubber,'rubber',false)
  m.grid(20,1,(u,v)=>bill(u,1,.18*v),'#243e69','gloss',false)
  for(const side of [0,1])m.grid(4,1,(u,v)=>bill(side,u,.18*v),navy,'gloss',false)

  // The helmet number and equipment decal follow the curved rear shell.
  const decal=(x,y)=>shell(Math.PI+(mirror?1:-1)*x/3.64,Math.PI/2+(y+1.32)/4.1,.026)
  const white='#eef3fa'
  const stroke=points=>m.line(points.map(q=>decal(...q)),.088,white,'ink',5)
  stroke([[-.84,-.69],[-.84,-.9],[-.23,-.9],[-.23,-.42],[-.83,.02],[-.83,.18],[-.13,.18]])
  stroke([[.67,.24],[.67,-.93],[.5,-.93],[.11,-.24],[.11,-.12],[.88,-.12]])
  const label=(a,b,color)=>m.grid(4,1,(u,v)=>decal(a+(b-a)*u,.32+.27*v),color,'ink',false)
  label(-.58,-.1,'#4161a2')
  label(-.1,.18,white)
  label(.18,.58,'#c63d34')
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
