import { drawHitter } from './hitter.js'
import { projectHitter } from './hitterPose.js'
import { MOUND_HEIGHT, ZONE } from './physics.js'
import { pitchLens, projectPitch } from './optics.js'
import { drawPitcher } from './pitcher.js'
import { makeBat, renderBat } from './maple.js'
import { drawBaseball } from './ball.js'
import { swingPose, plateScale } from './swing.js'
import { drawFlight, drawFlightChart, fieldPan } from './flight.js'
import { grip, gripPose } from './grip.js'

const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b,n))
const mix = (a,b,t) => a+(b-a)*t
const lime = '#c2ff32'

// The same diameter is used in the throwing hand and in the air. Keep the
// distant ball legible at low resolutions while preserving perspective.
const releaseRadius=height=>Math.max(2.25,1.45*height/72)

// Live and close-up views share one perspective and release scale.
export class PitchView {
  configure(settings,pitch){
    const {w,h}=this
    this.behind=settings.camera!=='Eyes'
    // The park image already includes a raised mound. For releases with
    // heights referenced to plate level, put the zero plane below the rubber.
    const mound=pitch?.releaseFit?MOUND_HEIGHT:0
    this.lens=settings.camera==='Calibrated'?pitchLens(w,h,settings,mound):null
    const portrait = w/h < .95
    this.ph=Math.min(h*.16,w*.285)
    this.ground=h*(portrait?.458:.552)+mound*this.ph/72
    this.center=this.lens?.center??{x:w/2,y:h*(portrait?.545:this.behind?.622:.653)}
    this.scale=this.lens?.scale??Math.min(h*(portrait?.0094:.0103),w*.018)
    // Ease the framing back with the rear cleat. The calibrated lens
    // always uses the screen dimensions entered by the player.
    const back=Math.max(0,-(settings.boxUp??0))
    if(settings.previewWidth){
      this.scale=Math.min(h*.00835,settings.previewWidth*.0066)
    }else if(back&&this.behind&&!this.lens){
      this.scale*=1-.011*back
      this.center.y-=h*.003*back
    }
    // Aiming happens in the barrel's plane. The strike-zone grid and
    // umpire's marker always refer to the front edge of home plate.
    this.contactZ=(settings.boxUp??0)/12
    this.aimCenter=this.center
    this.aimScale=this.scale
    if(this.contactZ){
      const path=pitch?.release?pitch:{release:{z:54.5}}
      const at=x=>this.project({x,y:0,z:this.contactZ},path)
      this.aimCenter=at(0)
      this.aimScale=(at(10).x-this.aimCenter.x)/10
    }
  }
  fromScreen(x,y) {
    return {x:(x-this.aimCenter.x)/this.aimScale,y:(this.aimCenter.y-y)/this.aimScale}
  }
  plate(x,y) {
    return {x:this.center.x+x*this.scale,y:this.center.y-y*this.scale}
  }
  // Perspective anchored at the pitcher's fingertips and the near strike plane.
  project(p,pitch) {
    if(this.lens)return projectPitch(this.lens,p)
    const {ground,w,center,scale}=this
    const start=pitch.release
    const far=this.ph/72
    const t=p.z/start.z
    const size=scale/Math.max(.44,1+(scale/far-1)*t)
    const mixDepth=t*size/far
    const plateY=this.h*(this.w/this.h<.95?.893:.987)
    // Interpolate by inverse depth, including the catcher's side of the
    // plate. At the plate the radius must also match the barrel camera.
    const radius=releaseRadius(this.ph)
    const magnification=plateScale(this)*1.45/radius
    const projected={
      x:w/2 + p.x*size,
      y:center.y - p.y*size + mixDepth*(ground-30*far-center.y),
      ground:mix(plateY,ground,clamp(mixDepth)),
      r:radius*magnification/Math.max(.44,1+(magnification-1)*t)
    }
    // In the last few feet blend into the same camera as the hitter.
    // This keeps the ball on the bat even when it meets it behind home.
    if(this.behind&&this.contactZ&&p.z<6){
      const u=clamp((6-p.z)/5)
      const k=u*u*(3-2*u)
      const near=projectHitter({x:p.x,y:-p.y,z:12*Math.max(-4,p.z)})
      projected.x=mix(projected.x,center.x+scale*near.x,k)
      projected.y=mix(projected.y,center.y+scale*near.y,k)
      projected.r=mix(projected.r,1.45*scale*near.k,k)
    }
    return projected
  }
}

export class Scene extends PitchView {
  constructor(canvas) {
    super()
    this.canvas=canvas
    this.park=canvas.parentElement?.querySelector('.stadium')
    this.pan=0
    this.ctx=canvas.getContext('2d')
    // Wait for the lettering before baking the resting bat.
    Promise.resolve(document.fonts?.load?.('italic 900 80px Barlow')).catch(()=>{}).then(()=>{
      this.bat=makeBat()
    })
    if(window.ResizeObserver)new ResizeObserver(()=>this.resize()).observe(canvas)
    else window.addEventListener('resize',()=>this.resize())
    this.resize()
  }
  resize() {
    const {width:w,height:h}=this.canvas.getBoundingClientRect()
    if(!w||!h)return
    const dpi=clamp(devicePixelRatio,1,2)
    this.canvas.width=Math.round(w*dpi)
    this.canvas.height=Math.round(h*dpi)
    this.ctx.setTransform(dpi,0,0,dpi,0,0)
    this.resized=true
    this.w=w
    this.h=h
    this.configure({camera:'Plate'})
  }
  zone(aim,showZone,tilt,showReticle) {
    const {ctx:c,center,scale}=this
    const w=ZONE.width*scale,h=ZONE.height*scale
    c.save()
    if(showZone){
      c.translate(center.x-w/2,center.y-h/2)
      c.shadowColor='#0b1d32ab'
      c.shadowBlur=2
      // Leave the pitcher's stride visible behind the centre of the top rail.
      const outline=c.createLinearGradient(0,0,w,0)
      outline.addColorStop(0,'#ffffffd0')
      outline.addColorStop(.5,'#ffffff40')
      outline.addColorStop(1,'#ffffffd0')
      c.strokeStyle=outline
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
    c.translate(this.aimCenter.x+aim.x*this.aimScale,this.aimCenter.y-aim.y*this.aimScale)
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
  render(game,now) {
    const {w,h,ctx:c}=this
    if(!w||!h)return
    this.resized=false
    const {pitch,t,swing,result,settings,aim}=game
    this.configure(settings,pitch??game.pitchOptions)
    c.clearRect(0,0,w,h)
    // Center the preview on the visible field without reallocating
    // the game canvas or clearing it as the controls open and close.
    if(settings.previewWidth){
      c.save()
      c.translate((settings.previewWidth-w)/2,0)
    }
    const pan=fieldPan(this,game)
    if(pan!==this.pan){
      this.pan=pan
      if(this.park)this.park.style.backgroundPositionX=pan?`calc(50% - ${pan}px)`:''
    }
    drawPitcher(c,this,game,now,pan)
    const follow=result?.contact&&!game.resolved
    const contact=follow&&game.flightTime===0
    const track=swing&&settings.mode==='Simple'?clamp((t-swing.time+.12)/.12):0
    const reticle=track?{x:mix(0,swing.x,track),y:mix(0,swing.y,track)}:aim
    const tilt=settings.mode==='Hard'?(settings.batter==='R'?-1:1)*(swing?(swing.attack-8)/27:game.path)*.47:0
    // A physical-size pitch can be just a few pixels wide at release.
    // Dim the grid before the arm comes through. Hard mode keeps its aim.
    const fade=this.lens&&settings.fadeGuides&&pitch&&!result?clamp((t+.25)/.15):0
    c.save()
    c.globalAlpha=1-.84*fade
    this.zone(reticle,settings.zone&&!follow,tilt,settings.aim&&!follow&&!fade)
    c.restore()
    if(fade&&settings.aim&&(settings.mode==='Hard'||fade<1)){
      c.save()
      c.globalAlpha=settings.mode==='Hard'?1:1-fade
      this.zone(reticle,false,tilt,true)
      c.restore()
    }
    // A ball that has passed the hitter can disappear behind the body.
    // Deflections back toward the camera stay in front of the silhouette.
    const hitter=this.behind&&settings.bat&&this.bat
    const beyondHitter=hitter&&follow&&!contact&&result.flight(game.flightTime).z>1.5+this.contactZ
    if(hitter&&!beyondHitter)drawHitter(c,this,game,now,this.bat)
    let hitBall
    if(pitch && t>=0){
      if(!result && t<pitch.duration+.044){
        const position=pitch.position(t)
        const pt=this.project(position,pitch)
        c.save()
        c.translate(pt.x+pt.r*.74,pt.ground)
        c.scale(pt.r*1.95,pt.r*.46)
        const shadow=c.createRadialGradient(0,0,0,0,0,1)
        shadow.addColorStop(0,'#160b0780');shadow.addColorStop(1,'#28160600')
        c.fillStyle=shadow
        c.fillRect(-1,-1,2,2)
        c.restore()
        // Sample the solved trajectory over a short exposure. Use less
        // blur in slow motion so seam rotation and late break stay visible.
        const rate=game.playbackSpeed??1
        const exposure=Math.min(t,.004*rate)
        const from=this.project(pitch.position(t-exposure),pitch)
        const blur=Math.hypot(from.x-pt.x,from.y-pt.y)
        const trail=this.lens?settings.calibratedTrail:settings.trail
        if(trail||blur>1){
          c.save()
          c.lineCap='round'
          const path=(length,steps,opacity)=>{
            let last=pt
            for(let i=1;i<=steps;i++){
              const time=t-length*i/steps
              const prev=this.project(pitch.position(Math.max(0,time)),pitch)
              c.beginPath()
              c.moveTo(last.x,last.y);c.lineTo(prev.x,prev.y)
              c.lineWidth=1.55*prev.r
              c.strokeStyle='rgba(255,247,225,'+(opacity*(1-i/(steps+1)))+')'
              c.stroke()
              if(time<=0)break
              last=prev
            }
          }
          if(trail)path(.036*rate,8,.08)
          if(blur>1)path(exposure,3,.29)
          c.restore()
        }
        drawBaseball(c,pt,pitch,t,false,exposure,null,!!this.lens)
      }
      if(follow){
        hitBall=drawFlight(c,this,game)
      }else if(result&&!result.contact&&settings.zone&&game.resolved){
        const marker={...this.plate(pitch.target.x,pitch.target.y),r:Math.max(8,this.scale*1.46)}
        c.save()
        c.beginPath()
        c.arc(marker.x,marker.y,marker.r+3,0,Math.PI*2)
        c.strokeStyle='#0e1823bb'
        c.lineWidth=5
        c.stroke()
        c.strokeStyle=result.strike?'#ffcf4b':lime
        c.lineWidth=2.5
        c.stroke()
        c.restore()
        drawBaseball(c,marker,pitch,t,true)
      }
    }
    if(!this.behind&&settings.bat&&this.bat) {
      const pose=swingPose(this,game,now)
      const {x,y,a}=pose
      const side=settings.batter==='R'?-1:1
      c.save()
      c.translate(x,y)
      c.rotate(a)
      c.imageSmoothingQuality='high'
      renderBat(c,this.bat,pose)
      c.restore()
      if(settings.gloves!==false)grip(c,gripPose(pose,w,h,side),w,h,side)
    }
    if(contact&&hitBall&&settings.bat&&this.bat){
      // A soft shadow falls down and right from the leather onto the
      // barrel. Only shade the already painted surface at the impact point.
      c.save()
      const r=hitBall.r
      c.translate(hitBall.x+r*.25,hitBall.y+r*.38)
      c.globalCompositeOperation='source-atop'
      const shade=c.createRadialGradient(0,0,r*.5,0,0,r*1.4)
      shade.addColorStop(0,'#331703b0')
      shade.addColorStop(.48,'#3b180876')
      shade.addColorStop(1,'#391a0600')
      c.fillStyle=shade
      c.fillRect(-1.4*r,-1.4*r,2.8*r,2.8*r)
      c.restore()
    }
    // The ball is visible on the front of the barrel in the impact frame.
    if(hitBall){
      drawBaseball(c,hitBall,pitch,t,contact,.004,result)
    }
    if(beyondHitter)drawHitter(c,this,game,now,this.bat)
    if(follow)drawFlightChart(c,this,game)
    if(settings.previewWidth)c.restore()
  }
}
