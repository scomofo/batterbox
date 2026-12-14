import './style.css'
import { Scene } from './scene.js'
import { Practice, pitchNames, barrel } from './practice.js'
import { evaluateSwing, makePitch } from './physics.js'
import { TIPS } from './tips.js'
import { Session } from './stats.js'
import { BallparkAudio } from './audio.js'
import { Panels } from './panels.js'
import { $, byId, icon, number } from './icons.js'
import { Controller } from './controller.js'
import { PitchRecorder } from './recorder.js'

const practice=new Practice()
const session=new Session()
const audio=new BallparkAudio()
const scene=new Scene($('#field'))
const recorder=new PitchRecorder($('#field'),$('.stadium'),audio)
const settings=practice.settings
const game={
  settings, live:false, pitch:null, result:null, swing:null, aim:{x:0,y:0}, path:0, t:-1,
  get pitchOptions(){return practice.pitchOptions}
}
const panels=new Panels(practice,session,refresh,clearPlay,setVolume)
panels.replay=replayPitch
panels.canRecord=()=>recorder.supported
let replay=null, replayUntil=0, playbackSpeed=1, playedSwing=false
let autoTimer, noticeTimer, releaseTime, released=false, lastVolume=80
let keys=new Set()
let lastInput='pad'
const clamp=(v,a,b)=>Math.min(Math.max(v,a),b)

document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const action=$('#action')
const read=$('#read')
const banner=$('#result')
const root=$('#game')
const activePanel=()=>$('#panel').open
const pad=new Controller({
  aim:(x,y)=>{if(!activePanel()){lastInput='pad';aim(x*14,-y*17)}},
  path:tilt=>{if(tilt===0||(!activePanel()&&!replay))game.path=tilt},
  press:button=>{
    audio.unlock()
    lastInput='pad'
    if(activePanel()){ panels.input(button); return }
    switch(button){
      case 0: game.live?swing():start(); break
      case 1: if(!game.live)toggleMix(); else stopAuto(); break
      case 2: open('tune'); break
      case 3: open('stats'); break
      case 4: changePitch(-1); break
      case 5: changePitch(1); break
      case 6: switchMode(); break
      case 7: swing(); break
      case 8: open('controls'); break
      case 9: open('settings'); break
      case 12: open('roster'); break
      case 13: open('guide'); break
      case 14: changePitch(-1); break
      case 15: changePitch(1); break
    }
  },
  connection:connected=>{
    $('#controls').classList.toggle('connected',connected)
    panels.connected=connected
    if(panels.view==='controls'&&activePanel())panels.show('controls')
    notify(connected?'Controller connected':'Controller disconnected')
  },
})
function notify(text,ms=2000){
  clearTimeout(noticeTimer)
  const el=$('.notification')
  el.textContent=text;el.hidden=false
  noticeTimer=setTimeout(()=>el.hidden=true,ms)
}
function setVolume(){
  audio.setVolume(settings.volume/100)
  const on=settings.volume>0
  $('#sound').innerHTML=icon(on?'sound':'mute')
  $('#sound').setAttribute('aria-label',on?'Mute':'Enable sound')
  $('#sound').title=(on?'Mute':'Enable sound')+' (M)'
  if(on)lastVolume=settings.volume
}
function score(){
  const {balls,strikes,outs,inning}=session.count
  const dots=(label,n,max)=>`<span>${label}${Array.from({length:max},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`
  $('#count').innerHTML=dots('B',balls,3)+dots('S',strikes,2)+dots('O',outs,2)
  $('#count').setAttribute('aria-label',`Inning ${inning}, ${balls} balls, ${strikes} strikes, ${outs} outs. Session stats`)
  for(const field of ['pitches','swings','hits','hr']) byId(field).textContent=number(session.totals[field])
}
function refresh(){
  const pitch=practice.pitchOptions
  const blind=practice.blind
  $('#profileName').textContent=practice.profile?.name||'Custom '+practice.hand+'HP'
  $('#mix').setAttribute('aria-pressed',String(blind))
  $('#pitchName').textContent=blind?'Hidden pitch':pitchNames[pitch.id]
  $('#mph').textContent=blind?'—':pitch.mph
  $('#rpm').textContent=blind?'—':number(pitch.rpm)
  $('#armSlot').textContent=pitch.armSlot+'°'
  root.classList.toggle('blind',blind)
  const simple=settings.mode==='Simple'
  $('#simple').setAttribute('aria-pressed',simple)
  $('#hard').setAttribute('aria-pressed',!simple)
  $('#aimHint').innerHTML=simple?icon('target')+' Auto aim':'<kbd class="stick">LS</kbd> Aim <kbd class="stick">RS</kbd> Path'
  read.hidden=!settings.tips||!game.result
  score()
  practice.save()
  setVolume()
}
function setPhase(live) {
  game.live=live
  root.classList.toggle('live',live)
  $('.a-key').textContent=live?'RT':'A'
  $('#actionText').textContent=live?'Swing':session.totals.pitches?'Next Pitch':'Start Pitch'
  action.disabled=false
}
function clearPlay(){
  cancelAuto()
  replay=null
  game.settings=settings
  recorder.cancel()
  game.pitch=game.result=game.swing=null
  game.t=-1
  game.aim={x:0,y:0}
  banner.hidden=read.hidden=true
  setPhase(false)
}
function cancelAuto(){
  clearTimeout(autoTimer)
  $('#stopAuto').hidden=true
}
function stopAuto(){
  cancelAuto()
  settings.auto=false
  practice.save()
}
function open(view){
  if(game.live)return
  cancelAuto()
  keys.clear()
  panels.show(view)
}
function changePitch(delta) {
  if(game.live||practice.blind)return
  const pitches=practice.repertoire
  const i=pitches.findIndex(p=>p.id===practice.id)
  practice.pickPitch(pitches[(i+pitches.length+delta)%pitches.length].id)
  clearPlay();refresh()
}
function toggleMix(){
  if(game.live)return
  practice.toggleBlind()
  clearPlay();refresh()
  notify(practice.blind?'Blind mix on · Pitches revealed after delivery':'Blind mix off')
}
function switchMode(to=settings.mode==='Simple'?'Hard':'Simple'){
  if(game.live||to===settings.mode)return
  settings.mode=to
  game.path=0
  clearPlay()
  refresh()
  notify(to==='Simple'?'Auto aim · Time your swing':'Manual aim · Left stick to aim, right stick for path')
}
function start(){
  if(game.live||activePanel())return
  audio.unlock()
  if(settings.volume>0&&audio.context?.state==='suspended'&&lastInput==='pad'){
    notify('Click the field once to enable audio')
  }
  cancelAuto()
  replay=null
  game.settings=settings
  playbackSpeed=settings.speed
  banner.hidden=read.hidden=true
  game.pitch=practice.next()
  game.pitch.mode=settings.mode
  game.pitch.batter=settings.batter
  game.result=game.swing=null
  game.t=-1
  if(settings.mode==='Simple'||(lastInput==='pad'&&!pad.moving)) game.aim={x:0,y:0}
  released=false
  releaseTime=performance.now()+1000
  setPhase(true)
  $('#stopAuto').hidden=!settings.auto
}
function timeAt(now){
  const dt=(now-releaseTime)/1000
  return dt<0?dt:dt*playbackSpeed
}
function replayPitch(record,save){
  cancelAuto()
  audio.unlock()
  game.pitch=makePitch(record.pitch)
  game.settings={...settings,mode:record.pitch.mode,batter:record.pitch.batter??settings.batter}
  game.swing=record.swing
  game.aim=record.swing&&record.pitch.mode==='Hard'?{x:record.swing.x,y:record.swing.y}:{x:0,y:0}
  game.result=null
  replay=record
  replayUntil=0
  playbackSpeed=save?1:.5
  released=playedSwing=false
  banner.hidden=read.hidden=true
  game.t=-1
  setPhase(true)
  action.disabled=true
  $('.a-key').textContent='▶'
  $('#actionText').textContent=save?'Recording':'Replay · 0.5×'
  if(save&&!recorder.start()){
    notify('Recording unavailable in this browser')
    $('#actionText').textContent='Replay'
  }
  releaseTime=performance.now()+1000
}
async function endReplay(){
  replayUntil=0
  replay=null
  game.settings=settings
  game.aim={x:0,y:0}
  setPhase(false)
  if(!recorder.active)return
  try{
    const clip=await recorder.finish()
    const link=document.createElement('a')
    link.href=URL.createObjectURL(clip)
    link.download='BatterBox-'+Date.now()+(clip.type.startsWith('video/mp4')?'.mp4':'.webm')
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }catch{notify('Could not save the replay. Try Chrome or Edge.')}
}
function swing(){
  if(!game.live || game.swing || replay)return
  const t=timeAt(performance.now())
  if(t>game.pitch.duration+.04)return
  game.swing={time:t+.12,...barrel(game.pitch,settings.mode,game.aim,game.path),batter:settings.batter,batMph:settings.batMph}
  audio.swing()
  action.disabled=true
  $('#actionText').textContent='Swinging'
}
function complete(){
  const {pitch,swing}=game
  const r=game.result=evaluateSwing(pitch,swing)
  if(r.contact) audio.contact(r)
  else audio.catchBall(pitch.plateMph)
  if(settings.vibration&&r.contact)pad.vibrate(r.quality)
  const record=replay||session.add(pitch,r,swing)
  const {call}=record
  game.result.call=call
  score()
  const verdict=call||r.outcome
  const timing=r.swung?(r.timing+' · '+Math.abs(r.timingMs)+' ms'+(r.timingMs===0||Math.abs(r.timingMs)>35?'':r.timingMs<0?' early':' late')):r.description
  const detail=r.swung&&!r.contact?r.description:call?r.outcome:''
  const metric=(label,val)=>`<span><small>${label}</small><b>${val}</b></span>`
  banner.innerHTML=`<strong class="${r.hit||verdict==='Walk'?'accent':''}">${verdict}</strong>
    <p>${timing}${detail?' · '+detail:''}</p>
    ${r.contact?`<div class="contact">${metric('Exit velo',r.exitMph+' mph')}${metric('Launch',r.launchAngle+'°')}${metric('Carry',r.distance+' ft')}</div>`:''}
    <p class="reveal">${pitchNames[pitch.id]} · ${pitch.mph} mph · ${number(pitch.rpm)} rpm</p>
    <button id="review">${icon('pulse')} Flight &amp; replay ${icon('right')}</button>`
  $('#review').onclick=()=>{
    panels.index=session.records.indexOf(record)
    open('record')
  }
  banner.hidden=false
  read.innerHTML=`<b>${icon('idea')} Reading the ${pitchNames[pitch.id]} ${icon('open')}</b><span>${TIPS[pitch.id]}</span>`
  read.hidden=!settings.tips
  if(replay){
    replayUntil=performance.now()+1800
    return
  }
  setPhase(false)
  if(settings.auto) {
    $('#stopAuto').hidden=false
    autoTimer=setTimeout(start,3500)
  }
}
function aim(x,y){
  if(!replay&&settings.mode==='Hard') game.aim={x:clamp(x,-15,15),y:clamp(y,-18,18)}
}
let last=performance.now()
function frame(now){
  const dt=clamp((now-last)/1000,0,.08)
  last=now
  pad.poll(now)
  if(!activePanel()){
    if(keys.size) {
      const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
      const dy=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
      aim(game.aim.x+dx*dt*32,game.aim.y+dy*dt*32)
    }
    if(game.pitch){
      game.t=timeAt(now)
      if(game.live&&!game.result){
        if(!replay&&game.swing&&settings.mode==='Hard'&&game.t<=game.swing.time){
          Object.assign(game.swing,barrel(game.pitch,'Hard',game.aim,game.path))
        }
        if(replay&&game.swing&&!playedSwing&&game.t>=game.swing.time-.12){
          playedSwing=true
          audio.swing()
        }
        if(game.t>=0&&!released) {
          released=true
          audio.pitch(Math.max(.01,game.pitch.duration-game.t)/playbackSpeed,game.pitch.mph,game.pitch.rpm)
        }
        if(game.t>=game.pitch.duration+(game.swing?0:.035))complete()
      }
    }
  }
  scene.render(game,now)
  if(recorder.active)recorder.frame(game)
  if(replay&&replayUntil&&now>=replayUntil)endReplay()
  requestAnimationFrame(frame)
}
const surfaces={controls:'controls',settings:'settings',selectPitch:'pitches',roster:'roster',tune:'tune',attributes:'tune',counts:'stats',log:'log',count:'stats',session:'stats',read:'guide'}
for(const [id,key] of Object.entries(surfaces))byId(id).onclick=()=>open(key)
$('#mix').onclick=toggleMix
$('#simple').onclick=()=>switchMode('Simple')
$('#hard').onclick=()=>switchMode('Hard')
$('#stopAuto').onclick=stopAuto
$('#sound').onclick=()=>{
  settings.volume=settings.volume?0:lastVolume
  setVolume();practice.save()
}
$('#fullscreen').onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{notify('Fullscreen is unavailable in this browser')}
}
document.addEventListener('fullscreenchange',()=>{
  const full=!!document.fullscreenElement
  $('#fullscreen').innerHTML=icon(full?'window':'fullscreen')
  $('#fullscreen').title=full?'Exit fullscreen (F)':'Enter fullscreen (F)'
  $('#fullscreen').setAttribute('aria-label',$('#fullscreen').title)
})
action.onpointerdown=e=>{if(e.button===0&&game.live)swing()}
action.onclick=e=>{if(game.live)swing();else if(!action.disabled)start()}
document.addEventListener('pointerdown',e=>{
  audio.unlock()
  if(e.pointerType!=='touch')lastInput='mouse'
},true)
const field=$('#field')
function point(e){
  const a=scene.fromScreen(e.clientX,e.clientY)
  if(Math.abs(a.x)<19&&Math.abs(a.y)<22){
    lastInput='mouse'
    aim(a.x,a.y)
  }
}
field.onpointermove=point
field.onpointerdown=e=>{
  point(e)
  if(e.button===0&&e.pointerType!=='touch')swing()
}
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return
  audio.unlock()
  if(activePanel())return
  if(!replay&&(e.code==='KeyW'||e.code==='KeyS')){game.path=e.code==='KeyW'?1:-1;return}
  if(e.code.startsWith('Arrow')) {
    e.preventDefault();lastInput='keyboard';keys.add(e.code);return
  }
  if(e.code==='Tab')return
  if((e.code==='Space'||e.code==='Enter') && document.activeElement.matches('button:focus-visible')&&!game.live&&document.activeElement!==action) return
  if(e.code==='Space'||e.code==='Enter') e.preventDefault()
  if(e.repeat)return
  lastInput='keyboard'
  switch(e.code){
    case 'Enter': start();break
    case 'Space': game.live?swing():start();break
    case 'KeyM': $('#sound').click();break
    case 'KeyF': $('#fullscreen').click();break
    case 'KeyP': open('tune');break
    case 'KeyC': open('controls');break
    case 'KeyH': open('log');break
    case 'KeyB': toggleMix();break
    case 'KeyD': switchMode();break
    case 'KeyG': open('guide');break
    case 'KeyR': open('roster');break
    case 'Escape': stopAuto();break
  }
})
document.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(e.code==='KeyW'||e.code==='KeyS')game.path=0
})
window.addEventListener('blur',()=>{keys.clear();game.path=0})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancelAuto()
    audio.stopPitch()
    audio.setVolume(0)
    if(game.live)clearPlay()
  }else setVolume()
})
refresh()
setPhase(false)
requestAnimationFrame(frame)
