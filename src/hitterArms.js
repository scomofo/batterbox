import { cuffWave } from './playerDynamics.js'
import { sleeveBadge } from './sculptJersey.js'
import { fold,contactShade,uniformDyes } from './canvasCloth.js'

// Draw in the batter's projected inches. Each segment has its own tangent,
// so the sleeve, cuff and glove never inherit the barrel's rotation.
const jersey=['#ffd8a1','#6a8aca','#294d9a','#173576','#0e2658','#091332']
const knit=['#ffc378','#586fa1','#243f7c','#102962','#0a1b42','#060d23']
const leather=['#ffdbac','#fff5df','#f1f5ff','#c8d4e5','#8391ad','#29344e']
const navy='#091632'
const bone='#f7f5ea'

function fill(c,path,color,stroke,width=.06){
  const d=typeof path==='string'?new Path2D(path):path
  if(color){c.fillStyle=color;c.fill(d)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(d)}
}
function ellipse(c,x,y,rx,ry,col,angle=0){
  c.beginPath()
  c.ellipse(x,y,rx,ry,angle,0,Math.PI*2)
  c.fillStyle=col
  c.fill()
}
function fade(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,color.slice(0,7)+'00')
  c.fillStyle=g
  c.fillRect(x-r,y-r,2*r,2*r)
}

// Screen-space key light stays on the upper left as the elbow comes through.
// Mix two lighting ramps instead of swapping them when the arm points up.
const ramps=new Map()
function cylinder(c,r,palette,light){
  if(!ramps.has(palette)){
    const rgb=palette.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))
    const ambient=[rgb[2],rgb[2],rgb[3],rgb[3],rgb[4],rgb[4]]
    ramps.set(palette,Array.from({length:41},(_,i)=>rgb.map((s,j)=>
      'rgb('+s.map((v,k)=>Math.round(v*i/40+ambient[j][k]*(1-i/40))).join(',')+')')))
  }
  const flip=light>=0?1:-1
  const g=c.createLinearGradient(0,-r*flip,0,r*flip)
  const cols=ramps.get(palette)[Math.min(40,Math.round(Math.abs(light)*40))]
  const at=[0,.05,.22,.51,.81,1]
  for(let i=0;i<at.length;i++)g.addColorStop(at[i],cols[i])
  return g
}

function along(c,a,b,mirror,fn,bare,style,flutter=0){
  const dx=b.x-a.x,dy=b.y-a.y
  const scale=(a.k+b.k)*.5
  const length=Math.hypot(dx,dy)
  const angle=Math.atan2(dy,dx)
  const light=.86*Math.cos(angle)-(mirror?-.51:.51)*Math.sin(angle)
  c.save()
  c.translate(a.x,a.y)
  c.rotate(angle)
  c.scale(scale,scale*(fn===strap?1:1+style.mass))
  fn(c,Math.max(.04,length/scale),light,bare,style,flutter)
  c.restore()
}

function upper(c,h,l,bare,style){
  const tube=new Path2D()
  tube.moveTo(0,-2.21)
  tube.bezierCurveTo(h*.25,-2.62,h*.64,-2.68,h,-1.84)
  tube.bezierCurveTo(h+2.41,-1.54,h+2.41,1.65,h,1.89)
  tube.bezierCurveTo(h*.63,2.52,h*.33,2.47,0,2.22)
  tube.closePath()
  fill(c,tube,cylinder(c,2.36,bare?style.skin.ramp:uniformDyes(style)?.knit??knit,l),'#081b4050')
  c.save()
  c.clip(tube)
  contactShade(c,h*.48,.25,Math.max(h*.43,2.7),3.55,-.08,bare?.75:.82)
  if(bare){
    fade(c,h*.81,-1.33*l,2.94,'#ffb8844b')
    c.restore()
    return
  }
  // Compression folds at the inside of the elbow.
  c.translate(h,0)
  fill(c,'M-3 -2 Q-1.2 -1.5 -.9 .2 Q-2 -1.6 -3 -1.3Z M-2.4 2 Q-.9 .9 -.5 -.8 Q-.5 .7 -1.2 2.1Z','#050d2d75')
  fill(c,'M-2.25 -1.95 Q-1.2 -1.49 -.88 -.69 M-2.9 1.77 Q-2 1.6 -.97 .56',null,'#829ad95e',.083)
  c.restore()
}

// The shoulder cap keeps its volume when the arm is foreshortened.
function shortSleeve(c,h,l,bare,style,flutter){
  const end=Math.max(1.45,h*.59-.18*flutter)
  const cloth=new Path2D()
  cloth.moveTo(0,-3.25)
  cloth.bezierCurveTo(end*.33,-3.41,end*.54,-3.12,end-.5,-3.09)
  cloth.quadraticCurveTo(end+.25,-3.29-.14*flutter,end+.17,-2.67-.13*flutter)
  cloth.bezierCurveTo(end+.62,-.74,end+.38,1.73,end,2.89)
  cloth.quadraticCurveTo(end-.21,3.28+.14*flutter,end-.84,3.09+.13*flutter)
  cloth.bezierCurveTo(end*.53,3.33,end*.4,2.97,0,3.15)
  cloth.bezierCurveTo(-4.37,3.15,-4.74,-3.16,0,-3.25)
  fill(c,cloth,cylinder(c,3.29,uniformDyes(style)?.sleeve??jersey,l))
  c.save()
  c.clip(cloth)
  fade(c,-.52,-1.26*l,3.38,'#6d98db54')
  fade(c,.3,3*l,3.43,'#08143788')
  fill(c,'M-.05 -3.2 Q-2.2 -1.27 -1.3 2.25 M.16 -3.21 Q-1.87 -1.12 -1.11 2.28',null,'#0e24558e',.075)
  fill(c,'M.12 -3.22 Q-1.96 -1.5 -1.28 1.16',null,'#a6c5ed4a',.086)
  c.translate(end,0)
  fold(c,[-4.54,-2.91],[-2.03,-2.5],[-.37,-.64],.57,.8)
  fold(c,[-4.89,.85],[-3.3,1.32],[-1.3,.56],.63,.6)
  fold(c,[-3.83,3.21],[-2.54,2.58],[-.48,1.89],.82,.83)
  contactShade(c,.13,.32,.75,4.6,.03,.68)
  const cuff='M-.66 -3.18 Q.1 -.01 -.81 3.21'
  fill(c,cuff,null,'#09172d',.58)
  fill(c,cuff,null,cylinder(c,3.18,leather,l),.33)
  fill(c,'M-1.09 -3.17 Q-.33 0 -1.24 3.11',null,'#e95145cf',.155)
  fill(c,'M.05 -3.06 Q.62 -.1 -.11 3.19',null,'#091231bb',.16)
  if(bare){
    c.translate(-.61*end,0)
    c.rotate(-Math.PI/2)
    c.scale(.027,Math.min(.029,.0051*end))
    c.globalAlpha*=.94
    sleeveBadge(c)
  }
  c.restore()
}

function forearm(c,h,l,bare,style){
  const limb=new Path2D()
  limb.moveTo(0,-1.83)
  limb.bezierCurveTo(.28*h,-2.92,.51*h,-1.77,h,-1.22)
  limb.bezierCurveTo(h+1.59,-1.07,h+1.53,1.08,h,1.23)
  limb.bezierCurveTo(.69*h,1.42,.31*h,2.66,0,1.89)
  limb.bezierCurveTo(-2.43,1.35,-2.43,-1.46,0,-1.83)
  fill(c,limb,cylinder(c,2.05,bare?style.skin.ramp:uniformDyes(style)?.knit??knit,l))
  c.save()
  c.clip(limb)
  fade(c,h*.28,-.96*l,3.07,'#b6d5ff32')
  fade(c,h-.31,.27,2.59,'#02071ad4')
  if(bare){
    // Extensor ridge over the forearm, tapering into the wrist tape.
    // Keep transitions broad where the arm points toward the viewer.
    c.save()
    c.scale(h/10,1)
    const tendon=new Path2D('M-.36 .78Q1.64 -.88 7.06 -.1Q3.12 -.42 .36 1.46Z')
    const roll=c.createLinearGradient(.5,0,7,0)
    roll.addColorStop(0,'#3f191500')
    roll.addColorStop(.36,'#34152636')
    roll.addColorStop(1,'#49161800')
    fill(c,tendon,roll)
    fill(c,'M-.26 .49Q1.42 -1.1 7.87 -.73Q2.23 -1.86 .62 -.61Z','#ffca9a1f')
    fade(c,1.31,-.74*l,2.09,'#ffe8d125')
    contactShade(c,8.31,.2,2.62,2.63,0,.67)
    c.restore()
    c.translate(h,0)
    c.fillStyle=cylinder(c,1.75,leather,l)
    c.fillRect(-Math.min(h*.37,3.5),-2,3.6,4)
    for(const x of [-2.9,-2.35,-1.8])fill(c,`M${x} -1.8 q.3 1.8 -.2 3.6`,null,'#18264d66',.07)
    c.restore()
    return
  }
  c.scale(h/11,1)
  // The lead forearm carries a contoured guard over a compression layer.
  contactShade(c,2.8,1.72,3.74,1.19,0,.62)
  fill(c,'M-1.31 -1.78Q.69 -2.44 2.98 -2L4.64 -1.48Q5.59 .21 4.54 1.38Q1.66 2.25 -.36 1.73Q-2.21 .31 -1.31 -1.78Z',style.gear==='Royal'?cylinder(c,2.3,jersey,l):style.kit.guard,navy,.14)
  fill(c,'M.48 -2.18Q1.32 -.26 .43 1.9M3.87 -1.89Q4.64 -.21 3.91 1.72',null,'#06132ae3',.39)
  fill(c,'M.73 -1.92Q.84 -.92 .89 -.48M3.94 -1.64Q4.13 -1.08 4.17 -.54',null,'#789bd69f',.09)
  fill(c,'M-.84 -.81L-.08 -.03L-.91 .99M1.47 -.98L3.42 -.63',null,bone,.17)
  fill(c,'M1.47 -.69L3.42 -.32',null,'#e34e48',.16)
  fill(c,'M1.8 -1.28 Q5.29 -.71 10.5 -.87 M-.67 .93 Q.15 1.22 2.02 1.36',null,'#a5bce742',.071)
  fill(c,'M2 -1.17 Q5.45 -.58 10.5 -.75',null,'#02072272',.087)
  c.restore()
}

export function arm(c,p,lead){
  const shoulder=lead?p.leadShoulder:p.trailShoulder
  const elbow=lead?p.leadElbow:p.trailElbow
  const wrist=lead?p.leadWrist:p.trailWrist
  c.save()
  c.lineJoin=c.lineCap='round'
  along(c,shoulder,elbow,p.mirror,upper,!lead,p.style)
  const fore=()=>along(c,elbow,wrist,p.mirror,forearm,!lead,p.style)
  const sleeve=()=>{
    // Ease the upper edge of the sleeve into the jersey yoke.
    const cap={x:shoulder.x+.18*(p.chest.x-shoulder.x),y:shoulder.y+.32,k:shoulder.k}
    along(c,cap,elbow,p.mirror,shortSleeve,!lead,p.style,cuffWave(p.tau+(lead?.018:0)))
  }
  if(wrist.z>elbow.z){fore();sleeve()}
  else {sleeve();fore()}
  c.restore()
}

function strap(c,h,l,bare,style){
  c.translate(h,0)
  fill(c,'M-1.68 -1.34 Q-1 -1.68 .58 -1.54 L1.2 -.36 L.6 1.51 Q-.51 1.67 -1.78 1.44 Q-1.41 .24 -1.68 -1.34Z',cylinder(c,1.52,leather,l),navy,.075)
  fill(c,'M-1.41 -1.47 Q-1.03 -.05 -1.45 1.47 L-.18 1.53 Q.22 -.06 -.17 -1.58Z',style.gear==='Royal'?cylinder(c,1.52,knit,l):style.kit.strap)
  fill(c,'M-1.21 -1.02 L-.43 -1.03 L-.17 .78 L-.97 .86Z',bone)
  fill(c,'M-1.02 -.72 L-.6 -.78 L-.37 .41 L-.8 .6Z',navy)
  fill(c,'M-1.32 -1.16 Q-1 -.14 -1.28 1.23',null,'#859cbd',.08)
}

export function hand(c,p,lead){
  const wrist=lead?p.leadWrist:p.trailWrist
  const end=lead?p.leadHand:p.trailHand
  const elbow=lead?p.leadElbow:p.trailElbow
  c.save()
  c.lineJoin=c.lineCap='round'
  along(c,elbow,wrist,p.mirror,strap,false,p.style)
  // Keep the leather seated on the forearm. The knuckles close over
  // the center of the handle instead of rotating like a flat decal on it.
  const angle=Math.atan2(wrist.y-elbow.y,wrist.x-elbow.x)
  const dx=end.x-wrist.x,dy=end.y-wrist.y
  const x=(dx*Math.cos(angle)+dy*Math.sin(angle))/wrist.k
  const y=(dy*Math.cos(angle)-dx*Math.sin(angle))/wrist.k
  c.translate(wrist.x,wrist.y)
  c.rotate(angle)
  c.scale(wrist.k,wrist.k)
  const light=.86*Math.cos(angle)-(p.mirror?-.51:.51)*Math.sin(angle)
  const hide=cylinder(c,1.65,leather,light)
  const palm=new Path2D()
  palm.moveTo(-.28,-1.34)
  palm.quadraticCurveTo(x*.53,y*.78-1.74,x+.38,y-1.58)
  palm.lineTo(x+.4,y+1.62)
  palm.quadraticCurveTo(x*.41,y*.69+1.56,-.26,1.36)
  palm.closePath()
  fill(c,palm,hide,navy,.08)
  c.save()
  c.clip(palm)
  contactShade(c,.48*x,.55*y+1.36,2.83,1.25,angle*.07,.55)
  fade(c,.62*x,.52*y-.81,1.78,'#ffffff90')
  c.restore()
  c.translate(x,y)
  if(lead)c.scale(1,-1)
  const white=cylinder(c,1.85,leather,lead?-light:light)
  fill(c,'M-1.21 -1.08 Q-.64 -1.9 .72 -1.7 Q1.54 -1.68 1.61 -.77 L1.64 .94 Q1.38 1.8 -.07 1.68 Q-1.15 1.63 -1.35 .65Z',white,navy,.08)
  // Overlapping finger pads, with a leather overlay across the knuckles.
  for(let i=0;i<4;i++){
    c.save()
    c.translate([.92,1.09,1.02,.78][i],-1.25+i*.8)
    c.rotate((i-1.4)*.13)
    fill(c,'M-.92 -.4 L.36 -.4 Q.87 -.4 .83 .1 Q.76 .4 .48 .4 L-.78 .4Z',cylinder(c,.43,leather,.9),'#29395c',.057)
    fill(c,'M.17 -.35 Q.09 -.04 .15 .3',null,'#697187',.059)
    fill(c,'M-.62 -.31L-.17 -.28M.27 -.27Q.52 -.27 .59 -.14',null,'#ffffffcc',.085)
    c.restore()
  }
  fill(c,'M-1.37 -1.27 Q.06 -1.47 .55 -1.12 Q.85 -.53 .62 .21 L.35 1.52 Q-.44 1.75 -1.22 1.27 Q-.84 .21 -1.37 -1.27Z',white)
  fill(c,'M-1.38 -.94 Q-.58 -1.36 .47 -1.09 Q-.38 -.92 -.91 -.63 L-.7 .47 L-.95 .19Z M-1.11 1.11 Q-.37 1.43 .38 .84 L.26 1.4 Q-.27 1.72 -1.24 1.34Z',p.style.kit.accent)
  fill(c,'M-1.1 -.5 Q-.32 -.45 .27 -.6 M-.89 .19 Q-.56 .17 .1 .07 M-.79 .83 Q-.42 .7 .17 .7',null,'#667392',.071)
  fill(c,'M-1 -.39Q-.39 -.23 .29 -.49M-.87 .29Q-.51 .32 .06 .17M-.71 .97Q-.29 .83 .15 .83',null,'#fffaf0c9',.115)
  fill(c,'M-.86 .16L-.21 -.11L.19 .02L-.21 .13L-.7 .36Z','#c53139')
  fill(c,'M-1.04 -1.27 Q-.56 -1.98 .27 -1.96 L1.28 -1.73 Q1.8 -1.53 1.6 -1.08 Q1.49 -.77 1.05 -.78 L.28 -.97 Q.03 -.46 -.61 -.49Z',white,'#26375d',.09)
  fill(c,'M-.85 -1.37 Q-.42 -1.73 .03 -1.57 L.51 -1.21 Q-.16 -1.27 -.41 -.88Z',navy)
  ellipse(c,.84,-1.63,.33,.074,bone,.18)
  c.restore()
}
