import { weatherAt, weatherLabel } from './weather.js'
import { releaseLabel } from './pitching.js'
import { $, icon, esc } from './icons.js'
import { pitchNames } from './practice.js'
import { swingTiming } from './pitchTiming.js'
import { situations, openingState } from './situations.js'
import { arcadeBoard, arcadeCard, arcadeBanner } from './arcadeView.js'
import { situationBoard } from './situationBoard.js'
import { matchup, ordinal } from './matchup.js'

export function situationMenu(){
  const cards=situations.map(s=>{
    const state=openingState(s)
    const count=state.strikes?' · '+state.balls+'–'+state.strikes+' count':''
    const score=state.home===state.away?'Tied '+state.home+'–'+state.away:'Down '+state.home+'–'+state.away
    const bases=['first','second','third'].filter((_,i)=>state.bases[i])
    const on=bases.length===3?'Bases loaded':bases.join(' and ')+' occupied'
    const diamonds=state.bases.map(occupied=>'<i class="'+(occupied?'on':'')+'"></i>').join('')
    return `<button class="situation-option" data-scenario="${s.id}">
      <span class="situation-bags" role="img" aria-label="${on}">${diamonds}</span>
      <span><b>${s.name}</b><small>${score} · ${s.outs} out${s.outs===1?'':'s'}${count}</small>
      <span>${s.goal}</span></span>${icon('right')}</button>`
  }).join('')
  return `<div class="situation-intro"><small>Bottom of the ninth</small>
    <strong>Win it at home</strong>
    <p>Take the lead before the third out. Runners advance automatically.</p></div>
    <div class="situation-options">${cards}</div>
    <p class="note">Face a right-handed closer with your current batting controls. Retries repeat the same pitches. Practice stats stay separate.</p>`
}

export function updateBoard(state){
  $('#situationBoard').innerHTML=state.arcade?arcadeBoard(state):situationBoard(state)
  const tag=$('#momentStatus')
  if(state.league){
    const {roundName,game,hitter,pitcher,mode}=state.league
    tag.dataset.source='career'
    tag.textContent=(mode==='playoffs'?roundName+' G'+game:'No. '+state.hitter)+' · '+hitter+' vs '+pitcher
  }else if(state.career){
    const {tier,game,pa}=state.career
    tag.dataset.source='career'
    tag.textContent=tier+' · Game '+game+' · PA '+pa+' of 3'
  }else if(state.moment){
    const match=matchup(state)
    tag.dataset.source=state.source
    tag.textContent=match.year+' · Game '+match.game+' · '+(state.source==='recorded'?'Recorded':'Simulated')+' · '+state.batter+'HB'
  }
}

export function displaySituation(attempt,record=attempt.records.at(-1),replaying=false){
  const {name,scenario,settings,records}=attempt
  const state=replaying?record.play.after:attempt.state
  updateBoard(state)
  if(state.arcade){
    const round=replaying?{...attempt,state,done:state.status!=='live'}:attempt
    $('#situationCard').innerHTML=arcadeCard(round)
    $('#result').innerHTML=arcadeBanner(round,record)
    $('#result').hidden=false
    return
  }
  const needed=state.away-state.home+1
  const summary=state.status!=='live'?({won:'Walk-off win',tied:'Still tied',lost:'Game over'})[state.status]:
    needed===1?'1 run to win':needed+' runs to win'
  const career=state.career
  const headline=state.league?state.league.hitter+' · '+state.batter+'HB vs '+state.league.hand+'HP':career?(state.status==='live'?'Bottom '+ordinal(state.inning)+' · '+career.hand+'HP':{won:'Win',lost:'Loss',tied:'Tie'}[state.status]):
    state.moment&&state.status==='live'?
    'Hitter '+state.hitter+' · '+(state.batter==='L'?'Left':'Right')+'-handed':summary
  const line=career&&!replaying?attempt.stats:null
  const weather=weatherLabel(replaying?record.pitch.conditions:weatherAt(settings,records.length))
  const today=state.league&&weather?weather:line&&line.pa?'Today · '+line.hits+' for '+line.atBats+' · '+line.rbi+' RBI':name
  $('#situationCard').innerHTML=`<span>${icon('trophy')}${esc(today)}</span><b>${esc(headline)}</b>
    <span>${icon('history')} Pitch log · ${records.length} ${icon('right')}</span>`
  const banner=$('#result')
  if(!record){
    if(state.top){
      banner.innerHTML=`<strong class="accent">${esc(name)}</strong><p>${esc(scenario.goal)}</p>
        <p class="reveal">Pick a pitch · Aim · Release in the green</p>`
      banner.hidden=false
      return
    }
    const hand=matchup(state).hand??'R'
    banner.innerHTML=`<strong class="accent">${esc(name)}</strong><p>${esc(career?career.scouting:scenario.goal)}</p>
      <p class="reveal">${hand}HP · ${esc(settings.mode)} · ${settings.speed}× · ${settings.contactPhysics?'3D':'Standard'} contact</p>`
  }else{
    const {pitch,play,result}=record
    const timing=pitch.command?' · '+releaseLabel(pitch.command):result.swung?' · '+swingTiming(record).label:''
    const runs=play.runs?' · +'+play.runs:''
    const type=state.moment?'':pitchNames[pitch.id]+' · '
    const branch=(career||state.league)&&play.between&&!replaying?
      '<p class="career-between">'+esc(play.between)+'</p>':state.moment&&state.source!==play.before.source?
      '<p class="moment-switch">The inning changed. Pitches are now simulated.</p>':''
    banner.innerHTML=`<strong class="${play.runs?'accent':''}">${esc(play.title)}${runs}</strong>
      <p>${esc(play.detail)}</p>
      <p class="reveal">${type}${pitch.mph} mph${timing}</p>${branch}`
  }
  banner.hidden=false
}
