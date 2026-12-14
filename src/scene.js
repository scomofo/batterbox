import { ZONE } from './physics.js'
import { drawPitcher, releasePoint } from './pitcher.js'
import { makeBat } from './maple.js'
import { drawBaseball } from './ball.js'

const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b,n))
const mix = (a,b,t) => a+(b-a)*t
const lime = '#c2ff32'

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
      const sleeve=c.createLinearGradient(0,-60*s,0,66*s)
      for(const [k,color] of [[0,'#101b31'],[.2,'#445373'],[.47,'#1d2d46'],[.76,'#121d31'],[1,'#060c19']])sleeve.addColorStop(k,color)
      c.fillStyle=sleeve
      c.beginPath()
      c.moveTo(0,-38*s)
      c.bezierCurveTo(long*.32,-36*s,long*.63,-93*s,long,-84*s)
      c.lineTo(long,85*s)
      c.bezierCurveTo(long*.56,87*s,long*.39,37*s,0,36*s)
      c.closePath()
      c.fill()
      c.save()
      c.clip()
      c.strokeStyle='#bdc8de42';c.lineWidth=s
      for(let i=0;i<6;i++){
        c.beginPath()
        const u=(70+i*16)*s
        c.moveTo(u,-48*s);c.quadraticCurveTo(u+12*s,-28*s,u-25*s,s*(14-i*7))
        c.stroke()
      }
      c.restore()
      const cuff=c.createLinearGradient(0,-42*s,0,42*s)
      for(const [k,color] of [[0,'#707587'],[.21,'#fff0d8'],[.61,'#c9cdd1'],[1,'#484756']])cuff.addColorStop(k,color)
      c.fillStyle=cuff
      c.beginPath();c.roundRect(s*26,-42*s,49*s,84*s,7*s);c.fill()
      c.fillStyle='#13213d'
      c.fillRect(s*42,-42*s,19*s,84*s)
      c.fillStyle='#e7ebf6'
      c.fillRect(s*46,-41*s,2*s,82*s)
    }else{
      c.rotate(a)
      c.scale(side<0?s:-s,s)
      const palm=c.createLinearGradient(-48,0,30,0)
      for(const [k,color] of [[0,'#354565'],[.37,'#647596'],[.76,'#263551'],[1,'#111627']])palm.addColorStop(k,color)
      c.beginPath()
      c.roundRect(-55,-51,90,102,28)
      c.fillStyle='#121b30';c.fill()
      for(let j=0;j<4;j++){
        c.save()
        c.translate(0,-38+24*j)
        c.rotate((j-1.5)*.079)
        c.beginPath()
        c.roundRect(-34,-11,71-j*1.6,23,10)
        c.fillStyle=palm
        c.fill()
        c.strokeStyle='#070e1ebf';c.lineWidth=2;c.stroke()
        c.strokeStyle='#d6dcdfbb';c.lineWidth=1.3
        c.beginPath();c.moveTo(-28,-5);c.quadraticCurveTo(3,-12,20,-5);c.stroke()
        c.fillStyle='#0b16346b'
        c.beginPath();c.roundRect(-12,-6,16,13,5);c.fill()
        c.strokeStyle='#b6c3e488'
        c.setLineDash([2,2])
        c.beginPath();c.moveTo(18,-6);c.lineTo(18,5);c.stroke()
        c.restore()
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
    // Bake two views to account for the barrel rolling over at contact.
    document.fonts.load('italic 900 80px Barlow').catch(()=>{}).then(()=>{
      this.bat=makeBat()
      this.rolled=makeBat(.025,-.95)
    })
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
  batPose(game,now) {
    const {w,h}=this
    const {swing,t,settings}=game
    const side=settings.batter==='R'?-1:1
    const load=clamp((t+.53)/.64)*clamp((.68-t)/.32)
    const bob=Math.sin(now*.0022)*.005-load*.085
    const portrait=w/h<.95
    const height=portrait?Math.min(h*.79,w*1.78):h*.963
    const spread=portrait?w*.59:Math.min(w*.433,height*1.07)
    const readyX=w/2+side*spread
    const readyY=(portrait?h*.94:this.center.y+height*.51)-load*height*.036
    const angle=-side*(clamp((spread-w*.21)/height,.23,.35)+bob)
    const rest={x:readyX, y:readyY, a:angle,len:height}
    if(!swing) return rest
    const delta=t-swing.time
    if(delta<-.12||delta>.49) return rest
    const barrel=this.plate(swing.x,swing.y)
    const reach=Math.min(w*.315,height*.594)
    const incline=(swing.attack??8)*Math.PI/180
    const out={x:barrel.x+reach*side*Math.cos(incline), y:barrel.y+Math.sin(incline)*reach, a:-side*(Math.PI/2-incline),len:reach*1.25,roll:1}
    if(delta<=0){
      const v=clamp(1+delta/.12)**2
      return {x:mix(readyX,out.x,v),y:mix(readyY,out.y,v),a:mix(angle,out.a,v),len:mix(height,out.len,v),roll:v}
    }
    if(delta<.28){
      const v=1-(1-delta/.28)**2
      return {x:out.x-side*v*reach*1.32,y:out.y-h*v*(.12+Math.sin(incline)*.65),a:out.a+side*1.13*v,len:out.len*(1+v*.19),alpha:clamp(3-4*v),roll:1}
    }
    const v=clamp((delta-.28)/.21)
    return {x:readyX+side*.35*w*(1-v)**2, y:readyY,a:angle,len:height,alpha:v}
  }
  render(game,now) {
    const {w,h,ctx:c}=this
    const {pitch,pitchOptions,t,swing,result,settings,aim}=game
    c.clearRect(0,0,w,h)
    const active=pitch||pitchOptions
    drawPitcher(c,w/2,this.ground,this.ph*active.stature,pitch?t:-1,active.hand==='L',active.armSlot,now/1000)
    const hitTime=result?.contact?t-pitch.duration:-1
    const flightDuration=result?.contact?Math.min(1.65,result.flightTime):0
    const follow=hitTime>=0 && hitTime<flightDuration
    const track=swing&&settings.mode==='Simple'?clamp((t-swing.time+.12)/.12):0
    const reticle=track?{x:mix(0,swing.x,track),y:mix(0,swing.y,track)}:aim
    const tilt=settings.mode==='Hard'?(settings.batter==='R'?-1:1)*(swing?(swing.attack-8)/27:game.path)*.47:0
    this.zone(reticle,settings.zone&&!follow,tilt,settings.aim&&!follow)
    if(pitch && t>=0){
      if(!result && t<pitch.duration+.044){
        const position=pitch.position(t)
        const pt=this.project(position,pitch)
        c.save()
        const shadowY=mix(this.ground,h*(w/h<.95?.785:.88),clamp((pt.r-3)/(this.scale*1.49-3)))
        c.translate(pt.x+pt.r*.74,shadowY)
        c.scale(pt.r*1.95,pt.r*.46)
        const shadow=c.createRadialGradient(0,0,0,0,0,1)
        shadow.addColorStop(0,'#160b0780');shadow.addColorStop(1,'#28160600')
        c.fillStyle=shadow
        c.fillRect(-1,-1,2,2)
        c.restore()
        if(settings.trail) {
          c.save()
          for(let i=10;i>0;i--){
            const prev=this.project(pitch.position(Math.max(0,t-i*.005)),pitch)
            c.fillStyle='rgba(255,247,207,'+(.11-i*.01)+')'
            c.beginPath();c.arc(prev.x,prev.y,prev.r*.95,0,Math.PI*2);c.fill()
          }
          c.restore()
        }
        drawBaseball(c,pt,pitch,t)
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
        drawBaseball(c,prev,pitch,t)
      } else if(result && settings.zone) {
        drawBaseball(c,{...this.plate(pitch.target.x,pitch.target.y),r:Math.max(8,this.scale*1.46)},pitch,t,true)
      }
    }
    if(settings.bat&&this.bat) {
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
      c.imageSmoothingQuality='high'
      c.drawImage(pose.roll>.6?this.rolled:this.bat,-width/2,-len,width,len)
      c.restore()
      grip(c,pose,w,h,side,true)
      c.restore()
    }
  }
}
