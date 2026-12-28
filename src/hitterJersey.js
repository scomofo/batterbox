import { clothWave } from './playerDynamics.js'
import {numberPath} from './jerseyDigits.js'
import { fold,contactShade,uniformDyes } from './canvasCloth.js'
// Catcher's camera. Jersey points are in inches on the projected body, with
// y=0 at the shoulder line and y=18 at the belt. Rotation of the pelvis lags
// or leads the chest, so a single flat transform would slide the numerals.
const clamp = (x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const mix = (a,b,t)=>a+(b-a)*t
const half = Math.PI/2

function gradient(c,x,y,x2,y2,colors){
  const g=c.createLinearGradient(x,y,x2,y2)
  for(const [at,color] of colors) g.addColorStop(at,color)
  return g
}


export function jersey(c,p){
  const {hip,chest,leadShoulder:lead,trailShoulder:trail,turn,mirror}=p
  const light=mirror?-1:1
  const hips=p.hips??turn
  const h=hip.y-chest.y
  const k=chest.k||1
  const dx=trail.x-lead.x
  const slope=clamp((trail.y-lead.y)*dx/(dx*dx+22*k*k),-.6,.6)
  const radius=(depth,breadth,yaw)=>Math.hypot(depth*Math.cos(yaw),breadth*Math.sin(yaw))
  const shoulders=radius(6.55,9.55,turn)*k*(1+p.style.mass)
  const belt=radius(5.5,6.7,hips)*(hip.k||1)
  const breath=p.breath??0
  const drag=clamp(hips-turn,-.58,.58)
  const lift=p.lift??0
  // Let the oblique pull travel from the sleeve to the tuck. Keep the
  // geometry of the belt and the neck fixed at the two ends.
  const lag=drag*(1-clamp((p.tau-.02)/.18))
  // The shoulders rise and fall independently while the hem stays tucked.
  const at=(u,y)=>{
    const v=clamp(y/18)
    const ribs=v*(1-v)*4
    const roll=clothWave(p.tau,y)*(.27+.73*u*u)
    const w=mix(shoulders,belt,v)+k*(ribs*(.19*breath+.23*lag*u)+.24*roll)
    const lateral=u*w
    const rise=k*(ribs*(.12*breath+(.38*lift-.71*lag)*u)+.28*roll*u)
    return [mix(chest.x,hip.x,v)+lateral,chest.y+y*h/18+lateral*slope*(1-v)-rise]
  }
  const along=(x,y,offset=0)=>{
    const a=mix(turn,hips,clamp(y/18)**1.6)+offset+x/8.55
    return at(Math.sin(clamp(a,-half,half)),y+.5*Math.cos(a))
  }
  function ink(path,fill,stroke,width=.1){
    if(fill){c.fillStyle=fill;c.fill(path,'evenodd')}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width*k;c.stroke(path)}
  }
  // A row of (x,y) pairs describes one continuous fabric curve. Groups of
  // three control points are cubic Beziers, remaining pairs form lines.
  function curve(fill,stroke,width,...points){
    const path=new Path2D()
    path.moveTo(...at(points[0],points[1]))
    let i=2
    for(;i+5<points.length;i+=6)
      path.bezierCurveTo(...at(points[i],points[i+1]),...at(points[i+2],points[i+3]),...at(points[i+4],points[i+5]))
    for(;i<points.length;i+=2)path.lineTo(...at(points[i],points[i+1]))
    ink(path,fill,stroke,width)
    return path
  }

  c.save()
  c.lineJoin=c.lineCap='round'
  // Keep the rim on the edge of the shirt when the upper body leans.
  const lean=(hip.x-chest.x)/Math.max(1,h)
  const edge=light*1.13*Math.max(shoulders,belt)/(1+lean*lean)
  const dye=uniformDyes(p.style)?.body??['#5980bb','#375ca7','#214895','#17377a','#0d2254','#0a173b','#4062a0']
  const fabric=gradient(c,chest.x-edge,chest.y+edge*lean,chest.x+edge,chest.y-edge*lean,[
    [0,p.night?'#b4d5ff':'#ffcf9b'],[.046,dye[0]],[.14,dye[1]],[.32,dye[2]],
    [.57,dye[3]],[.84,dye[4]],[.94,dye[5]],[1,dye[6]]])
  const body=curve(fabric,'#101f3e',.11,
    -.30,-2.03, -.55,-1.62,-.96,-1.53,-1.02,.42,
    -1.12,3.05,-1,6.7,-.93,8.6, -.87,10.3,-.88,12.45,-1,13.93,
    -1.06,14.15,-.98,14.74,-1.04,15.42, -1.1,16.45,-1,17.1,-.96,18.32,
    -.38,18.53,.43,18.54,.96,18.32, 1,17.27,1.15,16.69,1.03,15.65,
    1.09,14.94,.93,13.62,.96,12.52, .89,9.74,1.02,7.15,1.07,5.34,
    1.14,3.93,1.09,1.36,1.01,.32, .91,-1.52,.55,-1.67,.29,-2.03,
    .07,-2.22,-.08,-2.19,-.30,-2.03)
  c.clip(body)
  c.strokeStyle=p.night?'#bddfffaa':'#ffcc8996'
  c.lineWidth=.21*k
  c.stroke(body)
  const sky=gradient(c,...at(0,-2),...at(0,17),[[0,'#9cc4ff80'],[.23,'#5774b100'],[.68,'#081a480a'],[1,'#02092970']])
  ink(body,sky)
  for(const dir of [-1,1]){
    const d=dir*(1-.16*drag)
    curve('#0a195a59',null,0,.35*d,-2,.58*d,-.37,.9*d,2.38,d,4.9,1.17*d,-2)
    curve(null,'#08163fa6',.39,.35*d,-2,.58*d,-.37,.9*d,2.38,d,4.9)
    curve(null,'#e8f2ffbd',.16,.35*d,-2,.58*d,-.37,.9*d,2.38,d,4.9)
    curve(null,'#cc4d4bb8',.11,.39*d,-2,.62*d,-.37,.94*d,2.38,1.04*d,4.9)
  }
  // Fabric panels, side vent and front button placket rotate out of sight.
  function seam(offset,y0,y1,color,width){
    const line=new Path2D()
    for(let y=y0;y<=y1;y+=.5)line.lineTo(...along(0,y,offset))
    ink(line,null,color,width)
  }
  if(Math.abs(turn)<half){
    // Match the curved side gusset on the WebGL jersey atlas.
    const piping=(offset,width,color)=>{
      const line=new Path2D()
      for(let y=3;y<=18;y+=.5){
        const tuck=clamp((y-7)/11)
        line.lineTo(...along(0,y,offset-.084*tuck*tuck))
      }
      ink(line,null,color,width)
    }
    piping(-.02,.96,'#03123072')
    piping(-.096,.078,'#9bbaf450')
    piping(.044,.067,'#a5d0ff58')
    piping(-.045,.14,'#d1e8ff99')
    piping(-.011,.11,'#e95049cc')
    if(!p.fast){
      c.save()
      c.setLineDash([.17*k,.16*k])
      piping(.021,.078,'#bed4ed88')
      c.restore()
    }
  }
  if(turn<0){
    c.save()
    c.globalAlpha*=clamp(-turn*4)
    seam(half-.036,0,18,'#071235c9',.4)
    seam(half-.055,0,18,'#eeedf0',.1)
    seam(half-.03,0,18,'#d6474d',.095)
    for(let y=2.8;y<18;y+=3.1){
      const a=mix(turn,hips,y/18)
      if(a>=0)continue
      c.beginPath()
      c.ellipse(...along(0,y,half),Math.abs(Math.sin(a))*.15*k,.16*k,0,0,Math.PI*2)
      c.fillStyle='#f4eff1';c.fill()
    }
    const [x,y]=along(-3.6,5.1,half)
    c.save()
    c.translate(x,y)
    c.scale((mirror?-1:1)*k*clamp(Math.sin(.31-turn)),k)
    c.font='italic 900 3.1px Barlow, sans-serif'
    c.textAlign='center'
    c.fillStyle='#c84449'; c.fillText('BB',0,.16)
    c.fillStyle='#f4f5ef'; c.fillText('BB',0,0)
    c.restore()
    c.restore()
  }

  // Name and number move over the curved back. Counter-mirror only the
  // lettering on a left-handed hitter, retaining the same cloth shading.
  if(turn>-.53){
    c.save()
    c.globalAlpha*=clamp((turn+.53)*3)
    const sign=mirror?-1:1
    const back=(x,y)=>along(x*sign,y,-half)
    const digits=numberPath(p.style.jerseyNumber,(x,y)=>back((x-57.5)*.097,4.75+y*.0918))
    const white=gradient(c,...at(-light,4),...at(light,7),[[0,'#ffc283'],[.16,'#fff9ea'],[.48,'#f2f3ee'],[.76,'#c8d7e6'],[1,'#7991b4']])
    c.save()
    c.translate(.06*k,.18*k)
    ink(digits,'#050f24b5','#050f248a',.55)
    c.restore()
    ink(digits,null,'#07163b',.5)
    ink(digits,null,'#da5148',.26)
    ink(digits,white)
    if(!p.fast){
      c.save()
      c.setLineDash([.18*k,.11*k])
      ink(digits,null,'#6f332879',.072)
      c.restore()
    }
    for(const [i,letter] of [...'BATTERBOX'].entries()){
      const x=(i-4)*1.39,y=3.95-.023*x*x
      const [cx,cy]=back(x,y)
      const [lx,ly]=back(x-.5,y+.023*x)
      const [rx,ry]=back(x+.5,y-.023*x)
      if(Math.abs(rx-lx)<.08)continue
      const [bx,by]=back(x,y+1)
      c.save()
      c.transform(rx-lx,ry-ly,bx-cx,by-cy,cx,cy)
      c.font='700 2.3px "Barlow Condensed",sans-serif'
      c.textAlign='center'
      c.fillStyle='#091a44'; c.fillText(letter,0,.14)
      c.fillStyle='#fff3de'; c.fillText(letter,0,0)
      c.restore()
    }
    c.restore()
  }

  // Pull the folds with the shoulder and gather cloth over the rotating
  // belt. The edge light and valley cross the sewn numbers together.
  const pleat=(x,y,ax,ay,bx,by,r,weight)=>{
    fold(c,at(x,y),at(ax,ay+drag*ax),at(bx,by),k*r,weight*.78)
  }
  pleat(-1.12,2.24,-.96,6.65,.14,5.62,.81,.94)
  pleat(1.08,4.09,.88,6.62,.28,8.34,.97,.79)
  pleat(-1.11,6.73,-.49,10.13,.26,9.16,.8,.68)
  pleat(.98,8.07,.77,10.52-lift,.08,10.76,1.02,.81)
  pleat(-1.08,9.49,-.68,12.28,.29,12.84,1.24,.87)
  pleat(1.1,10.4,.59,12.77-lift,-.27,13.65,1.03,.88)
  pleat(-1.13,12.12,-.7,14.88,.78,14.17,1.27,1.03)
  pleat(-1.06,13.68,-.93,16.11,.33,15.95,.92,.83)
  pleat(1.07,13.1,.82,16.49,-.16,16.29,1.15,1.11)
  if(!p.fast){
    pleat(-1.04,4.4,-.72,7.6+lag,.09,8.16+lag,.77,.7)
    pleat(1.05,5.62,.74,8.94-lag,.04,10.54-lag,.63,.71)
    pleat(.1,16.62,.39,16.88,.26,18,.82,.73)
    pleat(-.72,18,-.93,16.12,-.35,15.84,.8,.91)
    pleat(1,8.08,.9,8.74,.58,8.69,.43,.64)
  }
  // A broad bank rakes across the shoulder facing the stands. Clip it
  // to the same fabric as the lettering, under the arm and collar shade.
  const [bx,by]=at(-.87*light,1.16)
  const bank=c.createRadialGradient(bx,by,0,bx,by,9*k)
  bank.addColorStop(0,p.night?'#b1ddff4c':'#ffe0a650')
  bank.addColorStop(.64,p.night?'#759df811':'#ffc78212')
  bank.addColorStop(1,'#f8faff00')
  ink(body,bank)
  // Move the shadow over the shirt as the foreground arm comes up.
  const shoulder=turn>half?lead:trail
  const elbow=turn>half?p.leadElbow:p.trailElbow
  const dxArm=elbow.x-shoulder.x,dyArm=elbow.y-shoulder.y
  const reach=Math.hypot(dxArm,dyArm)
  contactShade(c,shoulder.x+.42*dxArm,shoulder.y+.42*dyArm+1.43*k,
    4.43*k+.52*reach,4.93*k,Math.atan2(dyArm,dxArm),.59)
  contactShade(c,...at(0,17.97),belt*1.58,2.06*k,0,.64)
  const shadow=gradient(c,...at(0,-1.7),...at(.08,2.5),[[0,'#020924c9'],[1,'#050c2700']])
  curve(shadow,null,0,-.56,-2.45,-.48,1.18,-.03,2.61,.77,2.58,.75,-1.63,.56,-1.98,.31,-2.36)
  c.restore()
}
