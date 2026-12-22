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
  const blue=gradient(c,...at(-light*1.12,1),...at(light*1.12,4),[
    [0,'#6e91c4'],[.045,'#537aba'],[.14,'#335ca1'],[.32,'#22488f'],
    [.57,'#16377a'],[.84,'#102559'],[.98,'#09183b'],[1,'#294072']])
  const body=curve(blue,'#101f3e',.11,
    -.30,-2.03, -.55,-1.62,-.96,-1.53,-1.02,.42,
    -1.12,3.05,-1,6.7,-.93,8.6, -.87,10.3,-.88,12.45,-1,13.93,
    -1.06,14.15,-.98,14.74,-1.04,15.42, -1.1,16.45,-1,17.1,-.96,18.32,
    -.38,18.53,.43,18.54,.96,18.32, 1,17.27,1.15,16.69,1.03,15.65,
    1.09,14.94,.93,13.62,.96,12.52, .89,9.74,1.02,7.15,1.07,5.34,
    1.14,3.93,1.09,1.36,1.01,.32, .91,-1.52,.55,-1.67,.29,-2.03,
    .07,-2.22,-.08,-2.19,-.30,-2.03)
  c.clip(body)
  c.strokeStyle='#ffcc8996'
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
    seam(0,3,18,'#04163961',.17)
    seam(-.028,3,18,'#9bbaf44c',.07)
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
    ink(digits,null,'#07163b',.5)
    ink(digits,null,'#da5148',.26)
    ink(digits,white)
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

  // Seam highlights and creases run across the stitched graphics as well
  // as the field of the jersey, bunching above the waistband.
  c.save()
  c.globalAlpha*=.74
  curve('#030a275c',null,0,-1,2.1,-.87,5.9,-.39,6.17,.18,5.7,-.34,6.6,-.79,6.64,-1,5.32)
  curve('#060e3359',null,0,1,3.3,.86,5.47,.71,7.3,.25,8.21,.82,7.41,.98,6.49,1.05,5.42)
  curve('#9ebbf94a',null,0,-1,6.4,-.81,7.43,-.55,8.5,.2,8.7,-.58,8.9,-.84,7.74,-1,6.4)
  curve('#060c2f55',null,0,-1,7.2,-.57,10.05,-.06,10.4,.46,10.08,-.05,11.36,-.83,10.4,-1,7.2)
  curve('#0913317f',null,0,1,8.7,.8,11.47,.26,11.83,-.51,12.88,.33,12.06,.79,12.54,.99,11.07)
  curve('#789ade4d',null,0,1,11.3,.73,12.84,.14,12.71,-.24,13.25,.41,13.12,.82,12.98,1,11.3)
  curve('#010b2c72',null,0,-1,11.12,-.8,12.85,-.63,13.44,.38,14.44,-.36,14.07,-.89,13.64,-1,12.76)
  curve('#050e3275',null,0,-1,13.18,-.84,14.72,-.25,15.8,.69,14.83,-.14,16.44,-.68,16.32,-1,14.26)
  curve('#8fb6ff5a',null,0,-1,14.82,-.57,16.52,-.33,16.83,.32,16.47,-.45,17.28,-.9,16.31,-1,14.82)
  curve('#02061891',null,0,1,14.54,.84,16.81,.39,17.24,-.61,17.25,.26,17.91,.88,17.51,1.02,16.7)
  c.restore()
  const shadow=gradient(c,...at(0,-1.7),...at(.08,2.5),[[0,'#020924c9'],[1,'#050c2700']])
  curve(shadow,null,0,-.56,-2.45,-.48,1.18,-.03,2.61,.77,2.58,.75,-1.63,.56,-1.98,.31,-2.36)
  c.restore()
}
