import './fieldControl.css'
import { pitchMenu,releaseLabel } from './pitching.js'
import { fieldChance,gap } from './defense.js'
import { weatherLabel } from './weather.js'
import { clamp } from './aero.js'
import { impactTime } from './box.js'
import { drawPark } from './telecastPark.js'
import { fieldPlay } from './replayCamera.js'
import { drawTeam,track } from './telecast.js'
import { rain } from './parkAtmosphere.js'

const pace=760
const digit=code=>typeof code==='string'?Number(code.match(/^(?:Digit|Numpad)([1234])$/)?.[1]):0
const label=['','First','Second','Third','Home']

export class FieldControl {
  constructor(root,game,attempt,audio){
    Object.assign(this,{root,game,attempt,audio,slot:0})
    this.action=root.querySelector('#action')
    this.text=root.querySelector('#actionText')
    root.querySelector('.hud').insertAdjacentHTML('beforeend',`
      <section id="mound" class="glass" aria-label="Pitch selection" hidden>
        <div class="md-title"><b></b><span></span></div>
        <div class="md-options"></div>
        <div class="md-meter" hidden><i></i></div>
        <small></small><button class="md-log">Pitch log ›</button>
      </section>`)
    root.insertAdjacentHTML('beforeend',`<section id="glove" hidden>
      <b aria-live="polite"></b><div class="gl-clock"><i></i></div>
      <div class="gl-options"><button data-bag="0">Run to ball</button>
      ${label.slice(1).map((name,i)=>`<button data-bag="${i+1}"><kbd>${i+1}</kbd>${name}</button>`).join('')}</div>
    </section>`)
    this.panel=root.querySelector('#mound')
    this.glove=root.querySelector('#glove')
    this.meter=this.panel.querySelector('.md-meter')
    this.panel.onclick=e=>{
      const slot=e.target.closest('[data-slot]')?.dataset.slot
      if(slot!=null)this.select(Number(slot))
      if(e.target.closest('.md-log'))root.querySelector('#situationCard').click()
    }
    this.glove.onclick=e=>{
      const bag=e.target.closest('[data-bag]')?.dataset.bag
      if(bag!=null)this.choose(Number(bag))
    }
  }
  update(){
    const {game,root,panel}=this
    const a=this.attempt()
    this.start=null
    this.endField()
    const active=game.mound=!!(a?.state.top&&!game.replay&&!a.done)
    root.classList.toggle('on-mound',active)
    panel.hidden=!active||game.live
    if(!active)return
    if(game.live){
      this.action.disabled=true
      this.text.textContent=releaseLabel(game.pitch.command)
      return
    }
    this.text.textContent='Start pitch'
    this.meter.hidden=true
    const {arm}=a
    panel.querySelector('.md-title b').textContent=arm.pitcher+' · '+arm.hand+'HP'
    panel.querySelector('.md-title span').textContent=weatherLabel(game.conditions)||arm.role
    panel.querySelector('.md-options').innerHTML=pitchMenu(arm).map((p,i)=>
      `<button data-slot="${i}" aria-label="${p.name} ${p.mph} mph" title="${p.name}">
      <kbd>${i+1}</kbd><b>${p.abbr}</b><span>${p.mph}</span></button>`).join('')
    this.select(this.slot)
    panel.querySelector('.md-log').textContent=arm.pitches+' pitches · Log ›'
  }
  select(slot){
    if(this.start!=null)return
    this.slot=(slot+3)%3
    const pitch=pitchMenu(this.attempt().arm)[this.slot]
    for(const el of this.panel.querySelectorAll('[data-slot]'))el.setAttribute('aria-pressed',String(+el.dataset.slot===this.slot))
    this.panel.querySelector('small').textContent=pitch.name+' · '+pitch.mph+' mph'
  }
  command(){
    const now=performance.now()
    if(this.start==null){
      this.start=now
      this.text.textContent='Release'
      this.meter.hidden=false
      this.panel.querySelector('small').textContent='Release in the green'
      this.root.classList.add('winding')
      this.frame(now)
      return
    }
    const miss=now-this.start-pace
    this.start=null
    this.root.classList.remove('winding')
    return {slot:this.slot,...this.game.aim,miss}
  }
  cancel(){
    if(this.start==null)return
    this.root.classList.remove('winding')
    this.update()
  }
  frame(now){
    if(this.start==null)return
    const value=clamp((now-this.start)/(2*pace),0,1)
    this.meter.firstChild.style.left=100*value+'%'
    if(value===1)this.action.click()
  }
  aim(x,y){
    if(!this.game.mound||this.game.live)return false
    if(this.start==null)this.game.aim={x:clamp(x,-16,16),y:clamp(y,-21,21)}
    return true
  }
  input(code){
    const n=digit(code),pad=typeof code==='number'
    if(this.run){
      if(n)this.choose(n)
      else if(pad&&[0,1,2,3,7,12,13,14,15].includes(code))
        this.choose(this.run.stage==='chase'?0:({0:1,1:1,2:3,3:2,7:1,12:2,13:4,14:3,15:1})[code])
      else if(['Enter','Space','NumpadEnter'].includes(code))this.choose(this.run.stage==='chase'?0:1)
      else return false
      return true
    }
    if(!this.game.mound||this.game.live)return false
    if(n&&n<=3)this.select(n-1)
    else if([4,5,14,15].includes(code))this.select(this.slot+(code%2?1:-1))
    else if(code===7)this.action.click()
    else return false
    return true
  }
  begin(now){
    const {game,glove}=this
    const chance=fieldChance(game.result)
    game.runPlay.throws=[]
    // Show the runners in motion until the player chooses a bag. A projected
    // force from automatic defense must not retire anybody before that throw.
    if(!chance.fly)for(const move of game.runPlay.moves){
      if(move.out){move.out=null;move.end=move.from?3.25:4.25}
    }
    this.run={...chance,pos:{...chance.player},stage:'chase',start:now,prev:now}
    this.root.classList.add('fielding')
    glove.hidden=false
    const control=this.root.dataset.input==='pad'?'Move with LS or press A':this.root.dataset.input==='touch'?'Tap the ring':'Arrows or Space'
    this.show('chase',chance.player.position+' · '+(chance.fly?'Catch the fly':'Field the ball')+' · '+control)
  }
  show(stage,message){
    this.run.stage=stage
    this.glove.dataset.stage=stage
    this.glove.querySelector('b').textContent=message
  }
  point(x,y){
    const d=this.run
    if(!d||!d.lens||d.stage!=='chase')return
    const q=d.lens.unproject(x,y)
    d.target=gap(q,d.glove)<Math.max(18,40/d.lens.scale)?d.glove:q
  }
  choose(bag){
    const d=this.run
    if(!d)return
    if(d.stage==='chase')d.target=d.glove
    else if(d.stage==='throw'&&bag)this.resolve(performance.now(),bag)
  }
  resolve(now,bag=0){
    const {game,run:d}=this
    if(!d||d.stage==='result')return
    const delay=clamp((now-d.pickup)/1000,0,2.5)||0
    game.pitch.defense={x:d.pos.x,z:d.pos.z,bag,delay}
    game.runPlay=this.attempt().plan(game.pitch,game.result)
    const {title,throws,detail}=game.runPlay
    d.arrival=now
    d.until=now+Math.max(0,(throws.at(-1)?.arrival??d.time)-d.time-delay)*750
    this.show('result',throws.length?'Throw to '+(label[bag]||throws.at(-1).position):title)
    d.verdict=title+' · '+detail
  }
  endField(){
    this.root.classList.remove('fielding')
    this.run=null
    this.glove.hidden=true
  }
  tick(now,keys,stick){
    const {run:d,game}=this
    const step=(now-d.prev)/1000
    d.prev=now
    let progress=clamp((now-d.start)/(d.seconds*1000),0,1)
    if(d.stage==='chase'){
      let x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))+(stick?.x||0)
      let z=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))+(stick?.z||0)
      if(x||z)d.target=null
      else if(d.target){x=d.target.x-d.pos.x;z=d.target.z-d.pos.z}
      const size=Math.hypot(x,z)
      const advance=Math.min(d.target?size:Infinity,d.speed*step*Math.min(1,d.target?1:size))
      if(size){
        d.pos.x+=advance*x/size
        d.pos.z+=advance*z/size
      }
      game.flightTime=game.runTime=d.time*progress
      if(progress===1){
        d.pickup=now
        const got=gap(d.pos,d.glove)<=d.reach
        if(got)this.audio.fieldCatch(game.result)
        if(!got||d.fly)this.resolve(now)
        else{
          const bag=game.result.bases>1?game.result.bases:game.runPlay.before.bases[0]?2:1
          for(const el of this.glove.querySelectorAll('[data-bag]'))el.classList.toggle('suggest',Number(el.dataset.bag)===bag)
          this.show('throw','Throw now · '+(bag===2&&game.runPlay.before.bases[0]&&!game.result.bases?'Turn two at second':'Try '+label[bag]))
        }
      }
    }
    if(d.stage==='throw'){
      progress=clamp((now-d.pickup)/2500,0,1)
      game.runTime=d.time+progress*2.5
      if(progress===1)this.resolve(now)
    }
    if(d.stage==='result'){
      const end=d.time+game.pitch.defense.delay+(now-d.arrival)/750
      const remaining=clamp((now-d.until)/950,0,1)
      game.runTime=Math.max(end,end+(game.runPlay.endTime-end)*remaining)
      if(now>=d.until&&!d.shown){
        d.shown=true
        this.glove.querySelector('b').textContent=d.verdict
        if(game.runPlay.throws.length)this.audio.fieldCatch(game.result)
      }
      if(now>d.until+1250){this.endField();return true}
    }
    this.glove.querySelector('.gl-clock i').style.width=(100-100*progress)+'%'
    game.t=impactTime(game.pitch)+game.runTime
    return false
  }
  draw({ctx:c,w,h}){
    const {run:d,game}=this
    const {player,glove,pos,stage}=d
    const {settings,result}=game
    const chase=stage==='chase'
    // Keep the direction of each input fixed as the view changes size.
    const q=stage==='result'&&game.runPlay.throws.length
    const cx=q?glove.x*.44:(player.x+glove.x)/2
    const cz=q?glove.z*.47+34:(player.z+glove.z)/2
    const sx=q?Math.abs(glove.x)+156:Math.abs(player.x-glove.x)+80
    const sz=q?Math.max(210,glove.z+60):Math.abs(player.z-glove.z)+106
    const scale=Math.min(w*.92/sx,h*.66/(sz*.74),7)
    const lens=d.lens={scale,origin:{x:cx,z:cz-480,y:530},project:(x,z,y=0)=>({x:w*.5+(x-cx)*scale,
      y:h*.51-((z-cz)*.74+y*.67)*scale,d:z+150,k:scale}),
      unproject:(x,y)=>({x:cx+(x-w*.5)/scale,z:cz+(h*.51-y)/(.74*scale)})}
    c.save()
    drawPark(c,w,h,lens,settings,game.fast,game.runTime)
    const play=fieldPlay(game)
    const f=play.defenders.find(p=>p.position===player.position)
    Object.assign(f,{x:pos.x,z:pos.z,run:gap(pos,player),speed:chase&&gap(pos,glove)>1?1:0})
    if(chase){
      f.heading=d.target??glove
      const p=lens.project(pos.x,pos.z),g=lens.project(glove.x,glove.z)
      const inRange=gap(pos,glove)<=d.reach
      c.save()
      c.setLineDash([5,6])
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(g.x,g.y)
      c.strokeStyle='#fff9';c.lineWidth=2;c.stroke();c.restore()
      for(const [a,r,color] of [[g,d.reach*scale,inRange?'#bdff34':'#ffcf61'],[p,Math.max(11,scale*2.3),'#85ecff']]){
        c.beginPath();c.ellipse(a.x,a.y,r,r*.74,0,0,2*Math.PI)
        c.fillStyle=color+'38';c.fill()
        c.lineWidth=3;c.strokeStyle=color;c.stroke()
      }
    }
    drawTeam(c,lens,play,settings.lights==='Floodlights')
    track(c,w,h,lens,play,result)
    if(game.pitch.conditions?.rain&&!game.fast&&!game.reducedMotion){c.scale(w/1672,h/941);rain(c,game.runTime,game.pitch.conditions)}
    c.restore()
  }
}
