// A close-up batting glove, built in the handle frame. Positive s always
// points at the barrel. The pinky is nearest the knob on *both* hands.
import { add,mul,sub,cross,basis,unit,lerp,pt } from './mesh.js'

const tau=Math.PI*2
const leather='#eeeae2',shell='#fbf8ef',blue='#17294d',seam='#8995a4',ink='#0b1835'
const digits=[[-1.25,.394,4.98],[-.444,.42,5.38],[.39,.44,5.55],[1.224,.418,5.37]]

// Sweep from knuckle to pad around the rubber. The wider knuckle bends
// over the top of the grip and the fingertips tuck under the thumb.
function fingers(m,at,back,across,navy){
  for(const [i,[along,r,arc]] of digits.entries()){
    const around=(angle,d)=>add(mul(back,Math.cos(angle)*d),across,Math.sin(angle)*d)
    const count=23
    const ring=(j,phase,extra=0)=>{
      const v=j/count,a=-.34+arc*(1-(1-v)**1.26)
      const tip=Math.max(0,(v-.818)/.182)
      const section=r*(1+.056*Math.cos(3*a+.47))*Math.sqrt(1-.998*tip*tip)
      const radius=.96+.085*Math.cos(a-.5)-.048*Math.cos(a*3+.1)
      const offset=along+.043*Math.sin(a+i*.43)
      const p=add(at(offset+Math.cos(phase)*(section+extra),0,0),around(a,radius+Math.sin(phase)*(section+extra)))
      p.tint=(.73+.27*Math.abs(Math.sin(phase)))*(1-.2*tip)*(j===9||j===14?.77:1)
      return p
    }
    m.grid(10,count,(u,v)=>ring(Math.round(v*count),tau*u),leather,'leather')
    // Reinforcement over the first two joints of each finger.
    for(const [j,color] of [[6,navy],[11,seam],[15,seam]]){
      m.grid(5,1,(u,v)=>ring(j+v*.55,.3+2.48*u,.025),color,'leather',false)
    }
  }
}

function cuff(m,wrist,fore,navy){
  const [u,v]=basis(fore,pt(1,0,0))
  const point=(t,r,a)=>add(add(add(wrist,fore,t),u,r*Math.cos(a)),v,r*Math.sin(a)*.94)
  const strip=(x,y,r,q,color)=>m.grid(20,1,(s,t)=>point(t?y:x,t?q:r,tau*s),color,'leather')
  strip(-2.05,-1.94,1.18,1.39,ink)
  strip(-1.94,-1.84,1.39,1.43,leather)
  strip(-1.84,-.34,1.43,1.36,navy)
  strip(-1.76,-1.65,1.45,1.45,seam)
  strip(-.52,-.46,1.39,1.39,seam)
  strip(-.34,.16,1.36,1.22,leather)
  // Raised buckle and stitched mark on the side facing the eye.
  const a=Math.atan2(-v.z,-u.z)
  const badge=(half,h,r,color)=>m.grid(8,1,(s,t)=>point(-1.075+h*(2*t-1),r,a+(2*s-1)*half),color,'leather',false)
  badge(.64,.53,1.43,ink)
  badge(.55,.44,1.46,leather)
  for(const d of [-.22,.1]){
    m.grid(2,1,(s,t)=>point(-1.075+.29*(2*t-1),1.48,a+d+.17*s+.19*(t-.5)),navy,'leather',false)
  }
}

export function sculptGlove(m,center,wrist,b,back,lead,fore,navy=blue){
  const across=mul(cross(b,back),lead?-1:1)
  const at=(s,height,v)=>add(add(add(center,b,s),back,height),across,v)
  const axes=[b,back,across]
  // Bridge from the palm heel to the actual wrist, with the wristband
  // perpendicular to the forearm even as the bat recedes in perspective.
  const palm=at(-.06,.97,-.24)
  const heel=lerp(wrist,palm,.42)
  const along=unit(sub(palm,wrist))
  const [wide,thick]=basis(along,b)
  m.ball(wrist,1.26,1.17,1.2,leather,'leather',null,16)
  m.ball(heel,1.37,1.15,1.83,leather,'leather',[wide,thick,along],16)
  m.ball(palm,1.76,.85,1.43,leather,'leather',axes,16)
  fingers(m,at,back,across,navy)
  // A domed piece of leather follows the backs of the metacarpals.
  function panel(x,y,h){
    const u=1.64*x*Math.sqrt(1-.38*y*y),v=1.15*y*Math.sqrt(1-.34*x*x)
    const r=Math.max(0,1-(u/1.76)**2-(v/1.43)**2)
    return at(u-.06,.97+.95*Math.sqrt(r)+h,v-.24)
  }
  m.grid(16,8,(u,v)=>panel(2*u-1,2*v-1,0),shell,'leather',false)
  const line=(points,r,color,h=.02)=>m.line(points.map(([x,y])=>panel(x,y,h)),r,color,'leather')
  line([[-.92,.45],[-.61,.47],[-.25,.51],[.23,.56],[.55,.61],[.91,.7]],.076,navy)
  line([[-.94,-.51],[-.63,-.48],[-.23,-.44],[.23,-.47],[.59,-.45],[.9,-.32]],.053,seam)
  for(const x of [-.51,0,.51])line([[x,.48],[x,.7],[x+.04,.97]],.036,seam)
  for(const x of [-.15,.12])line([[x-.27,-.39],[x,.14],[x+.27,.15]],.094,navy,.048)
  // The thumb flexes across the index and middle pads on the opposite
  // side of the shaft. It never changes sides when the bat turns end-on.
  const thumb=[[1.02,.88,-.54],[1.24,.66,-.99],[1.25,.28,-1.24],
    [1.1,-.14,-1.34],[.86,-.57,-1.30],[.57,-.94,-1.03]].map(q=>at(...q))
  m.line(thumb,.46,leather,'leather',10)
  m.ball(thumb[thumb.length-1],.48,.48,.46,leather,'leather',axes,12)
  m.line(thumb.slice(1).map(p=>add(add(p,across,-.445),b,-.16)),.052,navy,'leather')
  cuff(m,wrist,fore,navy)
}
