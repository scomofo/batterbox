import { ZONE } from './physics.js'
import { drawPitcher, releasePoint } from './pitcher.js'
import baseball from './baseball.svg'

const ball = new Image()
ball.src = baseball
const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b,n))
const mix = (a,b,t) => a+(b-a)*t
const lime = '#c2ff32'

/** Bake the bat just once. The growth rings follow the taper of the wood. */
function makeBat() {
  const bat = document.createElement('canvas')
  bat.width = 280
  bat.height = 2600
  const c = bat.getContext('2d')
  let seed = 646
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
  const across = (width=260) => c.createLinearGradient(140-width/2,0,140+width/2,0)
  const wood = across()
  for (const [off,color] of [[0,'#6a3f27'],[.025,'#a4663c'],[.115,'#d58d55'],[.245,'#f5bd80'],[.38,'#fdd39a'],[.54,'#edb778'],[.72,'#bf804c'],[.91,'#754332'],[.99,'#4c2d22'],[1,'#eca964']]) wood.addColorStop(off,color)
  c.beginPath()
  c.moveTo(10,72)
  c.bezierCurveTo(10,20,46,4,140,4)
  c.bezierCurveTo(234,4,270,20,270,72)
  c.bezierCurveTo(268,590,262,742,235,951)
  c.bezierCurveTo(202,1200,180,1470,180,2110)
  c.lineTo(180,2580)
  c.lineTo(100,2580)
  c.lineTo(100,2110)
  c.bezierCurveTo(100,1470,78,1200,45,951)
  c.bezierCurveTo(18,742,12,590,10,72)
  c.closePath()
  c.clip()
  c.fillStyle = wood
  c.fillRect(0,0,280,2600)
  for(let i=0;i<930;i++){
    const x = rand()*275
    const y = -440+rand()*2400
    const h = 120+rand()*730
    const drift = Math.sin(3*x/280) * 8 + Math.sin(y/300)*14
    c.lineWidth = rand()**4*4+.3
    c.strokeStyle = rand()<.66 ? 'rgba(100,42,15,'+(rand()*.16)+')' : 'rgba(255,228,164,'+(rand()*.21)+')'
    c.beginPath()
    c.moveTo(x,y)
    c.bezierCurveTo(x+drift,y+h*.4,x+drift*1.3,y+h*.82,x+drift*.92,y+h)
    c.stroke()
  }
  // Curved grain, knots and tiny open pores
  for(let i=0;i<36;i++){
    const x=rand()*300,y=rand()*1400
    for(let j=1;j<7;j++){
      c.strokeStyle='rgba(106,51,26,'+rand()*.16+')'
      c.lineWidth=1+rand()*2.5
      c.beginPath()
      c.moveTo(x-3*j,y+j*90)
      c.bezierCurveTo(x-j*3,y-j*40,x+j*3,y-j*40,x+j*2,y+j*90)
      c.stroke()
    }
  }
  for(let i=0;i<18000;i++){
    c.fillStyle='rgba(55,19,13,'+rand()*.14+')'
    c.fillRect(rand()*280,rand()*2000,.5+rand()*2,rand()*5)
  }
  // End bevel and a dark ink foil stamp on the barrel
  const edge=c.createLinearGradient(0,0,0,66)
  edge.addColorStop(0,'#73442b')
  edge.addColorStop(.19,'#ffc983')
  edge.addColorStop(.4,'#ffe5b7ab')
  edge.addColorStop(1,'#e2935500')
  c.fillStyle=edge
  c.fillRect(0,0,280,81)
  c.beginPath()
  c.ellipse(140,24,97,17,0,0,Math.PI*2)
  c.fillStyle='#efbb79'
  c.fill()
  c.beginPath()
  c.ellipse(140,23,66,11,0,0,Math.PI*2)
  c.fillStyle='#6c412a'
  c.fill()
  c.strokeStyle='#ffe7b7'
  c.lineWidth=3
  c.stroke()
  c.fillStyle='#251b18'
  function stripe(y,h){
    c.beginPath()
    c.moveTo(0,y)
    c.quadraticCurveTo(140,y-26,280,y)
    c.lineTo(280,y+h)
    c.quadraticCurveTo(140,y+h-26,0,y+h)
    c.fill()
  }
  stripe(835,7)
  stripe(852,25)
  stripe(888,7)
  c.save()
  c.translate(137,467)
  c.rotate(-Math.PI/2)
  c.textAlign='center'
  c.font='italic 900 82px Barlow, sans-serif'
  c.fillText('BATTERBOX',0,23,456)
  c.font='700 26px Barlow, sans-serif'
  c.letterSpacing='6px'
  c.fillText('PRO MAPLE  •  33',0,62)
  c.restore()
  const gloss=across()
  for(const [off,a] of [[0,.3],[.04,.12],[.11,0],[.21,.03],[.24,.16],[.3,.03],[.4,0],[.53,.04],[.64,.12],[.72,.07],[.84,0],[.96,.13],[1,.85]])gloss.addColorStop(off,'rgba(255,249,223,'+a+')')
  c.fillStyle=gloss
  c.fillRect(0,0,280,2060)
  for(let y=100;y<1900;y++){
    const t=clamp((y-350)/1280)
    const width=260-174*t*t*(3-2*t)
    const shade=across(width)
    shade.addColorStop(0,'#91552e75')
    shade.addColorStop(.07,'#ffca7e7f')
    shade.addColorStop(.21,'#ffedb181')
    shade.addColorStop(.32,'#ffebb21a')
    shade.addColorStop(.5,'#ffa75800')
    shade.addColorStop(.77,'#642f132e')
    shade.addColorStop(.97,'#200d0ca0')
    shade.addColorStop(1,'#ffc58e8a')
    c.fillStyle=shade
    c.globalAlpha=clamp((y-100)/120)
    c.fillRect(0,y,280,1)
  }
  c.globalAlpha=1
  const grip=across(88)
  grip.addColorStop(0,'#131413')
  grip.addColorStop(.32,'#484744')
  grip.addColorStop(1,'#080b10')
  c.fillStyle=grip
  c.fillRect(0,1850,280,750)
  for(let i=1860;i<2570;i+=42){
    c.strokeStyle='#1114'
    c.lineWidth=6
    c.beginPath()
    c.moveTo(75,i)
    c.lineTo(210,i+35)
    c.stroke()
  }
  return bat
}

// Two batting gloves wrap the handle. Anchor the forearms off the batter's
// side of the screen so the hands stay attached throughout the follow-through.
function grip(c,pose,w,h,side,front) {
  const {x,y,len,a}=pose
  const s=len/1060
  for(const upper of [false,true]){
    const d=(upper?118:16)*s
    const px=x+Math.sin(a)*d,py=y-Math.cos(a)*d
    if(py>h+len*.15)continue
    c.save()
    c.translate(px,py)
    if(!front){
      const dx=side<0?-px-w*.07:w-px+w*.07
      const dy=h-py+(upper?0:h*.26)
      const long=Math.hypot(dx,dy)
      c.rotate(Math.atan2(dy,dx))
      const sleeve=c.createLinearGradient(0,-52*s,0,58*s)
      for(const [k,color] of [[0,'#11192d'],[.25,'#293956'],[.68,'#111c2e'],[1,'#090e1d']])sleeve.addColorStop(k,color)
      c.fillStyle=sleeve
      c.beginPath()
      c.moveTo(0,-38*s);c.lineTo(long,-76*s);c.lineTo(long,76*s);c.lineTo(0,36*s)
      c.fill()
      c.fillStyle='#d0d5dc'
      c.fillRect(s*32,-41*s,34*s,82*s)
      c.fillStyle='#161f31'
      c.fillRect(s*42,-41*s,8*s,82*s)
    }else{
      c.rotate(a)
      c.scale(side<0?s:-s,s)
      const palm=c.createLinearGradient(-48,0,30,0)
      for(const [k,color] of [[0,'#354565'],[.37,'#647596'],[.76,'#263551'],[1,'#111627']])palm.addColorStop(k,color)
      c.beginPath()
      c.roundRect(-55,-51,90,102,28)
      c.fillStyle='#121b30';c.fill()
      c.fillStyle=palm
      for(let j=0;j<4;j++){
        c.beginPath()
        c.roundRect(-25,-49+24*j,60-j,23,10)
        c.fill()
        c.strokeStyle='#6e7a9055';c.lineWidth=2;c.stroke()
      }
      c.rotate(-.44)
      c.fillStyle=palm
      c.beginPath()
      c.roundRect(-42,-39,66,29,14)
      c.fill()
      c.strokeStyle='#111a35aa';c.stroke()
    }
    c.restore()
  }
}

export class Scene {
  constructor(canvas) {
    this.canvas=canvas
    this.ctx=canvas.getContext('2d')
    this.bat=makeBat()
    document.fonts.ready.then(()=>this.bat=makeBat())
    new ResizeObserver(()=>this.resize()).observe(canvas)
    this.resize()
  }
  resize() {
    const {width:w,height:h}=this.canvas.getBoundingClientRect()
    const dpi=clamp(devicePixelRatio,1,2)
    this.canvas.width=Math.round(w*dpi)
    this.canvas.height=Math.round(h*dpi)
    this.ctx.setTransform(dpi,0,0,dpi,0,0)
    this.w=w
    this.h=h
    // Keep the rubber at 55% of the park image on all screens.
    const portrait = w/h < .95
    this.ground=h*(portrait?.458:.552)
    this.ph=Math.min(h*.16,w*.285)
    this.center={x:w/2,y:h*(portrait?.545:.653)}
    this.scale=Math.min(h*(portrait?.0094:.0103),w*.018)
  }
  fromScreen(x,y) {
    return {x:(x-this.center.x)/this.scale,y:(this.center.y-y)/this.scale}
  }
  plate(x,y) {
    return {x:this.center.x+x*this.scale,y:this.center.y-y*this.scale}
  }
  // Compress distant field depth and high flies into the fixed park view.
  outfield(p,pitch) {
    const a=this.plate(pitch.target.x,pitch.target.y)
    const d=Math.hypot(p.x-pitch.target.x,p.z*12)/12
    const height=(p.y-pitch.target.y)/12
    const k=d/(d+28)
    const scale=this.h*.415/(d+21)
    return {
      x:mix(a.x,this.w/2,k)+(p.x-pitch.target.x)*scale/12,
      y:mix(a.y,this.ground-this.h*.053,k)-this.h*.34*Math.tanh(height*scale/(this.h*.34)),
      r:mix(this.scale*1.5,2.4,clamp(d/(d+8)))
    }
  }
  // Perspective anchored at the pitcher's fingertips and the near strike plane.
  project(p,pitch) {
    const {ground,w,center,scale}=this
    const ph=this.ph*pitch.stature
    const off=releasePoint(pitch.hand==='L',pitch.armSlot)
    const start=pitch.release
    const far=this.ph/72
    const t=p.z/start.z
    const size=scale/Math.max(.44,1+(scale/far-1)*t)
    const mixDepth=t*size/far
    return {
      x:w/2 + p.x*size + mixDepth*(off.x*ph - start.x*far),
      y:center.y - p.y*size + mixDepth*(ground+off.y*ph - center.y + start.y*far),
      r:Math.max(3.1,1.49*size + 1.2*clamp(mixDepth))
    }
  }
  zone(aim,showZone,tilt,showReticle) {
    const {ctx:c,center,scale}=this
    const w=ZONE.width*scale,h=ZONE.height*scale
    c.save()
    if(showZone){
      c.translate(center.x-w/2,center.y-h/2)
      c.shadowColor='#0b1d32ab'
      c.shadowBlur=2
      c.strokeStyle='#ffffffd0'
      c.lineWidth=1.6
      c.fillStyle='#ffffff09'
      c.fillRect(0,0,w,h)
      c.strokeRect(0,0,w,h)
      c.lineWidth=1
      c.strokeStyle='#ffffff7e'
      for(let i=1;i<3;i++){
        c.beginPath()
        c.moveTo(i*w/3,0);c.lineTo(i*w/3,h)
        c.moveTo(0,i*h/3);c.lineTo(w,i*h/3)
        c.stroke()
      }
      c.strokeStyle='white'
      c.lineWidth=3.5
      c.lineJoin='round'
      for(const x of [0,w]) for(const y of [0,h]){
        c.beginPath()
        c.moveTo(x,y+(y===0?1:-1)*w*.095)
        c.lineTo(x,y)
        c.lineTo(x+(x===0?1:-1)*w*.095,y)
        c.stroke()
      }
    }
    c.restore()
    if(!showReticle) return
    c.save()
    const a=this.plate(aim.x,aim.y)
    c.translate(a.x,a.y)
    c.rotate(tilt)
    const s=clamp(scale/8, .7, 1.6)
    c.scale(s,s)
    c.strokeStyle=lime
    c.lineWidth=3.5
    c.shadowColor='#121b0ee6'
    c.shadowBlur=4
    c.lineCap='round'
    for(let sign of [-1,1]){
      c.beginPath()
      c.moveTo(sign*18,-10)
      c.bezierCurveTo(sign*39,-7,sign*39,7,sign*18,10)
      c.stroke()
    }
    c.fillStyle=lime
    for(const x of [-9,0,9]){
      c.beginPath();c.arc(x,0,x===0?3.6:1.45,0,Math.PI*2);c.fill()
    }
    c.restore()
  }
  drawBall(pos,spin,marker=false) {
    const c=this.ctx
    c.save()
    c.translate(pos.x,pos.y)
    c.rotate(spin)
    const r=pos.r
    c.shadowColor='#0b0e15ce'
    c.shadowBlur=marker?5:2
    if(ball.naturalWidth) c.drawImage(ball,-r,-r,2*r,2*r)
    else { c.fillStyle='#fff'; c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.fill() }
    c.restore()
  }
  batPose(game,now) {
    const {w,h}=this
    const {swing,t,settings}=game
    const side=settings.batter==='R'?-1:1
    const idle=!game.live||t<-0.45
    const bob=idle?Math.sin(now*.0022)*.004:0
    const portrait=w/h<.95
    const height=portrait?Math.min(h*.79,w*1.78):h*.963
    const spread=portrait?w*.59:Math.min(w*.433,height*1.07)
    const readyX=w/2+side*spread
    const readyY=portrait?h*.94:this.center.y+height*.51
    const angle=-side*(Math.min(.35,(spread-w*.21)/height)+bob)
    const rest={x:readyX, y:readyY, a:angle,len:height}
    if(!swing) return rest
    const delta=t-swing.time
    if(delta<-.12||delta>.49) return rest
    const barrel=this.plate(swing.x,swing.y)
    const reach=Math.min(w*.315,height*.594)
    const incline=(swing.attack??8)*Math.PI/180
    const out={x:barrel.x+reach*side*Math.cos(incline), y:barrel.y+Math.sin(incline)*reach, a:-side*(Math.PI/2-incline),len:reach*1.25}
    if(delta<=0){
      const v=clamp(1+delta/.12)**2
      return {x:mix(readyX,out.x,v),y:mix(readyY,out.y,v),a:mix(angle,out.a,v),len:mix(height,out.len,v)}
    }
    if(delta<.28){
      const v=1-(1-delta/.28)**2
      return {x:out.x-side*v*reach*1.32,y:out.y-h*v*(.12+Math.sin(incline)*.65),a:out.a+side*1.13*v,len:out.len*(1+v*.19),alpha:clamp(3-4*v)}
    }
    const v=clamp((delta-.28)/.21)
    return {x:readyX+side*.35*w*(1-v)**2, y:readyY,a:angle,len:height,alpha:v}
  }
  render(game,now) {
    const {w,h,ctx:c}=this
    const {pitch,pitchOptions,t,swing,result,settings,aim}=game
    c.clearRect(0,0,w,h)
    const active=pitch||pitchOptions
    drawPitcher(c,w/2,this.ground,this.ph*active.stature,pitch?t:-1,active.hand==='L',active.armSlot)
    const hitTime=result?.contact?t-pitch.duration:-1
    const flightDuration=result?.contact?Math.min(1.65,result.flightTime):0
    const follow=hitTime>=0 && hitTime<flightDuration
    const track=swing&&settings.mode==='Simple'?clamp((t-swing.time+.12)/.12):0
    const reticle=track?{x:mix(0,swing.x,track),y:mix(0,swing.y,track)}:aim
    const tilt=settings.mode==='Hard'?(settings.batter==='R'?-1:1)*(swing?(swing.attack-8)/27:game.path)*.47:0
    this.zone(reticle,settings.zone&&!follow,tilt,settings.aim&&!follow)
    if(pitch && t>=0){
      const spin=t*pitch.rpm*.10472
      if(!result && t<pitch.duration+.044){
        const pt=this.project(pitch.position(t),pitch)
        if(settings.trail) {
          c.save()
          for(let i=10;i>0;i--){
            const prev=this.project(pitch.position(Math.max(0,t-i*.005)),pitch)
            c.fillStyle='rgba(255,247,207,'+(.11-i*.01)+')'
            c.beginPath();c.arc(prev.x,prev.y,prev.r*.95,0,Math.PI*2);c.fill()
          }
          c.restore()
        }
        this.drawBall(pt,spin)
      }
      if(follow) {
        const progress=hitTime/flightDuration
        const pointAt=v=>this.outfield(result.flight(Math.max(0,v)*result.flightTime),pitch)
        c.save()
        c.lineCap='round'
        const trail=Math.min(progress,.25)
        let prev=pointAt(progress-trail)
        c.strokeStyle=lime
        for(let j=1;j<=24;j++){
          const point=pointAt(progress-trail+trail*j/24)
          c.beginPath()
          c.moveTo(prev.x,prev.y);c.lineTo(point.x,point.y)
          c.globalAlpha=j/30
          c.lineWidth=1+j/17
          c.stroke()
          prev=point
        }
        c.restore()
        this.drawBall(prev,spin)
      } else if(result && settings.zone) {
        this.drawBall({...this.plate(pitch.target.x,pitch.target.y),r:Math.max(8,this.scale*1.46)},0,true)
      }
    }
    if(settings.bat) {
      const pose=this.batPose(game,now)
      const {x,y,a,len,alpha}=pose
      const side=settings.batter==='R'?-1:1
      c.save()
      c.globalAlpha=alpha??1
      grip(c,pose,w,h,side,false)
      c.save()
      c.translate(x,y)
      c.rotate(a)
      const width=len*(w/h<.95?.083:.116)
      c.drawImage(this.bat,-width/2,-len,width,len)
      c.restore()
      grip(c,pose,w,h,side,true)
      c.restore()
    }
  }
}
