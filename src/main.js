import { drawLoad, slowHitter } from './loadFrames.js'
import { drawFollow } from './followFrames.js'
import { RenderQuality } from './renderQuality.js'
import { ParkLighting } from './parkLight.js'
import { Arcade } from './arcade.js'
import { League, loadLeague, saveLeague } from './league.js'
import { Career, loadCareer, saveCareer, clearCareer } from './career.js'
import { moments, momentById } from './momentCatalog.js'
import { playerSettings } from './playerStyle.js'
import { showFlyover,skipFlyover,flyoverActive } from './flyover.js'
import { approach,departure,broadcast } from './broadcast.js'
import { PitchTiming, SWING_LEAD, bannerTiming } from './pitchTiming.js'
import { deliveryTime } from './delivery.js'
import './style.css'
import { Scene } from './scene.js'
import { Practice, pitchNames, barrel } from './practice.js'
import { TRACKED } from './statcast.js'
import { BP_COACH } from './roster.js'
import { evaluateSwing, makePitch, makesContact } from './physics.js'
import { fieldingLabel } from './infield.js'
import { initJolt } from './jolt.js'
import { sweepContact } from './sweep.js'
import { SWEEP_WINDOW } from './barrelPath.js'
import { pitchCue, movementRead } from './tips.js'
import { Session, umpireCall } from './stats.js'
import { BallparkAudio } from './audio.js'
import { Panels } from './panels.js'
import { $, byId, icon, number } from './icons.js'
import { Controller } from './controller.js'
import { boxPosition, impactTime, reachCenter } from './box.js'
import { PitchRecorder, CONTACT_HOLD_MS } from './recorder.js'
import { caught, distanceLabel, playClock, foulReplaySeconds, grounder, offWall, playDistance } from './flight.js'
import { playPosition } from './battedFlight.js'
import { HittingDrill } from './hittingDrill.js'
import { displayDrill } from './drillDisplay.js'
import './hittingDrill.css'
import './drillReport.css'
import { Situation, situations, situationPitch } from './situations.js'
import { MajorMoment, loadMoment, saveMoment } from './majorMoment.js'
import { displaySituation, updateBoard } from './situationView.js'
import { runnerClock } from './runnerClock.js'
import { liveScore as scoreAt } from './defense.js'
import './situationBoard.css'
import './situationView.css'
import './momentView.css'
import './gameSevenHUD.css'
import './broadcast.css'

import { weatherAt, weatherLabel } from './weather.js'
import { BaseCoach } from './baseCoachView.js'
import { FieldControl } from './fieldControl.js'
import { cpuSwing } from './pitching.js'
import { highlights,announcePlay,stopCall } from './gameReel.js'
const practice=new Practice()
const session=new Session()
const audio=new BallparkAudio()
const scene=new Scene($('#field'))
scene.drawLoad=drawLoad
scene.drawFollow=drawFollow
const lighting=new ParkLighting(scene.park)
scene.lighting=lighting
const recorder=new PitchRecorder($('#field'),lighting,audio)
const settings=practice.settings
const quality=new RenderQuality()
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let drill=null
let situation=null
const game={
  settings, playbackSpeed:1, live:false, pitch:null, result:null, swing:null, aim:{x:0,y:0}, path:0, t:-1,
  get conditions(){
    if(replay)return this.pitch?.conditions
    if(drill||situation&&!situation.state.league)return
    return weatherAt(this.settings,situation?.records.length??session.records.length)
  },
  get pitchOptions(){return situation?.preview??drill?.source.pitch??practice.pitchOptions},
  get replay(){return !!replay},
  get reducedMotion(){return reducedMotion.matches},
  get count(){return replay?.count??session.count},
  get scoreState(){
    if(!situation)return null
    if(this.runPlay&&!this.resolved)return this.runPlay.before.arcade?this.runPlay.before:scoreAt(this.runPlay,this.runTime)
    if(replay?.play)return this.resolved?replay.play.after:replay.play.before
    return situation.state
  },
  get coach(){
    if(situation)return false
    const recorded=replay??drill?.source
    return recorded?recorded.pitch.profile===BP_COACH.name:practice.profile===BP_COACH
  }
}
const panels=new Panels(practice,session,refresh,clearPlay,setVolume)
panels.replay=replayPitch
panels.reel=()=>{
  if(!situation||game.live)return
  const clips=highlights(situation.records)
  if(!clips.length)return
  game.reel={clips,index:0}
  replayPitch(clips[0],false,true)
}
panels.flyover=()=>{
  audio.unlock()
  audio.announce('welcome')
  showFlyover(settings,lighting.current,game.conditions)
}
panels.startDrill=startDrill
panels.startSituation=startSituation
panels.momentId='game7'
panels.momentSaves=new Map()
panels.momentWins=new Set()
for(const {id} of moments){
  const last=loadMoment(settings,undefined,id)
  if(last)panels.momentSaves.set(id,last)
  if(last?.state.status==='won')panels.momentWins.add(id)
  try{if(localStorage.getItem('batterbox.'+id+'.won'))panels.momentWins.add(id)}catch{}
}
// Restore the season on first access so an entire pitch log never delays
// the practice field. Before the debut, reflect changes from the locker.
let career
panels.getCareer=()=>{
  if(!career)career=loadCareer(settings)??new Career(settings)
  else if(career.season===1&&!career.games.length)career=new Career(settings)
  return career
}
panels.playCareer=playCareer
panels.equipCareer=id=>{
  if(career.equip(id))persistCareer()
}
panels.changeCareer=(nextSeason,deal)=>{
  if(nextSeason&&!career.nextSeason(deal))return
  if(situation?.state.career)exitSituation()
  if(nextSeason)persistCareer()
  else{
    career=new Career(settings)
    if(!clearCareer())notify('Career cleared only in this tab')
  }
  panels.show('career')
}
panels.canRecord=()=>recorder.supported
let league
panels.getLeague=()=>league??=loadLeague(settings)??new League()
panels.pitching=()=>{
  const season=panels.getLeague()
  if(!season.current('league'))panels.adjustLeague('league','play','both')
  open('league')
}
panels.arcade=new Arcade(settings)
function persistLeague(){
  if(!saveLeague(league)&&!league.storageWarning){
    league.storageWarning=true
    notify('Game progress saved in this tab only')
  }
}
panels.adjustLeague=(mode,side,club)=>{
  if(side)league.choose(mode,side,club)
  else{
    if(situation?.mode===mode)exitSituation()
    league.reset(mode)
  }
  persistLeague()
}
panels.compete=(mode,book,index,fresh)=>{
  if(game.live||drill)return
  const season=['league','playoffs'].includes(mode)
  const attempt=season?(book?league.games(mode)[index]:league.start(settings,mode)):
    book?panels.arcade.active(mode):panels.arcade.start(mode,fresh,settings)
  if(!attempt)return
  if(season&&!book)persistLeague()
  panels.close()
  enterGame(attempt,book||!!attempt.records.length)
  if(book&&!attempt.done)open('scorebook')
}
let replay=null, replayUntil=0, playedSwing=false
let impactAt,flightStarted,landedAt,fieldedAt
let pitchTiming,pendingPitch=null
let autoTimer, noticeTimer, releaseTime, released=false, lastVolume=80
let keys=new Set()
let lastInput=window.matchMedia?.('(pointer: coarse)').matches?'touch':'keyboard'
let tabFocus=false
const clamp=(v,a,b)=>Math.min(Math.max(v,a),b)

document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const action=$('#action')
const read=$('#read')
const banner=$('#result')
const root=$('#game')
const captain=new FieldControl(root,game,()=>situation,audio)
let fieldStick=null
const baseCoach=new BaseCoach(root,game,()=>situation)
$('#profileName').insertAdjacentHTML('afterend','<small id="weatherRead" hidden></small>')
const activePanel=()=>$('#panel').open
const pad=new Controller({
  aim:(x,y)=>{
    if(activePanel())return
    input('pad')
    fieldStick={x,z:-y}
    if(!game.mound||x||y)aim(x*14,-y*17)
  },
  path:tilt=>{if(tilt===0||(!activePanel()&&!replay))game.path=tilt},
  press:button=>{
    audio.unlock()
    input('pad')
    if(flyoverActive())return skipFlyover()
    if(game.highlight){
      if(button===1)return cancelHighlight()
      return
    }
    if(activePanel()){ panels.input(button); return }
    if(captain.input(button))return
    if(game.celebration&&(button===0||button===1||button===7))return endCelebration()
    if(drill&&button===1)return exitDrill()
    if(situation&&button===1)return exitSituation()
    if(baseCoach.input(button))return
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
      case 10: open('box'); break
      case 11: open('lab'); break
      case 12: open('roster'); break
      case 13: open('guide'); break
      case 14: changePitch(-1); break
      case 15: changePitch(1); break
    }
  },
  connection:connected=>{
    $('#controls').classList.toggle('connected',connected)
    panels.connected=connected
    if(connected||lastInput==='pad')input(connected?'pad':'keyboard')
    if(panels.view==='controls'&&activePanel())panels.show('controls')
    notify(connected?'Controller connected':'Controller disconnected')
  },
})
function input(device){
  if(device===lastInput)return
  lastInput=device
  hints()
}
function hints(){
  const pad=lastInput==='pad', touch=lastInput==='touch'
  root.dataset.input=pad?'pad':touch?'touch':'keyboard'
  $('#rosterKey').textContent=pad?'↑':'R'
  $('#box').title='Batter’s box ('+(pad?'L3':'J')+')'
  $('.a-key').textContent=replay?'▶':pad?(game.live?'RT':'A'):game.live?'Space':'Enter'
  $('#aimHint').innerHTML=game.settings.mode==='Simple'?icon('target')+' Auto aim'
    :pad?'<kbd class="stick">LS</kbd> Aim <kbd class="stick">RS</kbd> Path'
    :touch?'Drag to aim':'<kbd>← ↑ ↓ →</kbd> Aim <kbd>W / S</kbd> Path'
  $('#swingHint').innerHTML=pad?'<kbd class="trigger">RT</kbd> Swing'
    :touch?'Tap to swing':'<kbd>Space</kbd> Swing'
}
function notify(text,ms=2000){
  clearTimeout(noticeTimer)
  const el=$('.notification')
  el.textContent=text;el.hidden=false
  noticeTimer=setTimeout(()=>el.hidden=true,ms)
}
function setVolume(){
  audio.setParkMix(settings,situation?.state??session.count)
  // Closing a highlight can refresh the HUD while the tab is still hidden.
  audio.setVolume(document.hidden?0:settings.volume/100)
  const on=settings.volume>0
  $('#sound').innerHTML=icon(on?'sound':'mute')
  $('#sound').setAttribute('aria-label',on?'Mute':'Enable sound')
  $('#sound').title=(on?'Mute':'Enable sound')+' (M)'
  if(!on||!settings.commentary)stopCall()
  if(on)lastVolume=settings.volume
}
function score(){
  const {balls,strikes,outs,inning}=session.count
  const dots=(label,n,max)=>`<span>${label}${Array.from({length:max},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span>`
  const air=weatherLabel(game.conditions)
  $('#weatherRead').textContent=air
  $('#weatherRead').hidden=!air
  $('#count').innerHTML=dots('B',balls,3)+dots('S',strikes,2)+dots('O',outs,2)
  $('#count').setAttribute('aria-label',`Inning ${inning}, ${balls} balls, ${strikes} strikes, ${outs} outs. Session stats`)
  for(const field of ['pitches','swings','hits','hr']) byId(field).textContent=number(session.totals[field])
}
function showCamera(){
  const calibrated=game.settings.camera==='Calibrated'
  root.dataset.hitter=game.settings.camera==='Plate'&&game.settings.bat?game.settings.batter:''
  root.classList.toggle('calibrated',calibrated)
  const speed=replay?game.playbackSpeed:game.settings.speed
  $('#lab span').textContent=(calibrated?'Calibrated':'Pitch lab')+(calibrated||speed!==1?' · '+speed+'×':'')
}
let castBarrel, loadingContact
function prepareContact(){
  if(!game.settings.contactPhysics||loadingContact||castBarrel)return
  panels.setContactStatus('loading')
  loadingContact=initJolt().then(cast=>{
    castBarrel=cast
    panels.setContactStatus('ready')
  }).catch(()=>{
    if(drill?.settings.contactPhysics)exitDrill()
    if(situation)situation.settings.contactPhysics=false
    if(situation?.controls)situation.controls.contactPhysics=false
    settings.contactPhysics=false
    panels.setContactStatus('unavailable')
    practice.save()
    notify('3D contact unavailable · Standard contact active')
  })
}
function refresh(){
  prepareContact()
  if(drill||situation)return
  lighting.set(settings.lights,false,settings.park,settings.weather)
  if(!game.live)game.fast=settings.graphics==='Performance'
  const pitch=practice.pitchOptions
  const blind=practice.blind
  showCamera()
  const season=practice.season
  const recorded=practice.tracked||season
  const varies=season&&!practice.fixed
  $('#roster strong').textContent=season?'Game pitches · '+season.year:'Choose pitcher'
  $('#profileName').textContent=season?season.name:practice.tracked?'Statcast '+pitch.hand+'HP':practice.profile?.name||'Custom '+practice.hand+'HP'
  $('#mix').setAttribute('aria-pressed',String(blind))
  $('#pitchName').textContent=blind?'Hidden pitch':pitchNames[pitch.id]
  const group=varies&&!blind?season.pitches.find(item=>item.id===pitch.id):null
  $('#mph').textContent=blind?'—':group?group.mph.toFixed(1):pitch.mph
  $('#rpm').textContent=blind||varies||season&&pitch.savant.spin==null?'—':number(pitch.rpm)
  $('#attributes small').textContent=varies&&!blind?'Median':'Release'
  $('#slotLabel').textContent=varies?'Source':recorded?'To plate':'Arm slot'
  $('#armSlot').textContent=varies?season.year:recorded?Math.round(pitch.duration*1000)+' ms':pitch.armSlot+'°'
  $('#attributes').setAttribute('aria-label',recorded?'Tracked pitch details':'Adjust velocity, spin rate and arm slot')
  $('#mix').firstChild.nodeValue=practice.adaptive?'Adaptive':'Blind Mix'
  $('#mix').title=practice.adaptive?'Count and swing tendencies guide the next pitch (Q)':season?'Hide a sequence from the season (B)':'Hide a randomized pitch sequence (B)'
  root.classList.toggle('blind',blind)
  const simple=settings.mode==='Simple'
  $('#simple').setAttribute('aria-pressed',simple)
  $('#hard').setAttribute('aria-pressed',!simple)
  $('#box').classList.toggle('adjusted',!!(settings.boxUp||settings.boxIn))
  hints()
  read.hidden=!settings.tips||!game.result
  score()
  practice.save()
  setVolume()
}
function setPhase(live) {
  game.live=live
  game.celebration=null
  root.classList.remove('walkoff')
  root.classList.toggle('live',live)
  root.classList.remove('in-play')
  if(live){
    game.wallCalled=false
    game.runPlay=null
    game.runTime=0
    game.flightTime=0
    game.resolved=false
    game.connects=false
    game.resetAt=null
    impactAt=flightStarted=landedAt=fieldedAt=null
  }
  hints()
  $('#actionText').textContent=live?'Swing':pendingPitch?'Retry Pitch':situation?.done?'See result':
    situation&&!situation.records.length?'Play ball':drill||situation||session.totals.pitches?'Next Pitch':'Start Pitch'
  action.disabled=false
  baseCoach.update()
  captain.update()
}
function clearPlay({keepRetry=false,keepAnnouncement=false}={}){
  captain.cancel()
  fieldStick=null
  if(!keepRetry)pendingPitch=null
  cancelAuto()
  game.highlight=false
  root.classList.remove('highlight')
  if(!keepAnnouncement)audio.stopAnnouncement()
  replay=null
  game.settings=situation?.settings??drill?.settings??settings
  game.runPlay=null
  game.runTime=0
  recorder.cancel()
  game.pitch=game.result=game.swing=game.record=null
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
  if(game.live||drill)return
  if(situation){
    if(['stats','log','record'].includes(view))view='scorebook'
    if(!['scorebook','situations','moments','career','league','playoffs','arena','daily','derby'].includes(view))return
  }
  cancelAuto()
  keys.clear()
  game.path=0
  tabFocus=false
  captain.cancel()
  panels.padMode=lastInput==='pad'
  panels.show(view,view==='guide'&&game.result&&game.resolved?game.record:null)
}
function changePitch(delta) {
  if(game.live||drill||situation||practice.blind)return
  if(practice.tracked){
    const i=TRACKED.indexOf(practice.tracked)
    practice.useTrack(TRACKED[(i+TRACKED.length+delta)%TRACKED.length].key,false)
    clearPlay();refresh()
    return
  }
  const pitches=practice.repertoire
  const i=pitches.findIndex(p=>p.id===practice.id)
  practice.pickPitch(pitches[(i+pitches.length+delta)%pitches.length].id)
  clearPlay();refresh()
}
function toggleMix(){
  if(game.live||drill||situation)return
  practice.toggleBlind()
  clearPlay();refresh()
  notify(practice.adaptive?'Adaptive pitching on · Read the count':practice.blind?'Blind mix on · Pitches revealed after delivery':'Blind mix off')
}
function switchMode(to=settings.mode==='Simple'?'Hard':'Simple'){
  if(game.live||drill||situation||to===settings.mode)return
  settings.mode=to
  game.path=0
  clearPlay({keepRetry:true})
  refresh()
  notify(to==='Simple'?'Auto aim · Time your swing':lastInput==='pad'?'Left stick to aim · Right stick for path':lastInput==='touch'?'Drag to aim':'Arrows to aim · W / S for path · X to center')
}
function persistCareer(){
  if(!saveCareer(career)&&!career.storageWarning){
    career.storageWarning=true
    notify('Career progress saved in this tab only')
  }
}
function playCareer(index){
  if(game.live||drill)return
  const book=index!=null
  const season=panels.getCareer()
  const attempt=book?season.games[index]:season.start(settings)
  if(!attempt)return
  if(!book)persistCareer()
  enterGame(attempt,book||!!attempt.records.length)
  if(book&&!attempt.done)open('scorebook')
}
function startSituation(id,resume=false){
  if(game.live||drill)return
  let attempt
  if(momentById(id)){
    panels.momentId=id
    const fresh=new MajorMoment(settings,id)
    attempt=resume?panels.momentSaves.get(id):fresh
    if(!attempt)return
    if(resume)attempt.settings={...fresh.settings,batter:attempt.state.batter}
  }else{
    const scenario=situations.find(s=>s.id===id)
    if(!scenario)return
    attempt=new Situation(scenario,settings)
  }
  enterGame(attempt,resume)
}
function enterGame(attempt,resume){
  const paused=situation?situation.pausedPitch:pendingPitch
  situation=panels.situation=attempt
  situation.pausedPitch=paused
  root.classList.add('situational')
  root.classList.toggle('major',!!(attempt.state.moment||attempt.state.career||attempt.state.league))
  const {lights,park,weather}=attempt.settings
  lighting.set(lights,park==='Toronto',park,weather,attempt.state.moment)
  keys.clear()
  game.path=0
  clearPlay()
  showCamera()
  prepareContact()
  displaySituation(situation)
  audio.setParkMix(settings,situation.state)
  if(!resume)audio.announce(({9:'ninth',10:'tenth'})[attempt.state.inning]??'play')
  if(situation.done)open('scorebook')
}
function exitSituation(){
  stopCall()
  if(!situation)return
  audio.stopPitch()
  pendingPitch=situation.pausedPitch
  situation=panels.situation=null
  root.classList.remove('situational','major')
  keys.clear()
  game.path=0
  clearPlay({keepRetry:true})
  refresh()
}
function finishSituation(){
  const record=replay??situation.commit(game.pitch,game.result,game.swing,game.runPlay)
  if(!replay)announcePlay(record,settings)
  game.record=record
  const ruling=umpireCall({...record,call:record.play.title})
  if(ruling&&settings.umpire)audio.umpire(ruling,game.pitch.seed,game.result.swung)
  if(replay){
    displaySituation(situation,record,true)
    replayUntil=performance.now()+1500
    return
  }
  const {before,after}=record.play
  if(after.moment){
    panels.momentSaves.set(after.moment,situation)
    if(after.status==='won'){
      panels.momentWins.add(after.moment)
      try{localStorage.setItem('batterbox.'+after.moment+'.won','1')}catch{}
    }
    if(!saveMoment(situation)&&!situation.storageWarning){
      situation.storageWarning=true
      notify('Moment saved in this tab only')
    }
  }
  if(after.career)persistCareer()
  if(after.league)persistLeague()
  if(after.arcade)panels.arcade.save(situation)
  if(after.status==='won'||record.play.champion){
    // The score and save are final before the celebration begins. A skip,
    // hidden tab or delayed frame cannot score this play a second time.
    if(!document.hidden&&!game.reducedMotion){
      const play=record.play.champion?{...record.play,after:situation.state}:record.play
      game.celebration={start:performance.now(),play}
      root.classList.add('walkoff')
      updateBoard(play.after)
      return
    }
  }
  if(before.hitter!==after.hitter||record.play.between){
    // Retire the old swing before showing the next hitter on the other side.
    clearPlay({keepAnnouncement:true})
    prepareContact()
    showCamera()
  }else setPhase(false)
  displaySituation(situation,record)
  if(situation.done)open('scorebook')
}
function endCelebration(){
  if(!game.celebration)return
  setPhase(false)
  displaySituation(situation)
  open('scorebook')
}
function startDrill(record,fresh=false){
  if(drill||situation||game.live||!record)return
  const set=new HittingDrill(record,settings,{fresh})
  if(set.settings.contactPhysics&&panels.contactStatus==='unavailable'){
    notify('This drill needs 3D contact')
    return
  }
  // A paused delivery belongs to the matchup, even if we drill a
  // different pitch from history before retrying it.
  set.pausedPitch=pendingPitch
  drill=set
  root.classList.add('drilling')
  keys.clear()
  game.path=0
  clearPlay()
  showCamera()
  prepareContact()
  displayDrill(drill)
}
function exitDrill(){
  if(!drill)return
  audio.stopPitch()
  pendingPitch=drill.pausedPitch
  drill=null
  root.classList.remove('drilling')
  keys.clear()
  game.path=0
  clearPlay({keepRetry:true})
  refresh()
}
function finishAttempt(){
  drill.add(game.pitch,game.result,game.swing)
  if(drill.done){
    panels.lastDrill=drill
    exitDrill()
    open('drill')
    return
  }
  setPhase(false)
  displayDrill(drill,!game.result.swung)
}
function start(){
  if(game.live||activePanel())return
  if(situation?.done)return open('scorebook')
  audio.unlock()
  // Compile WebAssembly before the windup. Never delay a live pitch.
  if(game.settings.contactPhysics&&!castBarrel){
    const waiting=drill??situation
    loadingContact.then(()=>{if((drill??situation)===waiting)start()})
    return
  }
  if(settings.volume>0&&audio.context?.state==='suspended'&&lastInput==='pad'){
    notify('Click the field once to enable audio')
  }
  const command=game.mound&&!pendingPitch?captain.command():null
  if(game.mound&&!pendingPitch&&!command)return
  const pitch=pendingPitch??(drill?drill.next():situation?situation.next(command?{...situation.settings,command}:undefined):practice.next(session))
  beginDelivery(pitch,pendingPitch?.display.retries??0)
}
function selectGraphics(){
  const {display}=game.pitch
  game.fast=quality.start(settings.graphics,display.retries,settings.bat&&game.settings.camera==='Plate'&&slowHitter())
  display.graphics=game.fast?'Performance':'Detail'
}
function beginDelivery(pitch,retries){
  stopCall()
  cancelAuto()
  audio.setParkMix(settings,situation?.state??session.count)
  if(!game.opened&&!situation&&!drill&&!retries&&(pitch.windup??settings.windup)>=1.6)audio.announce('play')
  game.opened=true
  pendingPitch=replay=null
  const config=game.settings
  game.battingLine=situation?.state.career?situation.career.stats:null
  game.playbackSpeed=config.speed
  banner.hidden=read.hidden=true
  game.pitch=pitch
  pitch.mode=config.mode
  pitch.camera=config.camera
  pitch.stance=config.stance
  Object.assign(pitch,playerSettings(config))
  pitchTiming=new PitchTiming(pitch,config.speed,retries)
  pitch.display=pitchTiming.display
  selectGraphics()
  game.result=game.swing=game.record=null
  game.t=windupTime(-pitchDelay())
  if(config.mode==='Simple'||(lastInput==='pad'&&!pad.moving)) game.aim={x:0,y:0}
  released=false
  game.liveSince=performance.now()
  game.releaseTime=releaseTime=game.liveSince+pitchDelay()*1000
  setPhase(true)
  if(pitch.command){
    playedSwing=false
    game.swing=cpuSwing(situation,pitch)
    game.connects=!!game.swing&&makesContact(pitch,game.swing)
  }
  $('#stopAuto').hidden=!config.auto
}
// Keep the selected throw, including the exact tracked row, fatigue,
// rhythm and seed. Never pull a second pitch from practice for a retry.
function missedDelivery(){
  const pitch=game.pitch
  audio.stopPitch()
  const tries=++pitch.display.retries
  if(tries===1){
    beginDelivery(pitch,tries)
    notify('Flight skipped · Retrying the same pitch',pitchDelay()*1000-100)
  }else{
    // A machine that repeatedly misses the entire flight needs time
    // to recover. Suspend auto pitching until an explicit retry.
    pendingPitch=pitch
    clearPlay({keepRetry:true})
    banner.innerHTML='<strong>Pitch paused</strong><p>Flight skipped · Count unchanged</p><p>Retry when ready.</p>'
    banner.hidden=false
  }
}
function pitchDelay(){return game.pitch.windup??game.settings.windup}
function windupTime(dt){
  const {motion,delivery,rhythm}=game.pitch
  return deliveryTime(dt,pitchDelay(),motion,delivery,rhythm)
}
function timeAt(now){
  const dt=(now-releaseTime)/1000
  if(game.highlight&&dt>=0){
    const {time,rate}=approach(dt,game.swing?.impact?.time??impactTime(game.pitch))
    game.playbackSpeed=rate
    return time
  }
  return dt<0?windupTime(dt):dt*game.playbackSpeed
}
function replayPitch(record,save=false,highlight=false){
  if(game.live||!record||highlight&&!game.reel&&!record.result.contact)return
  stopCall()
  cancelAuto()
  audio.unlock()
  audio.stopAnnouncement()
  game.highlight=highlight
  root.classList.toggle('highlight',highlight)
  $('#closeHighlight span').textContent=save?'Cancel recording':'Close'
  game.pitch=record.play?situationPitch(record.pitch):makePitch(record.pitch)
  if(record.pitch.command)Object.assign(game.pitch,{command:record.pitch.command,defense:record.pitch.defense})
  if(record.play)updateBoard(record.play.before)
  game.fast=settings.graphics==='Performance'
  game.settings={...(situation?.settings??settings),...boxPosition(record.pitch),...playerSettings(record.pitch),mode:record.pitch.mode,batter:record.pitch.batter??settings.batter,
    camera:record.pitch.camera??settings.camera,stance:record.pitch.stance??'Balanced'}
  if(highlight)Object.assign(game.settings,{camera:'Plate',zone:false,aim:false,bat:true})
  if(game.reel){
    const {index,clips}=game.reel
    $('#closeHighlight span').textContent='Close reel · '+(index+1)+' / '+clips.length
    game.settings.replayCamera=['Broadcast','Third base','First base'][index]
  }
  game.swing=record.swing
  game.aim=record.swing&&record.pitch.mode==='Hard'?{x:record.swing.x,y:record.swing.y}:{x:0,y:0}
  game.result=null
  replay=record
  replayUntil=0
  game.playbackSpeed=.5
  showCamera()
  released=playedSwing=false
  banner.hidden=read.hidden=true
  game.t=windupTime(-pitchDelay())
  setPhase(true)
  game.connects=record.result.contact
  action.disabled=true
  $('#actionText').textContent=save?'Recording':'Replay · 0.5×'
  if(save&&!recorder.start()){
    notify('Recording unavailable in this browser')
    $('#closeHighlight span').textContent='Close'
    $('#actionText').textContent='Replay'
  }
  releaseTime=performance.now()+(highlight?480:pitchDelay()*1000)
}
function cancelHighlight(){
  game.reel=null
  stopCall()
  if(!game.highlight)return
  audio.stopPitch()
  audio.stopAnnouncement()
  recorder.cancel()
  endReplay()
}
async function endReplay(){
  replayUntil=0
  if(game.reel){
    const next=game.reel.clips[++game.reel.index]
    if(next){
      game.live=false
      return replayPitch(next,false,true)
    }
    game.reel=null
  }
  replay=null
  const highlight=game.highlight
  const recording=recorder.active?recorder.finish():null
  game.highlight=false
  root.classList.remove('highlight')
  if(situation){
    clearPlay({keepRetry:true})
    showCamera()
    displaySituation(situation)
    open('scorebook')
  }else{
    if(highlight)clearPlay({keepRetry:true})
    game.settings=settings
    game.aim={x:0,y:0}
    setPhase(false)
    refresh()
  }
  if(!recording)return
  try{
    const clip=await recording
    const link=document.createElement('a')
    link.href=URL.createObjectURL(clip)
    link.download='BatterBox-'+(highlight?'Highlight-':'')+Date.now()+(clip.type.startsWith('video/mp4')?'.mp4':'.webm')
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }catch{notify('Could not save the replay. Try Chrome or Edge.')}
}
function updateContact(aim){
  const {pitch,swing}=game
  Object.assign(swing,aim)
  if(swing.swept){
    swing.impact=sweepContact(pitch,swing,castBarrel)
  }
  game.connects=makesContact(pitch,swing)
}
function swing(){
  if(game.mound || !game.live || game.swing || replay || game.result)return
  const now=performance.now()
  const arcade=!!situation?.state.arcade
  const t=arcade?Math.round(Math.max(0,timeAt(now))*1000)/1000:timeAt(now)
  if(t>impactTime(game.pitch)+.04)return
  const {batter,batMph,contactPhysics,mode}=game.settings
  game.swing={time:t+SWING_LEAD,triggerMs:arcade?Math.round(t*1000):now-releaseTime,batter,batMph}
  if(contactPhysics)game.swing.swept=true
  updateContact(barrel(game.pitch,mode,game.aim,game.path))
  audio.swing()
  action.disabled=true
  $('#actionText').textContent='Swinging'
}
function atPlate(now){
  const {pitch,swing}=game
  if(!replay)quality.finish(settings.graphics,pitch.display,pitch.duration)
  if(swing?.impact)pitch.hitTime=swing.impact.time
  const r=game.result=evaluateSwing(pitch,swing)
  baseCoach.update()
  if(replay?.pitch.defense)Object.assign(r,{hit:replay.result.hit,bases:replay.result.bases,outcome:replay.result.outcome})
  if(situation){
    const play=game.runPlay=replay?.play??situation.plan(pitch,r)
    // Send the throw to the same bag in both the stadium and the inset.
    if(r.outfield&&!play.before.arcade){
      r.outfield.throws=play.throws
      r.outfield.endTime=Math.max(r.fielding.time,play.endTime)
    }
  }
  if(!r.contact){
    if(pitch.dirtTime!=null){
      audio.stopPitch()
      audio.dirtBounce({distance:1,sprayAngle:0,flight:pitch.position,flightTime:pitch.dirtTime})
    }else audio.catchBall(pitch.plateMph, pitch.seed)
    if(game.runPlay?.endTime>0){
      flightStarted=now
      root.classList.add('in-play')
      return
    }
    complete()
    return
  }
  // Pin the collision to the same render tick for both moving objects,
  // even when a frame boundary fell on either side of the plate.
  impactAt=now
  // The collision is visible for one rendered frame. Start live flight
  // on that same clock tick so the next draw shows the full exit speed.
  if(!replay)flightStarted=now
  game.t=impactTime(pitch)
  root.classList.add('in-play')
  audio.contact(r, pitch, swing)
  if(game.mound&&r.fair&&!r.clearsWall)captain.begin(now)
  if(settings.vibration&&!replay)pad.vibrate(r.quality)
}
function advanceRunners(elapsed,clock){
  const {result,runPlay,runTime:previous}=game
  const time=runnerClock(result,elapsed,!!replay,clock)
  game.runTime=Math.min(time,runPlay.endTime)
  const crossed=t=>previous<t&&game.runTime>=t
  if(result.clearsWall&&game.runTime<result.wallTime)return
  if(!previous||crossed(result.wallTime)||crossed(runPlay.endTime)||runPlay.moves.some(m=>crossed(m.end))){
    updateBoard(scoreAt(runPlay,game.runTime))
  }
  if(!result.outfield&&crossed(result.fielding?.time??result.catchTime))audio.fieldCatch(result)
  throwSounds(runPlay.throws,crossed)
  if(time<runPlay.endTime||clock&&!clock.finished)return
  landedAt??=elapsed
  if(elapsed-landedAt<.7)return
  game.resetAt=game.t
  complete()
}
function throwSounds(throws,crossed){
  for(const leg of throws)if(crossed(leg.arrival)){
    audio.fieldCatch({distance:Math.hypot(leg.to.x,leg.to.z),fieldAngle:Math.atan2(leg.to.x,leg.to.z)*180/Math.PI})
  }
}
function advanceFlight(now){
  const {result:r,pitch}=game
  if(flightStarted==null){
    if(now-impactAt<CONTACT_HOLD_MS||recorder.holdingImpact(now))return
    flightStarted=now
  }
  const real=(now-flightStarted)/1000
  const elapsed=game.highlight?departure(real):replay&&!r.fair?foulReplaySeconds(real):real
  const clock=playClock(r,elapsed,!!replay)
  game.t=impactTime(pitch)+elapsed
  const previous=game.flightTime
  game.flightTime=clock.time
  if(r.clearsWall&&previous<r.wallTime&&clock.time>=r.wallTime){
    audio.decision(r)
    game.wallCalled=true
  }
  if(r.outfield){
    const crossed=t=>previous<t&&clock.time>=t
    if(grounder(r)&&r.distance<35&&crossed(r.flightTime))audio.dirtBounce(r)
    const rebound=r.outfield.reboundTime
    if(rebound!=null&&crossed(rebound))audio.wallImpact(playPosition(r,rebound))
    if(crossed(r.fielding.time))audio.fieldCatch(r)
    if(!game.runPlay?.endTime)throwSounds(r.outfield.throws,crossed)
  }
  if(game.runPlay?.endTime>0)return advanceRunners(elapsed,clock)
  if(!clock.finished)return
  // Show even short, low drives at their last valid point before calling them.
  if(landedAt==null){
    landedAt=elapsed
    if(caught(r)&&!r.outfield)audio.fieldCatch(r)
    else if(!r.outfield&&grounder(r)&&r.distance<35)audio.dirtBounce(r)
  }
  // The first frame beyond the pickup can be late on slow devices.
  // Show the end of the play before the result replaces the chart.
  if(r.outfield){
    if(elapsed-landedAt<.55)return
  }else if(r.infieldEnd!=null){
    if(elapsed<r.infieldEnd)return
    if(fieldedAt==null){
      fieldedAt=elapsed
      if(r.roll&&r.fielding)audio.fieldCatch(r)
    }
    if(elapsed-fieldedAt<.42)return
  }else if(elapsed-landedAt<(r.rollTime??(offWall(r)?.65:r.distance>=35?.32:.46)))return
  flightStarted=now-elapsed*1000
  game.resetAt=game.t
  complete()
}
function complete(){
  const {pitch,swing,result:r}=game
  game.resolved=true
  if(game.runPlay?.runs)audio.crowdReaction({...r,hit:true})
  else if(r.contact)audio.crowdReaction(r)
  audio.decision(r,game.runPlay,game.wallCalled)
  root.classList.remove('in-play')
  if(game.highlight){
    game.record=replay
    if(game.reel)announcePlay(replay,settings)
    replayUntil=performance.now()+(game.reel?1950:2300)
    return
  }
  if(drill)return finishAttempt()
  if(situation)return finishSituation()
  const record=replay||session.add(pitch,r,swing)
  game.record=record
  const {call,count}=record
  const ruling=umpireCall(record)
  if(ruling && settings.umpire)audio.umpire(ruling, pitch.seed, r.swung)
  game.result.call=call
  score()
  const verdict=call||r.outcome
  const callText=ruling==='strike-three'?'Strike three':ruling==='ball-four'?'Ball four':
    ruling?(r.swung?'Strike · ':'')+'Count '+count.balls+'–'+count.strikes:''
  const timing=bannerTiming(record)
  const detail=r.swung&&!r.fair?r.description:''
  const wall=r.heightAtWall!=null
    ?(r.clearsWall?`Cleared the ${Math.round(r.wallDistance)} ft fence by ${(r.heightAtWall-r.wallHeight).toFixed(1)} ft`
      :`Hit the ${Math.round(r.wallDistance)} ft fence at ${r.heightAtWall.toFixed(1)} ft`):''
  const metric=(label,val)=>`<span><small>${label}</small><b>${val}</b></span>`
  banner.innerHTML=`<strong class="${r.hit||verdict==='Walk'?'accent':''}">${verdict}</strong>
    ${ruling?`<p class="ruling ${r.strike?'strike':'ball'}">${callText}</p>`:''}
    <p>${timing}${detail?' · '+detail:''}</p>
    ${r.contact?`<div class="contact">${metric('Exit velo',r.exitMph+' mph')}${metric('Launch',r.launchAngle+'°')}${metric(distanceLabel(r),playDistance(r)+' ft')}</div>`:''}
    ${wall?`<p class="wall-read">${wall}</p>`:''}
    ${r.fielding?`<p class="wall-read">${fieldingLabel(r)}</p>`:''}
    <p class="reveal">${pitchNames[pitch.id]} · ${pitch.mph} mph · ${pitch.savant&&pitch.savant.spin==null?'Spin unavailable':number(pitch.rpm)+' rpm'}</p>
    ${game.settings.camera==='Calibrated'||pitch.trackId||pitch.savant?`<p class="arrival">${pitch.plateMph.toFixed(1)} mph at plate · ${Math.round(pitch.duration*1000)} ms flight</p>`:''}
    <div class="result-actions">
      <button id="review">${icon('pulse')} Flight &amp; replay ${icon('right')}</button>
      <button id="startDrill" aria-keyshortcuts="5" title="Start a five-swing drill (5)">${icon('target')} 5-swing drill</button>
    </div>`
  $('#startDrill').onclick=()=>startDrill(record)
  $('#review').onclick=()=>{
    panels.index=session.records.indexOf(record)
    open('record')
  }
  banner.hidden=false
  read.innerHTML=`<b>${icon('idea')} Reading the ${pitchNames[pitch.id]} ${icon('open')}</b><span>${pitchCue(pitch,r)}</span><small>${movementRead(pitch)}</small>`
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
  if(captain.aim(x,y)||replay||game.settings.mode!=='Hard')return
  const center=reachCenter(game.settings)
  game.aim={x:clamp(x,Math.max(-15,center-15),Math.min(15,center+15)),y:clamp(y,-18,18)}
}
let last=performance.now()
function frame(now){
  if(game.celebration&&now-game.celebration.start>=2850)endCelebration()
  const gap=now-last
  if(!game.live&&!activePanel()&&!document.hidden)quality.sample(gap)
  const dt=clamp(gap/1000,0,.08)
  last=now
  pad.poll(now)
  if(!activePanel()){
    captain.frame(now)
    if(keys.size) {
      const dx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
      const dy=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))
      aim(game.aim.x+dx*dt*32,game.aim.y+dy*dt*32)
    }
    if(game.pitch){
      if(game.result?.contact){
        if(captain.run){
          if(captain.tick(now,keys,fieldStick))complete()
        }else if(!game.resolved)advanceFlight(now)
        else game.t=impactTime(game.pitch)+(now-flightStarted)/1000
      }else{
        game.t=timeAt(now)
        if(game.runPlay&&game.result&&!game.resolved)advanceRunners((now-flightStarted)/1000)
      }
      if(game.live&&!game.result){
        // A player may start before the first idle frame. Use the early
        // gather to finish calibrating, then lock quality before the stride.
        if(!replay&&!game.fast&&!quality.measured&&settings.graphics==='Auto'&&game.t<-.4){
          quality.sample(gap)
          selectGraphics()
        }
        // Commit the path as the bat enters the hitting zone. Later
        // inputs cannot turn an already passed ball into contact.
        const cut=game.swing
        if(!replay&&cut&&game.settings.mode==='Hard'&&game.t<=cut.time-(cut.swept?SWEEP_WINDOW:0)){
          const aim=barrel(game.pitch,'Hard',game.aim,game.path)
          if(aim.x!==cut.x||aim.y!==cut.y||aim.attack!==cut.attack)updateContact(aim)
        }
        if((replay||game.mound)&&game.swing&&!playedSwing&&game.t>=game.swing.time-SWING_LEAD){
          playedSwing=true
          audio.swing()
        }
        const end=game.connects?(cut.impact?.time??impactTime(game.pitch)):game.pitch.catchTime
        if(!replay&&pitchTiming.missed(game.t,end)){
          missedDelivery()
        }else{
          if(game.t>=0&&!released) {
            released=true
            audio.pitch(Math.max(.01,game.pitch.duration-game.t)/game.playbackSpeed,game.pitch.mph,game.pitch.rpm)
          }
          if(game.t>=end)atPlate(now)
        }
      }
    }
  }
  if(activePanel()&&panels.box){
    // Preview the actual stance at a fixed scale, including when a
    // previous result is on screen or the player uses the eye camera.
    scene.render({settings:{...settings,previewWidth:scene.park.clientWidth,camera:'Plate',bat:true,aim:false},
      pitchOptions:game.pitchOptions,coach:game.coach,aim:{x:0,y:0},path:0,t:-1},now)
  }else if(captain.run){
    captain.draw(scene)
  }else if(!activePanel()||scene.resized){
    const drewPitch=scene.render(game,now)
    broadcast(scene,game,now)
    if(drewPitch&&game.live&&!replay)pitchTiming.drawn(game.t)
  }
  if(recorder.active)recorder.frame(game,{showScore:game.resolved,impact:game.result?.contact&&game.flightTime===0,pan:scene.pan/scene.w})
  if(replay&&replayUntil&&now>=replayUntil)endReplay()
  requestAnimationFrame(frame)
}
const surfaces={box:'box',lab:'lab',controls:'controls',settings:'settings',selectPitch:'pitches',roster:'roster',tune:'tune',attributes:'tune',counts:'stats',log:'log',count:'stats',session:'stats',read:'guide'}
for(const [id,key] of Object.entries(surfaces))byId(id).onclick=()=>open(key)
$('#mix').onclick=toggleMix
$('#simple').onclick=()=>switchMode('Simple')
$('#hard').onclick=()=>switchMode('Hard')
$('#stopAuto').onclick=stopAuto
$('#exitDrill').onclick=exitDrill
$('#exitSituation').onclick=exitSituation
$('#seeRecap').onclick=endCelebration
$('#closeHighlight').onclick=cancelHighlight
$('#situations').onclick=()=>open('situations')
$('#situationBoard').onclick=$('#situationCard').onclick=()=>open('scorebook')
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
  tabFocus=false
  input(e.pointerType==='touch'?'touch':'mouse')
},true)
const field=$('#field')
function point(e){
  if(captain.run){if(e.buttons||e.type==='pointerdown')captain.point(e.clientX,e.clientY);return}
  if(game.mound&&!e.buttons&&e.type!=='pointerdown')return
  const a=scene.fromScreen(e.clientX,e.clientY)
  if(Math.abs(a.x)<19&&Math.abs(a.y)<22){
    input(e.pointerType==='touch'?'touch':'mouse')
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
  if(game.highlight&&!['KeyM','KeyF','Tab'].includes(e.code)){
    if(e.code==='Escape'){
      e.preventDefault()
      cancelHighlight()
    }
    return
  }
  if(e.code==='Tab'){tabFocus=true;return}
  // Only explicit Tab navigation gives a HUD button the next activation.
  // A previous click on Hard or Mute must never eat the first Space.
  const activate=e.code==='Space'||e.code==='Enter'||e.code==='NumpadEnter'
  if(game.celebration&&(activate||e.code==='Escape')){
    e.preventDefault()
    if(!e.repeat)endCelebration()
    return
  }
  if(activate&&tabFocus&&!game.live&&document.activeElement?.tagName==='BUTTON'&&document.activeElement!==action)return
  if(activate||e.code.startsWith('Arrow'))e.preventDefault()
  if(e.repeat)return
  tabFocus=false
  input('keyboard')
  if(captain.input(e.code)||baseCoach.input(e.code)){e.preventDefault();return}
  if(e.code.startsWith('Arrow')){
    keys.add(e.code)
    const dx=Number(e.code==='ArrowRight')-Number(e.code==='ArrowLeft')
    const dy=Number(e.code==='ArrowUp')-Number(e.code==='ArrowDown')
    aim(game.aim.x+dx,game.aim.y+dy)
    return
  }
  if(!replay&&(e.code==='KeyW'||e.code==='KeyS')){
    keys.add(e.code)
    keyboardPath()
    return
  }
  switch(e.code){
    case 'NumpadEnter':
    case 'Enter': start();break
    case 'Space': game.live?swing():start();break
    case 'KeyX': aim(0,0);break
    case 'BracketLeft': changePitch(-1);break
    case 'BracketRight': changePitch(1);break
    case 'KeyT': open('stats');break
    case 'KeyO': open('settings');break
    case 'KeyJ': open('box');break
    case 'KeyL': open('locker');break
    case 'KeyI':
      if(!game.live&&!drill){
        const contact=(situation??session).records.findLast(r=>r.result.contact)
        if(contact)replayPitch(contact,false,true)
        else notify('Make contact to see a highlight')
      }
      break
    case 'KeyK': open('lab');break
    case 'Digit0': case 'Numpad0': if(!game.live&&!drill)panels.pitching();break
    case 'Digit1': case 'Numpad1': open('league');break
    case 'Digit2': case 'Numpad2': open('playoffs');break
    case 'Digit3': case 'Numpad3': open('daily');break
    case 'Digit4': case 'Numpad4': open('derby');break
    case 'Digit6': case 'Numpad6': open('arena');break
    case 'Digit7':
    case 'Numpad7': open('moments');break
    case 'Digit8':
    case 'Numpad8': open('career');break
    case 'Digit9':
    case 'Numpad9': open('situations');break
    case 'Digit5':
    case 'Numpad5':
      if(!game.live&&!drill&&!situation){
        const record=game.record??session.records.at(-1)
        if(record)startDrill(record)
        else notify('Face a pitch first')
      }
      break
    case 'KeyV':
      if(situation)return open('scorebook')
      if(session.records.length){
        panels.index=session.records.length-1
        open('record')
      }else if(!game.live)notify('Take a pitch or swing to begin')
      break
    case 'KeyM': $('#sound').click();break
    case 'KeyF': $('#fullscreen').click();break
    case 'KeyQ': open('strategy');break
    case 'KeyP': open('tune');break
    case 'KeyC': open('controls');break
    case 'KeyH': open('log');break
    case 'KeyB': toggleMix();break
    case 'KeyD': switchMode();break
    case 'KeyG': open('guide');break
    case 'KeyR': open('roster');break
    case 'Escape': drill?exitDrill():situation?exitSituation():stopAuto();break
  }
})
function keyboardPath(){
  game.path=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
}
document.addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(e.code==='KeyW'||e.code==='KeyS')keyboardPath()
})
window.addEventListener('blur',()=>{keys.clear();game.path=0})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    cancelAuto()
    audio.stopPitch()
    audio.setVolume(0)
    captain.cancel()
    stopCall()
    if(game.highlight)return cancelHighlight()
    if(game.live){
      if(situation){
        if(game.celebration)return endCelebration()
        if(captain.run)captain.resolve(performance.now())
        if(!replay&&game.result&&!game.resolved)complete()
        else{
          clearPlay({keepRetry:true})
          showCamera()
          displaySituation(situation)
        }
        return
      }
      if(drill){
        if(game.result?.contact)complete()
        else{
          clearPlay()
          displayDrill(drill)
        }
        return
      }
      if(!replay&&game.result?.contact&&!game.resolved){
        session.add(game.pitch,game.result,game.swing)
        score()
      }
      // Resume an interrupted take from the same windup, with fresh
      // swing input. Already committed contact stays on the scorecard.
      if(!replay&&!game.result)pendingPitch=game.pitch
      clearPlay({keepRetry:true})
    }
  }else setVolume()
})
refresh()
setPhase(false)
// A copied room link can also arrive as a same-document navigation.
// Never interrupt an active delivery or switch a drill out from under it.
function openRoute(){
  if(game.live||drill)return
  const route=location.hash.slice(1)
  if(route==='pitching')return panels.pitching()
  if(route==='pitch-lab')return open('lab')
  if(['situations','league','playoffs','daily','derby','arena','career'].includes(route))return open(route)
  if(route.startsWith('match/')){
    const ready=panels.arcade.loadRoom(route.slice(6))
    open('arena')
    ready.then(()=>{
      if(location.hash==='#'+route&&activePanel()&&panels.view==='arena')panels.show('arena')
    })
  }else if(route==='moments'||route.startsWith('moments/')){
    panels.momentId=momentById(route.split('/')[1])?.id??'game7'
    open('moments')
  }
}
window.addEventListener('hashchange',openRoute)
openRoute()
requestAnimationFrame(frame)
