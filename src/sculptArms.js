import { cuffWave } from './playerDynamics.js'
import {armRelief,tintArm} from './sculptMuscle.js'
import {pt,add,sub,mul,unit,cross,lerp,dot} from './mesh.js'

const tau=Math.PI*2
const royal='#20488e', midnight='#11254c', navy='#14274a'
const white='#f0eee7', piping='#e4ebf3', trim='#8997ab'
const ease=x=>{ const t=Math.max(0,Math.min(x,1)); return t*t*(3-2*t) }

function polar(center,x,y,angle,rx,ry=rx){
  return add(add(center,x,rx*Math.cos(angle)),y,ry*Math.sin(angle))
}

function restGrid(cols,rows,fn,wrap=true){
  const width=cols+Number(!wrap)
  const points=Array.from({length:width*(rows+1)},(_,i)=>fn((i%width)/cols,Math.floor(i/width)/rows))
  return (u,v)=>points[Math.round(v*rows)*width+Math.round(u*cols)]
}

// Distances are measured down the humerus. The loose jersey falls over the
// tighter compression knit; the edge turns back into the inside of the sleeve.
const jerseyRings=[
  [-2.78,.12],[-2.6,1.24],[-2.1,2.14],[-1.56,2.96],[-1.05,3.19],
  [-.77,3.29],[-.67,3.27],[-.5,3.35],[.2,3.44],[1.56,3.43],
  [2.5,3.13],[3.12,3.1],[3.5,3.2],[4,3.15],[4.9,3.02],[5.18,3.1],
  [5.5,3.1],[6.17,3.01],[6.5,3.06],[6.8,3.05],[6.9,2.96],[6.88,2.24]
]

// Cut both sleeves once in shoulder space, including their trim and patch.
// Cloth, piping and patch share a bend from the yoke to the cuff.
function sleevePattern(lead){
  const shift=lead?1.7:0
  function point(a,t,r){
    const free=ease((t+1)/3)
    const bias=(.18*Math.sin(a*3+shift)+.09*Math.cos(a*5+t*.7))*free
    const wrinkle=.144*Math.sin(.45*t+5*a+shift)+.073*Math.cos(a*9-t*.8)
    const lip=.25*Math.cos(a+shift)+.15*Math.cos(2*a+t)
    const crease=t-2.8-.76*Math.sin(a*2)-.5*Math.cos(a)
    const pinch=.57*crease/(1+crease*crease)**2-.215/(1+1.8*(crease-1.33)**2)**2
    const radial=r+free*(wrinkle+.075*Math.sin(8*a+t*.33)+pinch)
    const p=pt(t+bias+lip*free,Math.cos(a)*radial*.99,Math.sin(a)*radial)
    // The top panel lies over the sloping shoulder, flattening into the yoke.
    const cap=ease((4.2-t)/4.9)
    p.flatten=cap*.19
    p.loose=ease((t-.25)/6.2)
    p.tint=1+.62*free*(wrinkle+pinch)
    // Let the top of the sleeve continue across the deltoid onto the
    // yoke. A rounded cap alone forms a visible ball at the shoulder.
    const seam=ease((1.18-t)/3.86)
    p.blend=.053*cap+.51*seam
    return p
  }
  const panels=[]
  function panel(cols,rows,fn,color,wrap=true){
    panels.push({cols,rows,at:restGrid(cols,rows,fn,wrap),color,wrap})
  }
  panel(22,jerseyRings.length-1,(u,v)=>{
    const i=Math.round(v*(jerseyRings.length-1))
    const [s,r]=jerseyRings[i]
    const p=point(tau*u,s,r)
    p.tint=i===6?.94:i>19?.48:p.tint
    return p
  },royal)
  function band(x,y,r1,r2,color){
    panel(22,1,(u,v)=>point(tau*u,v?y:x,v?r2:r1),color)
  }
  band(5.41,6.61,3.13,3.16,midnight)
  band(5.55,5.81,3.18,3.17,'#e54239')
  band(5.93,6.38,3.19,3.2,piping)
  // Embroidered patch on the outside of the throwing-side sleeve.
  // Sample the same sleeve surface so the patch flexes with each fold.
  if(!lead){
    const rows=jerseyRings.slice(8,16)
    panel(12,rows.length-1,(u,v)=>{
      const [t,r]=rows[Math.round(v*(rows.length-1))]
      const q=point(2.21+(.5-u)*1.41,t,r+.12)
      q.uv=[u,1+(t-.2)/4.98]
      return q
    },royal,false)
  }
  return panels
}
const sleeves=[sleevePattern(false),sleevePattern(true)]
function jerseySleeve(m,shoulder,upper,inside,side,lead,pose){
  // The lead elbow clears first. The cuff trails the hands around the
  // body, swings past the arm as it brakes, then hangs under gravity.
  const time=pose.tau+(lead?.018:0)
  const lag=ease((time+.1)/.109)-1.44*ease((time-.009)/.107)+.44*ease((time-.116)/.163)
  const drift=add(pt(.33*lag*Math.sin(pose.turn),.18,-.33*lag*Math.cos(pose.turn)),upper,-.27*lag)
  const girth=1+pose.style.mass,flutter=.036*cuffWave(time)
  for(const {cols,rows,at,color,wrap} of sleeves[+lead]){
    const dye=color===royal?pose.style.kit.accent:color===midnight?pose.style.kit.strap:color
    m.grid(cols,rows,(u,v)=>{
      const rest=at(u,v)
      // The free cuff relaxes through an ellipse without changing
      // the trim length appreciably. The sleeve cap stays sewn down.
      const oval=flutter*rest.loose
      const p=add(add(add(shoulder,upper,rest.x),inside,rest.y*(girth+oval)),side,rest.z*(girth-oval))
      p.y+=rest.flatten*Math.max(0,shoulder.y-p.y)
      const q=lerp(p,pose.world.chest,rest.blend)
      q.x+=rest.loose*drift.x
      q.y+=rest.loose*drift.y
      q.z+=rest.loose*drift.z
      q.tint=rest.tint
      q.uv=rest.uv
      return q
    },dye,'cloth',wrap)
  }
}

// Longitudinal sections from the deltoid to the wrist in inches, relative
// to the elbow. The radii describe the flexion plane and the lateral plane.
const sections=[
  [-8.5,2.47,2.24],[-7.1,2.54,2.31],[-6,2.57,2.28],[-5.1,2.52,2.23],
  [-4.4,2.42,2.12],[-3.6,2.31,2.05],[-2.7,2.1,1.94],[-1.94,1.92,1.85],
  [-1.22,1.78,1.8],[-.52,1.74,1.8],
  [0,1.72,1.81],[0,1.72,1.81],[0,1.72,1.81],[0,1.72,1.81],
  [0,1.72,1.81],[0,1.72,1.81],[0,1.72,1.81],[0,1.72,1.81],
  [.55,1.76,1.85],[1.18,1.82,1.92],[1.9,1.95,2.04],[2.6,2.05,2.07],
  [3.25,2.08,2.01],[4.1,2.00,1.92],[5.2,1.84,1.77],[6.2,1.68,1.63],
  [7.2,1.49,1.52],[8.3,1.32,1.41],[9.25,1.23,1.33],[10.5,1.12,1.28],[11.5,1.05,1.23]
]
const bell=x=>1/((1+x*x)*(1+x*x))
const around=Array.from({length:28},(_,i)=>{
  const a=i*tau/28
  const x=Math.cos(a),y=Math.sin(a)
  const inner=ease((x+.22)/1.14)
  const crease=x*1.72
  const fillet=.14+.5*(Math.sqrt(crease*crease+.11)-crease)
  return {a,x,y,inner,fillet,reach:crease+fillet}
})

// Rest-space offsets for the muscle groups and the compression sleeve.
// Only joint angle, the inner biceps bulge, and the bend frame vary.
const profile=sections.map(([t,r,s],row)=>{
  const turn=Math.max(0,Math.min(1,(row-10)/7))
  const roll=Math.sin(Math.PI*turn)
  const k=ease(Math.abs(t)/(t<0?8.5:9.2))
  const shadow=(.39+.61*ease((t+6.75)/3.15))*(1-.26*ease((t-7)/2.6))
  const points=around.map(({a,x,y,inner,fillet,reach})=>{
    const bone=Math.max(0,-x)**6*roll
    const {shape,flex,shade,skin}=armRelief(t,x,y)
    const fold=.038*Math.sin(5*t+3*a)*bell(.56*t)*(1-roll)
    const radial=(r-1.72)*x+reach*k-fillet
    return {skin,shape:shape+.09*bone,fold,radial,bone,shade,bulge:flex,dark:.32*inner*bell(t*.35)}
  })
  return {t,r,s,turn,roll,k,shadow,points,twist:ease((t-4.2)/5.3)}
})

// Roll one connected mesh through the joint. Each longitudinal line
// takes a different route. The olecranon travels the full outside arc,
// and the inside follows a tighter fillet tangent to both muscle bellies.
function limb(m,elbow,upper,fore,side,lead,palm,style){
  const angle=Math.acos(Math.max(-1,Math.min(1,dot(upper,fore))))
  const inside=cross(side,upper)
  const tan=Math.tan(angle*.5)
  const flex=ease((angle-.57)/1.9)
  const planes=profile.map(({turn})=>{
    const axis=add(mul(upper,Math.cos(turn*angle)),inside,Math.sin(turn*angle))
    return {axis,inward:cross(side,axis)}
  })
  // At maximum flexion the inside flattens under compression.
  const compression=Math.min(1,2.18/tan)
  const curves=around.map(({reach})=>{
    const offset=reach*compression
    const center=add(add(elbow,upper,-offset*tan),inside,offset)
    return {center,offset}
  })
  // A flattened wrist rotates with the grip. Resolve the palm normal
  // in the last forearm ring so the radius rolls around the ulna as the
  // batter turns the hands over, even when the bat points at the camera.
  const inwardPalm=dot(palm,cross(side,fore)),sidePalm=dot(palm,side)
  function section(index,row){
    const {x,y}=around[index]
    const {center,offset}=curves[index]
    const {axis,inward}=planes[row]
    const {t,r,s,turn,roll,k,shadow,points,twist}=profile[row]
    const {shape,fold,radial,bone,shade,bulge,dark}=points[index]
    const bulk=style.mass*(1-ease((t-4)/6))*(.67+.33*k)
    const growth=shape+bulk+bulge*flex+(lead?fold:0)+.069*twist*(1-2*(x*inwardPalm+y*sidePalm)**2)
    // Rejoin each straight segment gradually. This keeps flexion from
    // stretching the cuff past the wrist or shortening the upper arm.
    const along=t+(t>0?-1:1)*offset*tan*k
    const dr=radial-offset*k+growth*x*r
    let q=add(add(center,axis,along),inward,dr)
    q=add(q,side,y*s*(1+growth+.037*roll))
    q.uv=[lead?-2-index*.078:index*.436,t+turn*2.6]
    q.tint=shadow*shade*(.985+.76*growth-.105*bone-dark*flex)
    return q
  }
  const base=m.count
  const sleeveColor=style.gear==='Royal'?navy:style.kit.strap
  m.grid(28,planes.length-1,(u,v)=>section(Math.round(u*28),Math.round(v*(planes.length-1))),
    lead?sleeveColor:style.skin.color,lead?'cloth':'skin')
  if(!lead)tintArm(m,base,profile)
  if(lead){
    // Padded guard with two molded panels, a rolled binding, and straps
    // on each side of the hinge. Leave the elbow crease free to fold.
    const panel=(start,end)=>{
      const onShell=(i,j,lift)=>{
        const row=start+j
        const index=6+i
        const q=section(index,row)
        const {inward}=planes[row]
        const {x,y}=around[index]
        const edge=Math.max(Math.abs(i/8-1),Math.abs(j*2/(end-start)-1))
        const thick=lift+.25*(1-ease(edge))
        const out=add(add(q,inward,thick*x),side,thick*y)
        out.tint=.89+.1*ease((1-edge)*3)
        return out
      }
      m.grid(16,end-start,(u,v)=>onShell(Math.round(u*16),Math.round(v*(end-start)),.15),style.kit.guard,'leather',false)
      const border=[]
      for(let i=0;i<=16;i++)border.push(onShell(i,0,.17))
      for(let j=1;j<=end-start;j++)border.push(onShell(16,j,.17))
      for(let i=15;i>=0;i--)border.push(onShell(i,end-start,.17))
      for(let j=end-start-1;j>=0;j--)border.push(onShell(0,j,.17))
      m.line(border,.087,style.kit.strap,'rubber')
      m.line(Array.from({length:15},(_,i)=>onShell(i+1,1,.192)),.047,piping)
      m.line(Array.from({length:13},(_,i)=>onShell(i+2,2,.192)),.055,'#d74237')
    }
    panel(4,13)
    panel(15,22)
    for(const row of [4,20]){
      m.grid(28,2,(u,v)=>{
        const i=Math.round(u*28),j=row+Math.round(v*2)
        const q=section(i,j)
        const {x,y}=around[i]
        return add(add(q,planes[j].inward,.085*x),side,.085*y)
      },'#0a1733','rubber')
    }
  }else{
    // Wrist tape is a stack of overlapping wraps. Bias the ridges around
    // the forearm, so the cut end and edge shadows follow its rotation.
    const across=cross(side,fore)
    const wrap=[[7.12,1.48,.56],[7.18,1.64,.9],[7.64,1.60,1],[7.69,1.58,.65],
      [7.73,1.64,.94],[8.27,1.56,1],[8.30,1.54,.64],[8.36,1.59,.95],[8.97,1.49,1],[9.59,1.42,.6]]
    m.grid(20,wrap.length-1,(u,v)=>{
      const [d,r,tint]=wrap[Math.round(v*(wrap.length-1))]
      const a=u*tau
      const p=polar(add(elbow,fore,d+.14*Math.sin(a+d*.51)),across,side,a,r,r*1.02)
      p.tint=tint
      return p
    },'#e6e3da')
  }
}

const fingertips=[[-1.25,.393],[-.46,.416],[.37,.436],[1.23,.427]]
// Curved segments wrap around a 0.96 inch handle. Each fingertip ends in a
// rounded pad. Opposite winding gives left and right hands opposing thumbs.
const fingerShapes=fingertips.map(([along,r],i)=>{
  const center=pt(0,0,0),b=pt(1,0,0),palm=pt(0,1,0),across=pt(0,0,1)
  const arc=(i===0?4.43:4.85)+.08*i
  const finger=restGrid(8,14,(u,v)=>{
    const a=arc*(1-(1-v)**1.36)-.65
    const end=Math.max(0,(v-.8)/.2)
    const radius=r*Math.sqrt(1-.995*end**2)*(.99+.06*Math.sin(4*Math.PI*v))
    const thickness=.88+.04*Math.cos(a*.8)
    const radial=polar(center,palm,across,a,1)
    const c=add(add(center,b,along+.07*Math.sin(a+i*.7)),radial,thickness)
    const p=polar(c,b,radial,u*tau,radius,radius*.98)
    const pad=.96+.04*Math.cos(4*Math.PI*v)
    p.tint=(.66+.34*Math.abs(Math.sin(tau*u)))*(1-.26*end)*pad
    p.uv=[4*u,4*v]
    return p
  })
  // Flexible piping over the outside knuckle. The distal fingertip
  // stays white where it presses against the other hand.
  const piping=restGrid(4,4,(u,v)=>{
    const a=.34+v*1.17
    const radial=polar(center,palm,across,a,1)
    const c=add(add(center,b,along+.07*Math.sin(a+i*.7)),radial,.88+.04*Math.cos(a*.8))
    const p=polar(c,b,radial,.67+1.72*u,r*1.08)
    p.uv=[.8*u,v]
    return p
  },false)
  return {finger,piping}
})
function fingers(m,center,b,palm,across,sign,royal){
  function grip(p){
    const q=add(add(add(center,b,p.x),palm,p.y),across,sign*p.z)
    q.tint=p.tint
    q.uv=p.uv
    return q
  }
  fingerShapes.forEach(({finger,piping},i)=>{
    m.grid(8,14,(u,v)=>grip(finger(u,v)),i===0?'#dadce0':white,'leather')
    m.grid(4,4,(u,v)=>grip(piping(u,v)),i===0?royal:'#bfcbd8','leather',false)
  })
}

// Form the glove back as a continuous leather bridge from the cuff to the
// knuckles. The hand direction can change independently of the forearm.
// Project the bat across the palm for a stable transverse axis.
const back=[
  [-.13,1.16,1.11],[0,1.22,1.21],[.21,1.29,1.25],[.33,1.26,1.23],
  [.42,1.29,1.21],[.58,1.49,1.18],[.71,1.62,1.14],
  [.83,1.67,1.08],[.94,1.68,1.01],[1.06,1.6,.76],[1.18,1.47,.38],
  [1.21,1.22,.16]
]
function backhand(m,joint,wrist,b,palm,across,sense,{accent:royal,strap:midnight}){
  const bridge=sub(joint,wrist),axis=unit(bridge)
  const out=unit(cross(axis,b)),width=cross(out,axis)
  function panel(a,i,raise=0){
    const [v,w,d]=back[i]
    const x=Math.cos(a)
    const pad=.051*Math.cos(10*x)*ease((v-.31)*3)
    const groove=.05*Math.sin(v*24+x*2)*bell((v-.27)*5)
    const q=polar(add(wrist,bridge,v),width,out,a,w+raise,d+pad+groove+raise)
    q.tint=1+pad+groove-.15*ease(-sense*Math.sin(a))-.16*ease((.29-v)/.3)
    q.uv=[a*1.4,v*3.6]
    return q
  }
  m.grid(18,back.length-1,(u,v)=>panel(u*tau,Math.round(v*(back.length-1))),white,'leather')
  // Contrasting gusset at the heel, piped edge, and articulated finger pads.
  const seam=(u,v,h)=>panel((u-.5)*(1.14-.33*v*v)-(.72-.16*v)*sense,Math.round(v*6)+1,h)
  m.grid(7,6,(u,v)=>seam(u,v,.056),midnight,'leather',false)
  for(const edge of [0,1]){
    m.line(Array.from({length:7},(_,i)=>seam(edge,i/6,.079)),.048,royal,'leather')
  }
  m.line([seam(.24,.33,.12),seam(.49,.67,.12),seam(.76,.5,.12)],.083,piping,'leather')
  for(let j=0;j<3;j++){
    const mid=(j-1)*.48+sense*1.53
    m.grid(3,5,(u,v)=>panel(mid+(u-.5)*.35,4+Math.round(v*5),.104),'#d3dae2','leather',false)
  }
  // Pads at the base of the fingers close the small gaps at the bat.
  m.ball(joint,1.7,.89,1.27,white,'leather',[b,palm,across],12)
}

function glove(m,p,lead,b,fore){
  const center=lead?p.world.leadHand:p.world.trailHand
  const wrist=lead?p.world.leadWrist:p.world.trailWrist
  // With the shaft upright and the glove back facing the viewer,
  // the lead (left) hand closes toward the viewer's left.
  const sense=lead?-1:1
  const palm=lead?p.leadPalm:p.trailPalm
  const across=cross(b,palm)
  const joint=add(center,palm,.94)
  const {accent:royal,strap:midnight}=p.style.kit
  backhand(m,joint,wrist,b,palm,across,sense,p.style.kit)
  fingers(m,center,b,palm,across,sense,royal)
  const plate=add(center,palm,1.63)
  m.ball(plate,1.51,.26,.95,midnight,'leather',[b,palm,across],10)
  m.ball(add(plate,palm,.13),1.39,.19,.73,white,'leather',[b,palm,across],10)
  const chevron=(s,v,h)=>add(add(add(plate,b,s),across,v*sense),palm,h)
  m.line([chevron(-1.05,-.22,.24),chevron(-.24,.3,.34),chevron(.96,.25,.26)],.142,royal,'leather')
  m.line([chevron(-.85,-.52,.22),chevron(-.19,-.12,.365),chevron(.77,-.14,.31)],.082,'#c93e39','leather')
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
  m.tube(cuff(-.85),cuff(-.64),1.5,1.49,'#d74839','leather',14)
  // Transport the glove frame from the palm onto the cuff by the
  // shortest rotation. Projecting the knuckles directly onto the
  // forearm flips the strap when the wrist hinges over a low pitch.
  const hand=unit(sub(center,wrist))
  const top=unit(cross(hand,add(across,palm,.54)))
  const buckle=add(top,add(hand,fore),-dot(top,fore)/(1+dot(hand,fore)))
  const seam=cross(fore,buckle)
  const tag=(u,v,d)=>polar(cuff(-1.72+1.18*v),buckle,seam,(u-.5)*1.21,d)
  m.grid(8,1,(u,v)=>tag(u,v,1.535),royal,'leather',false)
  for(const h of [-.15,.15]){
    m.line([tag(.24,.36+h,1.57),tag(.46,.64+h,1.57),tag(.76,.38+h,1.57)],.075,white,'leather')
  }
}

export function sculptArms(m,p){
  const batAxis=unit(sub(p.world.tip,p.world.knob))
  for(const lead of [true,false]){
    const w=p.world
    const shoulder=lead?w.leadShoulder:w.trailShoulder
    const elbow=lead?w.leadElbow:w.trailElbow
    const wrist=lead?w.leadWrist:w.trailWrist
    const upper=unit(sub(elbow,shoulder)),fore=unit(sub(wrist,elbow))
    const side=unit(cross(upper,fore))
    const inside=cross(side,upper)
    limb(m,elbow,upper,fore,side,lead,lead?p.leadPalm:p.trailPalm,p.style)
    jerseySleeve(m,shoulder,upper,inside,side,lead,p)
    glove(m,p,lead,batAxis,fore)
  }
}
