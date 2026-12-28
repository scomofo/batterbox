import { esc } from './icons.js'
import { pitchNames } from './practice.js'
import { releaseLabel } from './pitching.js'
import { swingTiming } from './pitchTiming.js'
import { momentComparison } from './momentView.js'
import { matchup, ordinal } from './matchup.js'

const plural=(value,unit)=>esc(value)+' '+unit+(value===1?'':'s')
const bases=['first','second','third']

function occupied(runners){
  const on=bases.filter((_,i)=>runners[i])
  if(!on.length)return 'Bases empty'
  if(on.length===3)return 'Bases loaded'
  return (on.length===1?'Runner':'Runners')+' on '+on.join(' and ')
}

// First base appears on the right, as viewed from behind home plate.
function diamond(runners){
  return `<svg class="sb-diamond" viewBox="0 0 48 42">
    <path d="M24 7 40 23 24 39 8 23Z" fill="none" stroke="#7c90a9" stroke-width="1.5"/>
    <path d="M20 34h8v4l-4 3-4-3Z" fill="#e0e8f2"/>
    ${[[40,23],[24,7.8],[8,23]].map(([x,y],i)=>
      `<path class="${runners[i]?'occupied':'empty'}" d="M${x} ${y-7}l7 7-7 7-7-7Z"/>`
    ).join('')}
  </svg>`
}

// Use the same score strip for the live game, the replay and the recap.
export function situationBoard(state){
  const {home,away,inning,balls,strikes,outs,bases:runners}=state
  const count=esc(balls)+'–'+esc(strikes)
  const {homeName,awayName,homeCode,awayCode}=matchup(state)
  if((state.career||state.league)&&state.status!=='live'){
    return `<span class="sb-spoken">Final. ${esc(awayName)} ${esc(away)}, ${esc(homeName)} ${esc(home)}.</span>
      <span class="sb-strip sb-final" aria-hidden="true">
        <span class="sb-away">${esc(awayName)} <b>${esc(away)}</b></span>
        <span>Final</span>
        <span class="sb-home"><b>${esc(home)}</b> ${esc(homeName)}</span>
      </span>`
  }
  return `<span class="sb-spoken">${esc(awayName)} ${esc(away)}, ${esc(homeName)} ${esc(home)}. ${state.top?'Top':'Bottom'} of inning ${esc(inning)}.
    ${count} count, ${plural(outs,'out')}. ${occupied(runners)}.</span>
    <span class="sb-strip" aria-hidden="true">
      <span class="sb-away">${esc(awayCode)} <b>${esc(away)}</b></span>
      <span class="sb-home">${esc(homeCode)} <b>${esc(home)}</b></span>
      <span class="sb-inning${state.top?' sb-top':''}">${state.top?'Top':'Bot'} <b>${esc(inning)}</b></span>
      ${diamond(runners)}
      <span class="sb-count">Count <b>${count}</b></span>
      <span class="sb-outs">Outs<span>${[1,2,3].map(n=>`<i class="${outs>=n?'lit':''}"></i>`).join('')}</span></span>
    </span>`
}

const replayIcon=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
  <circle cx="12" cy="12" r="10"/><path d="M10 8.5v7l6-3.5Z" fill="currentColor" stroke-linejoin="round"/>
</svg>`

function pitchRow({play,pitch,swing},index){
  const {before,after,title,runs}=play
  const outs=after.outs-before.outs
  const label=esc(pitchNames[pitch.id]??pitch.name??'Pitch')+' · '+esc(pitch.mph)+' mph'
  const count=esc(before.balls)+'–'+esc(before.strikes)
  const timing=pitch.command?' · Release '+releaseLabel(pitch.command):swing?' · '+swingTiming({pitch,swing}).label:' · Take'
  const origin=before.moment?`<small class="sb-origin">${pitch.source==='recorded'?'Recorded':'Simulated'} · Hitter ${esc(before.hitter)} · ${esc(before.batter)}HB</small>`:
    before.league?`<small class="sb-origin">${before.top?'Top':'Bottom'} ${ordinal(before.inning)} · ${esc(before.league.hitter)} vs ${esc(before.league.pitcher)}</small>`:
    before.career?`<small class="sb-origin">PA ${esc(before.career.pa)} · Bottom ${ordinal(before.inning)} · ${esc(before.career.awayCode)} ${esc(before.away)}–${esc(before.home)} ${esc(before.career.homeCode)}</small>`:''
  const change=(runs?`<b>${plural(runs,'run')}</b>`:'')+(outs?`<span>${plural(outs,'out')}</span>`:'')
  return `<button type="button" data-action="situationReplay" data-index="${index}" class="sb-replay">
    <span class="sb-spoken">Replay pitch</span>
    <span class="sb-number">${index+1}</span>
    <span>${esc(title)}<small>${count} · ${label}${timing}</small>${origin}</span>
    <span class="sb-change">${change}</span>
    ${replayIcon}
  </button>`
}

export function highlightButtons(save){
  return `<div class="highlight-actions">
    <button data-action="highlight">${replayIcon}Slow-motion highlight</button>
    ${save?'<button data-action="saveHighlight" aria-label="Record and save slow-motion highlight">Save video</button>':''}
  </div>`
}

export function situationRecap(attempt,save=false,summary=''){
  const {name,state,records}=attempt
  const last=records.at(-1)?.play
  const verdict=state.moment?{won:matchup(state).clincher?'Series won':'Walk-off win',tied:'To the '+ordinal(state.inning+1),lost:'Loss'}[state.status]:
    {won:state.career||state.league?'Win':'Walk-off win',lost:'Loss',tied:state.career?'Tie':'Still tied'}[state.status]
  return `<section class="sb-recap">
    <div class="sb-heading"><b>${esc(name)}</b>${verdict?`<strong class="sb-${state.status}">${verdict}</strong>`:''}</div>
    <div class="sb-summary">${situationBoard(state)}</div>
    ${summary}
    ${last?`<div class="sb-decision"><b>${esc(last.title)}</b>
      ${last.detail?`<p>${esc(last.detail)}</p>`:''}</div>
      ${state.moment?momentComparison(attempt):''}
      ${records.some(r=>r.result?.contact)?highlightButtons(save):''}
      ${records.length>1?`<button class="reel-button" data-action="reel">${replayIcon} Watch game highlights</button>`:''}
      <div class="sb-heading"><b>Pitch log</b><small>Select a pitch to replay</small></div>
      ${records.map(pitchRow).reverse().join('')}`
      :state.career||state.league?'':`<p class="note">${occupied(state.bases)} · ${plural(state.outs,'out')}. Score ${plural(state.away-state.home+1,'run')} to win.</p>`}
  </section>`
}
