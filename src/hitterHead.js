import { exhale } from './playerDynamics.js'
// Artwork units are tenths of an inch. The ear, visor, vents and number
// travel separately around the shell as the hitter tracks the pitch.
const paths = new Map()
function draw(c,shape,fill,stroke,weight=1){
  let p=shape
  if(typeof shape==='string'){
    if(!paths.has(shape))paths.set(shape,new Path2D(shape))
    p=paths.get(shape)
  }
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.lineWidth=weight;c.strokeStyle=stroke;c.stroke(p)}
}
function oval(c,x,y,rx,ry,fill,a=0){
  c.beginPath()
  c.ellipse(x,y,rx,ry,a,0,Math.PI*2)
  c.fillStyle=fill
  c.fill()
}
function tint(g,stops,filter){
  for(const [t,color] of stops)g.addColorStop(t,filter?filter(color):color)
  return g
}

function face(c,f,s,p){
  const {blink=0,eyeX=0,eyeY=0,stride=0}=p
  const tone=p.style.skin.tint
  // The near cheek occludes the profile as the chin turns away.
  c.save()
  c.translate(28*s,0)
  c.scale(Math.max(.01,f),.63+.37*f)
  const skin=tint(c.createRadialGradient(26,10,1,26,10,42),
    [[0,'#bd7243'],[.27,'#885039'],[.58,'#572c28'],[1,'#251421']],tone)
  const drop=2.4*exhale(p.sinceImpact??p.tau)
  const chin=-.42*drop
  const profile=new Path2D('M-23 -8L32 -20Q38 -14 35 -5L34 -1L40 8Q41 11 35 11L35 14L36 16L34 18')
  profile.lineTo(35+chin,20+drop)
  profile.lineTo(34+chin,23+drop)
  profile.quadraticCurveTo(37+chin,31+drop,31+chin,34+drop)
  profile.quadraticCurveTo(24+chin,37+drop,11,32+.5*drop)
  profile.lineTo(-13,22)
  profile.closePath()
  draw(c,profile,skin,'#221422',1)
  draw(c,'M32 1L39 8L34 9L29 7Z',tone('#d78e52'))
  draw(c,'M27 9Q31 7 36 11L30 11Z','#331523')
  draw(c,'M28 16Q31 14 36 16L34 18L28 18Z','#6c3430')
  const mouth=new Path2D('M24 17Q30 16 35 17')
  mouth.lineTo(34+chin,18.5+drop)
  mouth.quadraticCurveTo(29,19+drop,24,17)
  draw(c,mouth,'#2a111b')
  c.save()
  c.translate(chin,drop)
  draw(c,'M31 19L35 18L33 21L30 21Z',tone('#bc6e51'))
  draw(c,'M-6 5Q7 6 9 17Q14 27 28 25L34 24Q36 35 29 36Q22 38 7 32L-12 25Z','#17111bd9')
  c.restore()
  c.save()
  c.translate(0,stride)
  draw(c,'M7 8Q15 15 23 11Q28 9 29 13Q22 13 15 21Q8 19 7 8Z','#ffb47a29')
  draw(c,'M9 13Q10 22 18 24Q11 25 8 19Z','#5c2929ad')
  draw(c,'M28 12Q25 13 25 19Q23 14 28 12Z','#4b1b238f')
  c.restore()
  draw(c,'M13 -5Q23 -13 34 -7L35 1L24 7L12 2Z','#30171faa')
  c.save()
  c.translate(0,1.4*stride)
  draw(c,'M14 -5Q24 -11 34 -7L35 -3Q30 -6 14 -5Z','#120e17')
  c.restore()
  c.save()
  c.translate(0,.35*blink)
  c.scale(1,Math.max(.025,1-blink))
  const opening=new Path2D('M19 0Q26 -4 32 -1Q29 4 19 0Z')
  draw(c,opening,'#e1ba8c','#221222',.83)
  c.clip(opening)
  const x=28.4+eyeX*13,y=eyeY*10
  oval(c,x,y,2.43,2.55,'#723b25')
  oval(c,x,y,1.55,1.98,'#100f14')
  oval(c,x+.57,y-.85,.55,.49,'#fff6cb')
  c.restore()
  draw(c,'M18 0Q24 3 31 1',null,'#1e1019',.69+blink*.72)
  draw(c,'M20 5L31 4L30 7L21 8Z','#211623')
  draw(c,'M-28 -14L35 -23L35 -2L23 -4L3 6Z','#100d218c')
  c.restore()
}

function ear(c,x,f,tone){
  c.save()
  c.translate(x,2.8)
  c.scale(.35+.65*f,1)
  const skin=tint(c.createRadialGradient(-1,6,0,0,9,13),
    [[0,'#27121a'],[.45,'#5f3226'],[.66,'#ad6241'],[1,'#482626']],tone)
  draw(c,'M-8 2Q-7 -4 0 -4Q8 -5 9 4Q9 10 7 15Q4 23 -2 17Q-10 9 -8 2Z',skin,'#2d1518',1.3)
  draw(c,'M-5 1Q1 -6 6 2Q8 7 6 11M2 17Q-3 14 -4 10',null,tone('#bd7450'),1.4)
  draw(c,'M1 14Q-8 4 0 2Q5 1 4 7Q1 7 1 10Z','#482021','#94513a',1)
  c.restore()
}

function shell(c,f,s,mirror,night,tilt,style){
  const {helmet,accent,strap}=style.kit
  const width=39+4*f
  // A curved bill recedes behind the crown instead of reversing its slope.
  c.save()
  c.scale(f+.24*s,1)
  draw(c,'M21 -21Q51 -22 71 -12L73 -9Q54 -10 28 -9Z','#060e1c')
  draw(c,'M23 -22Q47 -25 70 -15L74 -11Q52 -15 24 -13Z',style.gear==='Royal'?'#1c3159':helmet,strap,1)
  draw(c,'M58 -14L74 -11L72 -9L58 -13Z','#be4245')
  draw(c,'M28 -23Q55 -23 70 -14Q52 -19 26 -21Z','#94acd1')
  c.restore()
  c.save()
  c.scale(width/43,1)
  const edge=new Path2D('M-42 3C-52 -34 -23 -58 9 -52Q41 -48 43 -16L42 -12Q32 -11 26 -6L16 1L9 12Q-7 19 -36 16Q-42 15 -42 3Z')
  const key=mirror?1:-1
  const enamel=tint(c.createRadialGradient(21*key,-41,1,19*key,-42,66),
    style.gear!=='Royal'?
      [[0,night?'#b4d7ff':'#ffe1c6'],[.21,accent],[.46,helmet],[.67,strap],[.87,'#131828'],[1,'#040818']]:
    [[0,night?'#6da8f1':'#9faad0'],[.18,'#355a9b'],[.43,'#192e5d'],[.61,'#233971'],[.74,'#122147'],[.89,'#0b1633'],[1,'#040818']])
  draw(c,edge,enamel,'#070e20',1.5)
  c.clip(edge)
  draw(c,'M-49 -6C-36 -29 -10 -36 15 -30Q33 -26 43 -15L40 -10Q20 -20 9 -21C-11 -25 -36 -15 -44 2Z','#8eaeed24')
  draw(c,'M-42 9Q-14 -1 14 1L43 -14L45 18L-39 21Z','#07122d9c')
  draw(c,'M-46 11Q-48 -38 -11 -51L2 -53C-30 -53 -52 -30 -46 11Z',night?'#9dddff':'#ffd6a9')
  draw(c,'M-41 -17Q-32 -45 -8 -48Q-28 -43 -41 -17Z','#edf1ff9c')
  draw(c,'M-26 -15Q-4 -23 19 -16L42 -11Q-3 -20 -26 -13Z','#0d1936')
  draw(c,'M-26 -15Q-4 -23 19 -16L42 -11',null,'#7196cd75',1.3)
  draw(c,'M-44 10Q-27 18 7 10Q13 9 16 3M-40 12Q-20 18 -10 15',null,'#5176a481',1.2)
  // The reflected stadium and the banks of lights stay level when the
  // head tilts. Rotate the reflection over the crown and under the vents.
  c.save()
  c.translate((s-.84)*9,-22)
  c.rotate(-tilt*(.32+.68*f))
  draw(c,'M-48 22Q-24 -1 7 2Q34 4 47 15Q34 8 8 6Q-25 3 -48 22Z','#84b9e52b')
  draw(c,'M-44 19Q-17 -2 26 6',null,night?'#bbecff9a':'#ffbd8b9c',1.3)
  c.setLineDash([3,3])
  draw(c,'M-45 20Q-3 -8 44 16',null,'#ffffff9c',1.1)
  c.setLineDash([])
  for(const side of [-1,1]){
    c.save()
    c.translate(side*(27+4*f),-6+3*side*key)
    c.rotate(.54*side)
    const bright=key===side
    const glow=tint(c.createRadialGradient(0,0,0,0,0,bright?16:11),[
      [0,bright?'#f2fcffcc':'#c6ebffad'],[.42,'#accfff5a'],[1,'#72acff00']])
    oval(c,0,0,17,15,glow)
    c.fillStyle=night?'#f1fcffdf':bright?'#ffe7c1da':'#c6e4ffb3'
    for(let i=-2;i<=2;i++){
      for(const y of [-2,1])c.fillRect(2.67*i-1,y+i*i*.16,1.92,2.05)
    }
    c.restore()
  }
  c.restore()
  for(const d of [-1.03,-.40,.40,1.03]){
    const a=Math.acos(f)+d
    if(Math.abs(a)>=1.53)continue
    c.save()
    c.translate(30*Math.sin(a),-37+5*Math.cos(a))
    c.scale(Math.cos(a),1)
    draw(c,'M-4 -7Q-1 -10 3 -8L6 1L1 1Z','#0c1a35','#607db188',1.2)
    draw(c,'M-3 -7L2 -7L5 0L1 0Z','#040e20')
    c.restore()
  }
  if(s>.12){
    c.save()
    c.translate(-37*f,2)
    c.scale(s*(mirror?-1:1),1)
    c.globalAlpha*=Math.min(1,(s-.12)*3)
    c.font='900 14px Barlow, sans-serif'
    c.fillStyle='#d4dbe7'
    c.textAlign='center'
    c.fillText(style.jerseyNumber,0,0)
    draw(c,'M-7 3H7V8H-7Z','#afb6cf')
    draw(c,'M-6 4H0V7H-6Z','#3664b5')
    draw(c,'M1 4H6V7H1Z','#d55142')
    c.restore()
  }
  c.restore()
  ear(c,28*s-1,f,style.skin.tint)
}

export function head(c,p){
  const {head:h,neck,look,tilt,mirror}=p
  const k=h.k/10
  const yaw=Math.max(0,Math.min(Math.PI/2,look))
  const f=Math.cos(yaw),s=Math.sin(yaw)
  c.save()
  c.translate(h.x,h.y)
  c.scale(k,k)
  c.lineCap=c.lineJoin='round'
  const x=(neck.x-h.x)/k,y=(neck.y-h.y)/k
  c.save()
  c.translate(x,y)
  const n=new Path2D(`M${-x-25} ${7-y} Q-22 -17 -30 2 Q-15 14 6 13L26 6 Q21 -15 ${-x+19} ${7-y}Z`)
  draw(c,n,tint(c.createLinearGradient(-28,0,19,-4),[[0,'#e59b63'],[.11,'#9d5436'],[.46,'#522b2a'],[1,'#201428']],p.style.skin.tint))
  draw(c,'M-30 -4C-20 6 8 12 25 -2L32 10Q10 26 -35 8Z',p.style.gear==='Royal'?'#0b1b42':p.style.kit.strap)
  draw(c,'M-30 3Q-7 14 22 6Q-4 14 -30 6Z','#5975a2')
  c.restore()
  c.rotate(tilt*(.32+.68*f))
  // The helmet's single flap protects the side toward the pitcher.
  if(s>.45)oval(c,-32*s,7,6*s,18,'#0f2043')
  // Short hair and a shadow under the rear helmet rim.
  oval(c,-2*f,3,34,26,'#20161e')
  draw(c,'M-35 -7Q-39 7 -32 24L-27 23L-22 28L-17 27L-13 30L9 30L21 24L28 20L33 -4Z','#120f1a')
  for(let i=0;i<15;i++){
    const wave=Math.sin(2.4*i)
    c.save()
    c.translate(-32+i*4.23,15+7*Math.sin(Math.PI*i/14)+1.6*wave)
    c.rotate((i-7)*.045+.22*wave)
    draw(c,'M-3 -6Q-7 2 1 9Q0 6 3 2Q6 -4 2 -8Z',i%3?'#25191b':'#33211f')
    draw(c,'M-2 -4Q-4 2 0 7',null,p.night?'#a29aba48':'#ffc89447',.94)
    c.restore()
  }
  face(c,f,s,p)
  shell(c,f,s,mirror,p.night,tilt,p.style)
  c.restore()
}
