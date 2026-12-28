import { add, dot, lerp, pt, sub, unit } from './mesh.js'

const navy='#13274a', red='#bf363f', skin='#b47350'
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// Bend a two-link limb toward a pole, preserving its length in 3D.
// Knees track forward while the elbows tuck behind the wrists.
function joint(a,b,pole,length){
  const d=sub(b,a),axis=unit(d)
  const bend=unit(add(pole,axis,-dot(axis,pole)))
  return add(lerp(a,b,.5),bend,Math.sqrt(Math.max(0,length*length-dot(d,d)/4)))
}

// One local foot per unit. Pose from distance and the throw clock so the
// same foot is planted at pickup in real time and in slow motion.
export function drawOutfielder(c,{x,y,scale,run=0,speed=0,side=1,reach=0,high=0,throwing=null,night=false,runner=false,lift=0}){
  const t=throwing??-1
  const load=ease((t+.6)/.32),whip=ease((t+.24)/.39),finish=ease((t-.1)/.42)
  const throwWeight=load*(1-finish)
  const scoop=reach*ease((4-high)/3.65)
  const phase=run*Math.PI/5.8,step=speed*(1-.63*scoop)
  const stride=Math.sin(phase)*step,cycle=Math.cos(phase)*step
  const yaw=.28+.84*speed+.53*reach+throwWeight*(1-1.26*whip)+.92*lift
  const cs=Math.cos(yaw),sn=Math.sin(yaw)
  const local=(across,forward,up)=>pt(across*cs+forward*sn,up,across*sn-forward*cs)
  const hip=pt(0,3-.21*step-.96*scoop+.12*cycle*cycle,0)
  const lean=.16+.23*step+.99*scoop+.53*throwWeight*whip
  const chest=add(hip,local(0,1.86*Math.sin(lean),1.86*Math.cos(lean)))
  const head=add(chest,local(0,.19+.27*scoop,.65-.17*scoop))
  const white=night?'#eef6ff':'#fff5de',shade=night?'#879fc8':'#9b9aab'
  const project=p=>-p.y-.1*p.z
  function stroke(a,b,w,color){
    c.beginPath()
    c.moveTo(a.x,project(a))
    c.lineTo(b.x,project(b))
    c.lineWidth=w
    c.strokeStyle=color
    c.stroke()
  }
  c.save()
  c.translate(x,y)
  c.scale(side*scale,scale)
  c.lineCap='round'
  c.save()
  c.scale(2.4,.41)
  const shadow=c.createRadialGradient(0,0,0,0,0,1)
  shadow.addColorStop(0,'#08112698')
  shadow.addColorStop(1,'#08112600')
  c.fillStyle=shadow
  c.fillRect(-1,-1,2,2)
  c.restore()

  for(const sign of [1,-1]){
    const root=add(hip,local(.33*sign,0,0))
    const spread=.77+.51*scoop+.4*throwWeight
    const raised=sign>0?lift:0
    const foot=local(sign*(spread*(1-step)+.28*step),sign*(1.54*stride+.82*throwWeight)+.55*raised,
      .16+Math.max(0,cycle*sign)*(1.09-.46*stride*sign)+2.26*raised)
    const knee=joint(root,foot,local(.34*sign,1,0),1.51)
    const sock=lerp(knee,foot,.46)
    const cloth=sign>0?shade:white
    stroke(root,knee,.61,cloth)
    stroke(knee,sock,.48,cloth)
    stroke(sock,foot,.37,navy)
    stroke(sock,lerp(sock,foot,.26),.39,red)
    stroke(foot,add(foot,local(sign*.31,.52,0)),.32,navy)
  }

  function arm(sign){
    const shoulder=add(chest,local(sign*.59,0,0))
    const swing=-stride*sign
    let hand=add(shoulder,local(sign*.32,.55+1.61*swing,-1.84+.79*step+.5*swing))
    if(sign>0){
      hand=lerp(hand,pt(2,Math.max(.22,high),0),reach)
      hand=lerp(hand,add(chest,local(.32,1.72-1.32*whip,-.33-.59*whip)),throwWeight)
    }else{
      const arc=-1.16+3.67*whip
      hand=lerp(hand,add(shoulder,local(-.31,2.26*Math.sin(arc),2.26*Math.cos(arc))),throwWeight)
    }
    if(lift)hand=lerp(hand,add(chest,local(.08,1.13,.1)),lift)
    const elbow=joint(shoulder,hand,local(sign*.48,-1,-.85),1.16)
    stroke(shoulder,elbow,.42,navy)
    stroke(shoulder,lerp(shoulder,elbow,.61),.54,runner?'#164b9c':sign>0?shade:white)
    stroke(elbow,hand,.32,skin)
    if(sign>0&&!runner){
      const tip=add(hand,pt(.25,high>3?.29:-.15,0))
      stroke(hand,tip,.78,'#50271b')
      stroke(hand,tip,.46,'#ba7645')
    }
  }
  arm(-1)
  stroke(hip,chest,1.23,runner?'#092a5f':shade)
  stroke(hip,add(chest,pt(-.12*side,0,0)),.94,runner?'#2162be':white)
  stroke(add(hip,pt(-.51,0,0)),add(hip,pt(.51,0,0)),.2,navy)
  stroke(chest,head,.72,skin)
  const cap=add(head,pt(0,.22,0))
  stroke(cap,add(cap,pt(.16,0,0)),.79,navy)
  stroke(cap,add(cap,pt(.74,-.05,0)),.22,navy)
  if(scale>3){
    stroke(add(cap,pt(-.14,.23,0)),add(cap,pt(.14,.23,0)),.12,'#486597')
    stroke(lerp(hip,chest,.81),lerp(hip,chest,.65),.29,runner?'#bedaff':'#204585')
    if(runner){
      stroke(add(cap,pt(-.29,0,0)),add(cap,pt(-.23,-.42,0)),.28,navy)
    }
  }
  arm(1)
  c.restore()
}
