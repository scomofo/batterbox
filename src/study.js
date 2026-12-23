import { PitchView } from './scene.js'
import { drawPitcher, pitcherFrame } from './pitcher.js'
import { drawBaseball } from './ball.js'
import { MAJORS } from './roster.js'
import { Practice } from './practice.js'
import { makePitch } from './physics.js'
import { deliveryTime, plantTime } from './delivery.js'
import { drawPitchGrip } from './gripStudy.js'
import { drawStride } from './strideView.js'

const profiles=MAJORS.filter(p=>p.motion)
const end=1000
function feet(value){
  const inches=Math.round(value)
  return Math.floor(inches/12)+'′ '+inches%12+'″'
}
const grips={
  knuckleball:{
    title:'Classic knuckleball grip',angle:65,
    cue:'Curl the index and middle fingers into the leather. The thumb supports the ball below. Based on Dan Blewett’s demo. Niekro’s exact grip is unconfirmed.'
  },
  cutter:{
    title:'Cutter grip',angle:10,
    cue:'Watch how the middle finger reaches farther over the seam than the index finger. The grip sits off center. Thumb placement is estimated.'
  }
}
export function studyMarkup(profile,windup){
  return `<div class="study">
    <div class="study-view">
      <div class="stadium"></div>
      <canvas width="640" height="480" aria-label="Pitching motion from behind home plate"></canvas>
      <span class="study-info"></span>
    </div>
    <div class="study-controls">
      <label class="row">Pitcher<select aria-label="Study pitcher">${profiles.map(p=>
        `<option value="${p.id}" ${profile===p?'selected':''}>${p.name}</option>`).join('')}</select></label>
      <p class="note"></p>
      <label class="slider"><span><span class="study-label">Time from release</span><output></output></span>
        <input type="range" min="${-Math.round(windup*1000)}" max="${end}" value="0" step="5" aria-label="Time from release"></label>
      <div class="study-buttons timeline">
        <button data-study="play">Play</button>
        <button data-study="speed" title="Playback speed">0.25×</button>
        <button data-study="plant" title="Pause at front foot plant">Plant</button>
        <button data-study="release" title="Pause at release">Release</button>
      </div>
      <div class="study-camera" role="group" aria-label="Delivery camera">
        <button data-study="plate" aria-pressed="true">Home plate</button>
        <button data-study="side" aria-pressed="false" title="View from the throwing side">Side view</button>
      </div>
      <div class="study-forms" role="group" aria-label="Delivery">
        ${['Signature','Windup','Stretch'].map(form=>`<button data-study="delivery" data-form="${form}">${form}</button>`).join('')}
      </div>
      <div class="study-buttons angles" hidden>
        <button data-study="angle" data-angle="0">Palm</button>
        <button data-study="angle" data-angle="65">Side</button>
        <button data-study="angle" data-angle="180">Back</button>
      </div>
      <button data-study="grip" hidden></button>
      <button class="primary" data-profile=""></button>
    </div>
  </div>`
}

// A study pitch is independent of the next hidden pitch, current tuning and
// session history. Switching pitchers preserves the time relative to release.
export class DeliveryStudy{
  constructor(panel,windup,form='Signature'){
    this.form=form
    this.panel=panel
    this.windup=windup
    this.practice=new Practice()
    this.practice.settings.camera='Plate'
    this.canvas=panel.querySelector('canvas')
    this.info=panel.querySelector('.study-info')
    this.ctx=this.canvas.getContext('2d')
    this.view=Object.assign(new PitchView(),{w:1960*16/9,h:1960})
    this.slider=panel.querySelector('input')
    this.clock=panel.querySelector('output')
    this.play=panel.querySelector('[data-study="play"]')
    this.toggle=panel.querySelector('[data-study="grip"]')
    this.camera='plate'
    this.speed=.25
    this.pos=0
    this.fromStart=true
    this.canvas.onpointerdown=e=>{
      if(!this.grip)return
      this.canvas.setPointerCapture(e.pointerId)
      const start=e.clientX,angle=this.angle
      this.canvas.onpointermove=move=>{
        const delta=360*(move.clientX-start)/this.canvas.clientWidth
        this.angle=Math.round((angle+delta)/5)*5%360
        if(this.angle>180)this.angle-=360
        if(this.angle< -180)this.angle+=360
        this.render()
      }
    }
    this.canvas.onlostpointercapture=()=>{this.canvas.onpointermove=null}
    this.select(panel.querySelector('select').value)
  }
  select(id){
    const profile=profiles.find(p=>p.id===id)
    const {practice,panel}=this
    practice.useProfile(id,{blind:false})
    this.pitch=makePitch({...practice.pitchOptions,seed:.5,delivery:this.form})
    this.view.configure(practice.settings,this.pitch)
    const plant=pitcherFrame(this.view,{pitch:this.pitch,t:plantTime(this.pitch.motion)},0)
    this.stride=feet(plant.p.leadAnkle.z*this.pitch.stature)
    this.profile=profile
    this.example=grips[this.pitch.id]
    this.toggle.hidden=!this.example
    this.angle=this.example?.angle
    const face=panel.querySelector('[data-profile]')
    face.dataset.profile=id
    face.textContent='Face '+profile.name
    this.setGrip(false)
  }
  setGrip(grip){
    this.pause()
    this.grip=grip
    const {profile,panel,slider,canvas}=this
    canvas.parentElement.classList.toggle('inspect',grip)
    panel.querySelector('.study-camera').hidden=grip
    panel.querySelector('.study-forms').hidden=grip
    for(const button of panel.querySelectorAll('[data-form]')){
      button.setAttribute('aria-pressed',button.dataset.form===this.form)
    }
    panel.querySelector('.note').textContent=grip?this.example.cue:this.form==='Stretch'?
      'Compare the still set and compact lift with the signature motion. The two deliveries share the same release.':
      this.form==='Windup'?'Watch the weight move onto the back leg. Pitchers who normally start from the set have an added rocker step.':profile.cue
    panel.querySelector('.timeline').hidden=grip
    panel.querySelector('.angles').hidden=!grip
    this.toggle.textContent=grip?'Back to delivery':'View '+this.pitch.id+' grip'
    const label=grip?'Rotate grip':'Time from release'
    panel.querySelector('.study-label').textContent=label
    slider.setAttribute('aria-label',label)
    slider.min=grip?-180:-Math.round(this.windup*1000)
    slider.max=grip?180:end
    this.setCamera(this.camera)
  }
  setCamera(camera){
    this.camera=camera
    const side=camera==='side'
    const {profile,info}=this
    info.textContent=this.grip?this.example.title:
      `${profile.hand}HP · ${Math.floor(profile.height/12)}′${profile.height%12}″ · ${profile.armSlot}° slot`
    info.title=side&&!this.grip?'Stride from rubber to lead ankle at plant. Gap between ankles toward home plate.':''
    this.canvas.parentElement.classList.toggle('side',side&&!this.grip)
    this.canvas.parentElement.classList.toggle('left',this.pitch.hand==='L')
    const label=side?'Pitching motion from the throwing side with a scale in feet':'Pitching motion from behind home plate'
    this.canvas.setAttribute('aria-label',this.grip?this.example.title+'. Drag to rotate.':label)
    for(const button of this.panel.querySelectorAll('.study-camera button')){
      button.setAttribute('aria-pressed',button.dataset.study===camera)
    }
    this.render()
  }
  pause(){
    cancelAnimationFrame(this.frame)
    this.frame=null
    this.play.textContent='Play'
  }
  input(el){
    this.pause()
    if(el===this.slider){
      if(this.grip)this.angle=Number(el.value)
      else{
        this.fromStart=false
        this.pos=Number(el.value)
      }
      this.render()
    }else this.select(el.value)
  }
  click(el){
    switch(el.dataset.study){
      case 'delivery':
        this.form=this.pitch.delivery=el.dataset.form
        this.setGrip(false)
        break
      case 'plate':
      case 'side':
        this.setCamera(el.dataset.study)
        break
      case 'grip':
        this.setGrip(!this.grip)
        break
      case 'angle':
        this.angle=Number(el.dataset.angle)
        this.render()
        break
      case 'plant':
      case 'release':
        this.pause()
        this.pos=el.dataset.study==='plant'?Math.round(plantTime(this.pitch.motion)*1000):0
        this.fromStart=false
        this.render()
        break
      case 'speed':
        this.speed=this.speed===1?.25:this.speed*2
        el.textContent=this.speed+'×'
        break
      case 'play':{
        if(this.frame!=null)return this.pause()
        if(this.fromStart||this.pos===end)this.pos=Number(this.slider.min)
        this.fromStart=false
        this.play.textContent='Pause'
        let prev=performance.now()
        const step=now=>{
          if(!this.canvas.isConnected||!this.panel.open)return this.pause()
          this.pos=Math.min(end,this.pos+Math.max(0,now-prev)*this.speed)
          prev=now
          this.render()
          if(this.pos===end)this.pause()
          else this.frame=requestAnimationFrame(step)
        }
        this.frame=requestAnimationFrame(step)
        break
      }
    }
  }
  render(){
    const {view,ctx,pitch,slider,pos}=this
    const ms=Math.round(this.grip?this.angle:pos)
    slider.value=ms
    slider.style.setProperty('--pct',100*(ms-slider.min)/(slider.max-slider.min)+'%')
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,640,480)
    if(this.grip){
      this.clock.textContent=ms+'°'
      return drawPitchGrip(ctx,ms,pitch.id)
    }
    this.clock.textContent=(ms>0?'+':'')+ms+' ms'
    const t=deliveryTime(pos/1000,this.windup,pitch.motion,this.form)
    const exposure=this.frame==null?0:.006*this.speed
    if(this.camera==='side'){
      const frame=pitcherFrame(view,{pitch,t},0)
      const {plant,leadAnkle,driveAnkle}=frame.p
      const gap=feet(Math.abs(leadAnkle.z-driveAnkle.z)*pitch.stature)
      this.info.textContent='Stride '+this.stride+(t>=plant?' · Ankle gap '+gap:'')
      return drawStride(ctx,frame,pitch,t,exposure)
    }
    // Crop the same camera around the rubber. The backdrop in panels.css
    // uses the same 1960px-high field and places the rubber at y = 411.
    ctx.translate(320-view.w/2,411-view.h*.552)
    drawPitcher(ctx,view,{pitch,t},0,0)
    if(t>=0&&t<pitch.duration)drawBaseball(ctx,view.project(pitch.position(t),pitch),pitch,t,false,exposure)
  }
}
