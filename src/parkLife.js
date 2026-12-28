import { drawOutfielder } from './outfielder.js'

// Shared by the plate view and the two elevated cameras. Coordinates
// along each rail, its depth and height above the apron are in feet.
export const parkColors={
  Harbor:['#133946','#19b69a','#ffda82'],
  Canyon:['#34223b','#e17246','#ffcd72'],
  Toronto:['#14304a','#2c8ce0','#87d4ff'],
  Classic:['#133248','#218d87','#c2f84f'],
}
const white='#f4efdd',navy='#0f1c32',red='#c34739'
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
const mix=(a,b,t)=>a+(b-a)*t

// These are exhibition tosses. Each side has its own rhythm, derived
// from the camera clock so a seek or dropped frame never advances it.
export function warmup(clock,side){
  const t=(clock+(side<0?2.78:1.43))%4.16-1.7
  const lift=ease((t+1.13)/.49)*(1-ease((t+.58)/.44))
  const receive=ease((t-.16)/.26)*(1-ease((t-.48)/.58))
  const lean=ease((t+.32)/.4)*(1-ease((t-.26)/.74))
  return {t,lift,receive,lean}
}

// Both structures lie beyond the foul lines, between the chalk and
// the warning track. Keep the 60½ foot lane parallel to the baseline.
export function railPoint(side,pen,u,v,height=0){
  const x=(pen?188:89)+(u+v)*Math.SQRT1_2
  const z=(pen?132:39)+(u-v)*Math.SQRT1_2
  return [side*x,z,height]
}

function stripe(c,a,b,color,weight){
  c.beginPath()
  c.moveTo(a.x,a.y);c.lineTo(b.x,b.y)
  c.strokeStyle=color;c.lineWidth=weight;c.stroke()
}
function painter(c,point){
  function panel(color,...corners){
    c.beginPath()
    for(const corner of corners){
      const p=point(...corner)
      c.lineTo(p.x,p.y)
    }
    c.fillStyle=color;c.fill()
  }
  function line(color,width,...corners){
    const a=point(...corners[0])
    c.beginPath()
    c.moveTo(a.x,a.y)
    for(let i=1;i<corners.length;i++){
      const b=point(...corners[i])
      c.lineTo(b.x,b.y)
    }
    c.strokeStyle=color;c.lineWidth=Math.max(.5,width*a.k);c.stroke()
  }
  return {panel,line}
}

// A crouched catcher, and the reserves leaning against the dugout rail.
// Work in local feet so a single silhouette also reads at 12 px tall.
function reserve(c,p,side,id,clock,catcher=false,receive=0){
  const {x,y,k}=p
  const breath=Math.sin(clock*2.56+id*7.42)
  const lean=catcher?.46-.27*receive:.25+.26*breath
  const hips=catcher?1.25:2.82
  const shoulder=hips+(catcher?1.44:1.73)+.08*breath
  const skin=['#c6845b','#874e36','#dfab7c'][id%3]
  const jersey=catcher?navy:id%3===0?'#255390':white
  c.save()
  c.translate(x,y);c.scale(side*k,k)
  c.lineCap='round'
  const stroke=(a,b,d,e,w,ink)=>stripe(c,{x:a,y:-b},{x:d,y:-e},ink,w)
  for(const s of [-1,1]){
    const knee=catcher?s*.98+.38:s*.46
    stroke(0,hips,knee,1.38,.58,'#acbcd3')
    stroke(knee,1.38,s*.64,.18,.45,catcher?navy:'#8898b7')
    stroke(s*.64,.18,s*.64+.37,.18,.32,navy)
  }
  stroke(0,hips,lean,shoulder,1.32,jersey)
  stroke(0,hips-.16,.22,hips-.16,.54,navy)
  const head=lean+.27
  stroke(lean,shoulder,head,shoulder+.64,.72,skin)
  stroke(head-.06,shoulder+.9,head+.04,shoulder+.89,.77,navy)
  stroke(head,shoulder+.81,head+.72,shoulder+.75,.2,id%3?navy:red)
  if(catcher){
    stroke(head+.12,shoulder+.73,head+.32,shoulder+.28,.48,'#324763')
    stroke(lean,shoulder,.62,shoulder-.92,.47,'#536e9b')
    const reach=1.56+.68*receive
    stroke(.62,shoulder-.92,reach,2.77+.54*receive,.36,skin)
    stroke(reach,2.68+.54*receive,reach+.16,3.03+.54*receive,.78,'#9c5327')
  }else{
    // One pair clap above the rail, the others shift their elbows.
    const clap=id%4===1?.5+.5*Math.sin(8*clock+id):0
    for(const d of [-1,1]){
      const elbow=lean+d*.82
      stroke(lean+d*.37,shoulder,elbow,3.36,.5,jersey)
      stroke(elbow,3.36,lean+d*mix(.65,.1,clap),3.52+1.1*clap,.33,skin)
    }
  }
  c.restore()
}

const scuff=Array.from({length:16},(_,i)=>[4.5*Math.cos(i*Math.PI/8),4*Math.sin(i*Math.PI/8)])
function bullpen(c,point,side,clock,colors,night,fast,behind=false){
  const [wall,ribbon,accent]=colors
  const {panel,line}=painter(c,point)
  const {t,lift,receive,lean}=warmup(clock,side)
  // Tamped clay, two scuffed mounds and a recessed row of lights.
  panel('#101d29',[-38,-8],[38,-8],[38,8],[-38,8])
  panel(night?'#97513a':'#b57247',[-37,-7],[37,-7],[37,7],[-37,7])
  for(const x of [-30.25,30.25]){
    panel('#db976392',...scuff.map(([d,v])=>[x+d,v]))
    line('#f2dfbf',.66,[x,-1],[x,1])
  }
  // From behind, look through an open safety fence. From the plate the
  // suite fascia directly behind that fence forms the backdrop.
  if(!behind){
    panel('#132539',[-38,8],[38,8],[38,8,9],[-38,8,9])
    panel(wall,[-38,8,1],[38,8,1],[38,8,6],[-38,8,6])
    line(ribbon,1.3,[-38,8,9],[38,8,9])
    line(accent,.28,[-38,8,9.66],[38,8,9.66])
    for(let i=-34;i<38;i+=9){
      line('#0c1c30',.33,[i,8],[i,8,9])
      if(!fast)line('#fff1be',.33,[i-1.6,8,7.45],[i+1.6,8,7.45])
    }
    line('#98502f',.65,[-17,5,1.65],[17,5,1.65])
    if(!fast)for(const x of [-16,-12,10,14])reserve(c,point(x,5),-side,x+17,clock)
  }
  function barrier(v){
    panel('#071b335e',[-38,v],[38,v],[38,v,2.9],[-38,v,2.9])
    line(v>0?ribbon:wall,.69,[-38,v,2.9],[38,v,2.9])
    line('#7eaaca',.16,[-38,v,3.2],[38,v,3.2])
    for(let x=-38;x<=38;x+=9.5)line(wall,.28,[x,v],[x,v,3])
  }
  if(behind)barrier(-8)
  const pitch=point(-30.25+lean*1.45,0),catcher=point(30.25,0)
  const direction=pitch.x<catcher.x?1:-1
  drawOutfielder(c,{...pitch,scale:pitch.k,side:direction,night,throwing:t,lift})
  reserve(c,catcher,-direction,3,clock,true,receive)
  // Padded barrier in front of the live bullpen. No second ball in the
  // pitch lane or projected over a replay's active ball and flight trail.
  barrier(behind?8:-8)
}

export function plateBullpens(c,park,clock,night,fast){
  for(const side of [-1,1]){
    // Pan with the outfield wall. Leave five feet of padding between
    // the end of each bullpen and the adjacent aisle.
    const point=(u,v,h=0)=>({
      x:836+side*(633+u*2.49),y:443-.017*u-.31*v-2.56*h,k:2.54,
    })
    bullpen(c,point,side,clock,parkColors[park],night,fast)
  }
}

function dugout(c,point,behind,clock,colors,fast){
  const [wall,ribbon,accent]=colors
  const {panel,line}=painter(c,point)
  panel('#182737',[-49,-8],[49,-8],[49,13],[-49,13])
  line('#9c6448',1.4,[-46,5,1.6],[46,5,1.6])
  // Rear overhang leaves an open aisle to the railing.
  function roof(){
    for(const x of [-48,-24,0,24,48])line(wall,.52,[x,7],[x,7,5])
    if(!behind)panel('#0b1625',[-49,13],[49,13],[49,13,5],[-49,13,5])
    panel(wall,[-49,13,5],[49,13,5],[49,7,5],[-49,7,5])
    const edge=behind?13:7
    line(ribbon,1.2,[-49,edge,4.48],[49,edge,4.48])
    line(accent,.22,[-49,edge,5.1],[49,edge,5.1])
    if(behind)panel('#0b1625',[-49,13],[49,13],[49,13,3.9],[-49,13,3.9])
  }
  function barrier(){
    panel('#08193399',[-49,-7],[49,-7],[49,-7,3],[-49,-7,3])
    for(let i=-48;i<=48;i+=8)line(wall,.36,[i,-7],[i,-7,3])
    line(ribbon,.63,[-49,-7,3.2],[49,-7,3.2])
    line('#c2deea',.16,[-49,-7,3.52],[49,-7,3.52])
  }
  if(behind)barrier()
  else roof()
  for(const x of [-36,33]){
    line('#ee7129',2.12,[x,-.4,1],[x,-.4,3])
    line(white,.53,[x-1,-.4,3.2],[x+1,-.4,3.2])
  }
  if(!fast)for(let i=0;i<7;i++){
    const x=-46+i*.59
    line('#ddaa6c',.32,[x,-2,0],[x+.41,-2,2.75+.1*(i%3)])
  }
  const athletes=[-39,-31,-27,-19,-9,-4,5,12,17,24,33,39]
  const direction=point(-1,-5).x<point(1,-5).x?1:-1
  for(let i=0;i<athletes.length;i+=fast?2:1){
    const x=athletes[i]
    reserve(c,point(x,-5-.5*(i%3)),i%3?direction:-direction,i,clock)
  }
  if(behind)roof()
  else barrier()
}

export function sidelines(c,w,h,lens,park,clock,night,fast){
  const colors=parkColors[park]??parkColors.Classic
  for(const side of [-1,1])for(const pen of [false,true]){
    const point=(u,v,height)=>lens.project(...railPoint(side,pen,u,v,height))
    // Bound all four corners at ground and roof level before projecting
    // the players. The sideline camera can look away from its own rail.
    const box=[]
    for(const u of [-50,50])for(const v of [-10,14])box.push(point(u,v),point(u,v,11))
    if(box.some(p=>p.d<5)||box.every(p=>p.x<0)||box.every(p=>p.x>w)||
      box.every(p=>p.y<0)||box.every(p=>p.y>h))continue
    const behind=side*lens.origin.x-lens.origin.z>(pen?56:50)
    if(pen)bullpen(c,point,side,clock,colors,night,fast,behind)
    else dugout(c,point,behind,clock,colors,fast)
  }
}
