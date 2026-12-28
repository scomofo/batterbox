import { $, icon, esc } from './icons.js'
import { pitchNames } from './practice.js'
import { swingTiming } from './pitchTiming.js'
import { situations, openingState } from './situations.js'
import { situationBoard } from './situationBoard.js'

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
  $('#situationBoard').innerHTML=situationBoard(state)
}

export function displaySituation(attempt,record=attempt.records.at(-1)){
  const {name,scenario,settings,records}=attempt
  const state=record?.play.after??attempt.state
  updateBoard(state)
  const needed=state.away-state.home+1
  const summary=state.status!=='live'?({won:'Walk-off win',tied:'Still tied',lost:'Game over'})[state.status]:
    needed===1?'1 run to win':needed+' runs to win'
  $('#situationCard').innerHTML=`<span>${icon('trophy')}${name}</span><b>${summary}</b>
    <span>${icon('history')} Pitch log · ${records.length} ${icon('right')}</span>`
  const banner=$('#result')
  if(!record){
    banner.innerHTML=`<strong class="accent">${name}</strong><p>${scenario.goal}</p>
      <p class="reveal">RHP · ${esc(settings.mode)} · ${settings.speed}× · ${settings.contactPhysics?'3D':'Standard'} contact</p>`
  }else{
    const {pitch,play,result}=record
    const timing=result.swung?' · '+swingTiming(record).label:''
    const runs=play.runs?' · +'+play.runs:''
    banner.innerHTML=`<strong class="${play.runs?'accent':''}">${esc(play.title)}${runs}</strong>
      <p>${esc(play.detail)}</p>
      <p class="reveal">${pitchNames[pitch.id]} · ${pitch.mph} mph${timing}</p>`
  }
  banner.hidden=false
}
