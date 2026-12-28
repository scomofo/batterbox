import { drawHitter } from './hitter.js'
import { projectHitter } from './hitterPose.js'
import { BALL_RADIUS, MOUND_HEIGHT, ZONE } from './physics.js'
import { pitchLens, projectPitch } from './optics.js'
import { drawPitcher, pitcherFrame, moundPoint } from './pitcher.js'
import { makeBat, renderBat } from './maple.js'
import { drawBaseball } from './ball.js'
import { pitchExposure } from './pitchExposure.js'
import { swingPose, plateScale } from './swing.js'
import { drawDefense, drawFlight, drawFlightChart, fieldPan, trackedBall } from './flight.js'
import { runnerInset } from './runnerInset.js'
import { grip, gripPose } from './grip.js'
import { venueSettings } from './presentation.js'
import { fieldPixels, idleInterval } from './renderQuality.js'
import { fieldCut, drawTelecast, victory } from './telecast.js'

const clamp = (n, a=0, b=1) => Math.max(a, Math.min(b,n))
const mix = (a,b,t) => a+(b-a)*t
const lime = '#c2ff32'

// The same diameter is used in the throwing hand and in the air. Keep the
// distant ball legible at low resolutions while preserving perspective.
function releaseRadius(height){
  const r=BALL_RADIUS*height/72
  // An unbounded pixel floor can make the ball shrink mid-flight on
  // smaller displays. Limit the readability boost to 30 percent.
  return Math.max(r,Math.min(2.25,r*1.3))
}

// Live and close-up views share one perspective and release scale.
export class PitchView {
  configure(settings,pitch){
    const {w,h}=this
    this.behind=settings.camera!=='Eyes'
    // The park image already includes a raised mound. For releases with
    // heights referenced to plate level, put the zero plane below the rubber.
    const mound=pitch?.releaseFit||pitch?.savant?MOUND_HEIGHT:0
    this.lens=settings.camera==='Calibrated'?pitchLens(w,h,settings,mound):null
    const portrait = w/h < .95
    this.ph=Math.min(h*.16,w*.285)
    this.ground=h*(portrait?.458:.552)+mound*this.ph/72
    this.center=this.lens?.center??{x:w/2,y:h*(portrait?.545:this.behind?.622:.653)}
    this.scale=this.lens?.scale??Math.min(h*(portrait?.0094:.0103),w*.018)
    if(!this.behind)this.scale=plateScale(this)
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
    const size=scale/Math.max(.06,1+(scale/far-1)*t)
    const mixDepth=t*size/far
    const plateY=this.h*(this.w/this.h<.95?.893:.987)
    // Interpolate by inverse depth, including the catcher's side of the
    // plate. At the plate the radius must also match the barrel camera.
    const radius=releaseRadius(this.ph)
    const magnification=plateScale(this)*BALL_RADIUS/radius
    const projected={
      x:w/2 + p.x*size,
      y:center.y - p.y*size + mixDepth*(ground-30*far-center.y),
      ground:mix(plateY,ground,clamp(mixDepth)),
      r:radius*magnification/Math.max(.06,1+(magnification-1)*t)
    }
    // Preserve the park framing at the rubber and the physical 112-inch
    // hitter lens throughout the box. Ease between them over the approach,
    // independently of the batter's stance or where contact will occur.
    if(this.behind&&p.z<start.z){
      const u=clamp((start.z-p.z)/(start.z-1))
      const k=u*u*(3-2*u)
      const near=projectHitter({x:p.x,y:-p.y,z:12*p.z})
      projected.x=mix(projected.x,center.x+scale*near.x,k)
      projected.y=mix(projected.y,center.y+scale*near.y,k)
      projected.r=mix(projected.r,BALL_RADIUS*scale*near.k,k)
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
    if(w===this.w&&h===this.h&&this.ratio===devicePixelRatio)return
    this.w=w
    this.h=h
    this.resized=true
    this.setSampling(this.mode,this.fast)
    this.configure({camera:'Plate'})
  }
  setSampling(mode,fast){
    this.mode=mode
    this.fast=fast
    this.ratio=devicePixelRatio
    const {width,height,dpi}=fieldPixels(this.w,this.h,this.ratio,mode,fast)
    // Assigning even the same width clears the canvas and all its state.
    // On rotation shrink first, avoiding a transient square allocation
    // with the longer dimension on both axes.
    if(height<this.canvas.height)this.canvas.height=height
    if(this.canvas.width!==width)this.canvas.width=width
    if(height>this.canvas.height)this.canvas.height=height
    this.dpi=dpi
    this.ctx.setTransform(width/this.w,0,0,height/this.h,0,0)
    this.resized=true
  }
  drawGrid(c,w,h) {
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
  zone(aim,showZone,tilt,showReticle) {
    const {ctx:c,center,scale}=this
    if(showZone){
      // Rasterize the seven shadowed strokes just once per lens. Align
      // the crop to backing pixels, leaving room for the corner glows.
      const sx=this.canvas.width/this.w,sy=this.canvas.height/this.h
      const w=ZONE.width*scale,h=ZONE.height*scale
      const x=(center.x-w/2)*sx,y=(center.y-h/2)*sy
      const left=Math.floor(x)-10,top=Math.floor(y)-10
      const width=Math.ceil(w*sx)+21,height=Math.ceil(h*sy)+21
      if(width*height<=1000000&&width<=2048&&height<=2048){
        let g=this.grid
        if(!g||x!==g.x||y!==g.y||w!==g.w||h!==g.h||sx!==g.sx||sy!==g.sy){
          const layer=g?.layer??document.createElement('canvas')
          layer.width=width
          layer.height=height
          const ctx=layer.getContext('2d')
          ctx.setTransform(sx,0,0,sy,x-left,y-top)
          this.drawGrid(ctx,w,h)
          g=this.grid={x,y,w,h,sx,sy,layer}
        }
        c.drawImage(g.layer,left/sx,top/sy,width/sx,height/sy)
      }else{
        // Highly magnified calibrated views can put the corners beyond
        // the viewport. Keep the crop bounded even in those setups.
        c.save()
        c.translate(x/sx,y/sy)
        this.drawGrid(c,w,h)
        c.restore()
      }
    }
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
    const mode=game.settings.graphics,fast=!!game.fast
    // A settings change, a move between screens or the early calibration
    // can update the backing resolution. The simulation remains in CSS px.
    if(this.mode!==mode||this.fast!==fast||this.ratio!==devicePixelRatio)this.setSampling(mode,fast)
    const interval=idleInterval(game)
    const previous=this.idle
    if(interval&&previous&&!this.resized&&now>previous.time&&now-previous.time<interval&&
       previous.x===game.aim.x&&previous.y===game.aim.y&&previous.path===game.path&&
       previous.settings===game.settings&&previous.bat===this.bat&&previous.pitch===game.pitch)return false
    this.idle=interval?{time:now,x:game.aim.x,y:game.aim.y,path:game.path,settings:game.settings,
      pitch:game.pitch,bat:this.bat}:null
    this.resized=false
    const settings=venueSettings(game.settings)
    if(settings!==game.settings)game=Object.assign(Object.create(game),{settings})
    const {pitch,t,swing,result,aim}=game
    this.configure(settings,pitch??game.pitchOptions)
    c.clearRect(0,0,w,h)
    if(fieldCut(game)){
      const angle=drawTelecast(c,this,game)
      if(this.canvas.dataset.angle!==angle)this.canvas.dataset.angle=angle
      return false
    }
    if(this.canvas.dataset?.angle)delete this.canvas.dataset.angle
    // Center the preview on the visible field without reallocating
    // the game canvas or clearing it as the controls open and close.
    if(settings.previewWidth){
      c.save()
      c.translate((settings.previewWidth-w)/2,0)
    }
    const pan=fieldPan(this,game)
    if(pan!==this.pan){
      this.pan=pan
      if(this.park){
        this.park.style.backgroundPositionX=pan?`calc(50% - ${pan}px)`:''
        this.park.style.setProperty('--park-pan',-pan+'px')
      }
    }
    this.lighting?.update(game,now,pan)
    drawDefense(c,this,game,pan)
    drawPitcher(c,this,game,now,pan)
    const follow=result?.contact&&!game.resolved
    const contact=follow&&game.flightTime===0
    const track=swing&&settings.mode==='Simple'?clamp((t-swing.time+.12)/.12):0
    const reticle=settings.mode==='Hard'&&swing?.swept?swing:track?{x:mix(0,swing.x,track),y:mix(0,swing.y,track)}:aim
    const tilt=settings.mode==='Hard'?(settings.batter==='R'?-1:1)*(swing?(swing.attack-8)/27:game.path)*.47:0
    // A physical-size pitch can be just a few pixels wide at release.
    // Dim the grid before the arm comes through. Hard mode keeps its aim.
    const sinceCatch=result&&!result.contact?t-pitch.catchTime:0
    const fade=settings.fadeGuides&&pitch&&!result?.contact?clamp((t+.25)/.15)*(1-clamp(sinceCatch/.13)):0
    const showAim=settings.aim&&(!result||settings.mode==='Hard'&&!follow)
    c.save()
    c.globalAlpha=1-.84*fade
    this.zone(reticle,settings.zone&&!follow,tilt,showAim&&!fade)
    if(game.mound&&!game.live){
      const r=Math.max(10,this.aimScale*1.6)
      c.save()
      c.translate(this.aimCenter.x+aim.x*this.aimScale,this.aimCenter.y-aim.y*this.aimScale)
      c.beginPath();c.arc(0,0,r,0,Math.PI*2)
      c.fillStyle='#c0fa3740';c.fill()
      c.moveTo(-r*1.4,0);c.lineTo(r*1.4,0);c.moveTo(0,-r*1.4);c.lineTo(0,r*1.4)
      c.lineWidth=4;c.strokeStyle='#031f25';c.stroke()
      c.lineWidth=2;c.strokeStyle='#c0fa37';c.stroke();c.restore()
    }
    c.restore()
    if(fade&&showAim&&(settings.mode==='Hard'||fade<1)){
      c.save()
      c.globalAlpha=settings.mode==='Hard'?1:1-fade
      this.zone(reticle,false,tilt,true)
      c.restore()
    }
    // A ball that has passed the hitter can disappear behind the body.
    // Deflections back toward the camera stay in front of the silhouette.
    const hitter=this.behind&&settings.bat&&this.bat
    const beyondHitter=hitter&&follow&&!contact&&trackedBall(game).z>1.5+this.contactZ
    if(hitter&&!beyondHitter)drawHitter(c,this,game,now,this.bat)
    let hitBall,drewPitch=false
    const prior=pitch===this.previousPitch?this.previousTime:-1
    this.previousPitch=pitch
    this.previousTime=t
    if(pitch && t>=0){
      const rate=game.playbackSpeed??1
      const trail=this.lens?settings.calibratedTrail:settings.trail
      if(!result && t<pitch.catchTime){
        const position=pitch.position(t)
        const pt=this.project(position,pitch)
        c.save()
        // A low pitch casts a tighter, darker shadow. Fade the penumbra
        // as the ball rises above the dirt and as it passes the plate.
        const lift=clamp((position.y+30-BALL_RADIUS)/72)
        c.globalAlpha=clamp(1+position.z/2)*mix(1,.27,lift)
        c.translate(pt.x+pt.r*lift*2,pt.ground)
        c.scale(pt.r*mix(1.18,3.1,lift),pt.r*mix(.30,.82,lift))
        const shadow=c.createRadialGradient(0,0,0,0,0,1)
        shadow.addColorStop(0,'#160b0780');shadow.addColorStop(1,'#28160600')
        c.fillStyle=shadow
        c.fillRect(-1,-1,2,2)
        c.restore()
        const exposure=.006*rate
        // For the first airborne frame the shutter can open while the
        // ball is still in the hand. Use the rig for that part of its path.
        const held=t<exposure?seconds=>{
          const {p,lens}=pitcherFrame(this,{pitch,t:seconds,coach:game.coach},now,pan)
          const {x,y,k}=moundPoint(lens,p.heldCenter??p.ball)
          return {x,y,r:p.radius*k}
        }:null
        pitchExposure(c,this,pitch,t,prior,rate,trail,held)
        drawBaseball(c,pt,pitch,t,false,exposure,null,!!this.lens)
        drewPitch=true
      }
      if(result&&!result.contact&&prior<pitch.catchTime&&t>=pitch.catchTime){
        pitchExposure(c,this,pitch,t,prior,rate,false)
      }
      if(follow){
        hitBall=drawFlight(c,this,game)
      }else if(result&&!result.contact&&settings.zone&&game.resolved){
        const marker={...this.plate(pitch.target.x,pitch.target.y),r:Math.max(8,this.scale*1.46)}
        // A separate pitch-location graphic appears after the catch.
        // Never rewind the moving baseball to the strike plane.
        c.save()
        c.globalAlpha=clamp((sinceCatch-.035)/.09)
        c.beginPath()
        c.arc(marker.x,marker.y,marker.r,0,Math.PI*2)
        c.strokeStyle='#0e1823bb'
        c.lineWidth=5
        c.stroke()
        c.strokeStyle=result.strike?'#ffcf4b':lime
        c.lineWidth=2.5
        c.stroke()
        c.fillStyle=c.strokeStyle
        c.beginPath()
        c.arc(marker.x,marker.y,2,0,Math.PI*2)
        c.fill()
        c.restore()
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
    if(game.runPlay?.endTime>0&&!game.resolved)runnerInset(c,this,game,game.runPlay,game.runTime)
    else if(follow)drawFlightChart(c,this,game)
    if(settings.previewWidth)c.restore()
    if(game.celebration)victory(c,this,game.celebration,now,game.fast)
    return drewPitch
  }
}
