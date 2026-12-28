import { fold,contactShade } from './canvasCloth.js'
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

// Stitched athletic digits. Each vertex is wrapped around the shirt before
// drawing, including the hole in the four.
const two=[[-5.35,7],[-5.35,5.75],[-4.4,4.75],[-1.25,4.75],[-.38,5.62],[-.38,8.35],
  [-3.79,11.6],[-3.79,12.46],[-1.92,12.46],[-1.92,11.5],[-.38,11.5],[-.38,13.93],
  [-5.35,13.93],[-5.35,11.02],[-1.98,7.8],[-1.98,6.26],[-3.76,6.26],[-3.76,7]]
const four=[[3.35,4.75],[5.05,4.75],[5.05,10.65],[5.76,10.65],[5.76,12.05],[5.05,12.05],
  [5.05,13.93],[3.36,13.93],[3.36,12.05],[.4,12.05],[.4,10.4]]
const counter=[[3.36,7.72],[1.92,10.65],[3.36,10.65]]

export function jersey(c,p){
  const {hip,chest,leadShoulder:lead,trailShoulder:trail,turn,mirror}=p
  const light=mirror?-1:1
  const hips=p.hips??turn
  const h=hip.y-chest.y
  const k=chest.k||1
  const dx=trail.x-lead.x
  const slope=clamp((trail.y-lead.y)*dx/(dx*dx+22*k*k),-.6,.6)
  const radius=(depth,breadth,yaw)=>Math.hypot(depth*Math.cos(yaw),breadth*Math.sin(yaw))
  const shoulders=radius(6.55,9.55,turn)*k
  const belt=radius(5.5,6.7,hips)*(hip.k||1)
  // The shoulders rise and fall independently while the hem stays tucked.
  const at=(u,y)=>{
    const v=clamp(y/18)
    const w=mix(shoulders,belt,v)
    const lateral=u*w
    return [mix(chest.x,hip.x,v)+lateral,chest.y+y*h/18+lateral*slope*(1-v)]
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
  const blue=gradient(c,chest.x-edge,chest.y+edge*lean,chest.x+edge,chest.y-edge*lean,[
    [0,p.night?'#b4d5ff':'#ffcf9b'],[.046,'#5980bb'],[.14,'#375ca7'],[.32,'#214895'],
    [.57,'#17377a'],[.84,'#0d2254'],[.94,'#0a173b'],[1,'#4062a0']])
  const body=curve(blue,'#101f3e',.11,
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
    const digits=new Path2D()
    for(const polygon of [two,four,counter]){
      digits.moveTo(...back(...polygon[0]))
      for(let i=1;i<polygon.length;i++)digits.lineTo(...back(...polygon[i]))
      digits.closePath()
    }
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
  const drag=clamp(hips-turn,-.58,.58)
  const lift=p.lift??0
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
    pleat(.1,16.62,.39,16.88,.26,18,.82,.73)
    pleat(-.72,18,-.93,16.12,-.35,15.84,.8,.91)
    pleat(1,8.08,.9,8.74,.58,8.69,.43,.64)
  }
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
