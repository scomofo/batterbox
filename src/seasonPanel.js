import { SEASONS, tunnelStarts } from './seasons.js'
import { PITCHES } from './physics.js'
import { icon, number } from './icons.js'
import { pitchNames } from './practice.js'
import './seasons.css'

const palette={
  'four-seam':'#ff936d',sinker:'#ffd160',cutter:'#ed8cba',slider:'#7acbff',
  sweeper:'#7ce4de',curveball:'#c2a4ff','knuckle-curve':'#c2a4ff',changeup:'#adf35e',splitter:'#51deb1',
}
const codes=Object.fromEntries(PITCHES.map(p=>[p.id,p.abbr]))
const total=SEASONS.reduce((n,s)=>n+s.rows.length,0)

export const gameLink=()=>`<button data-action="seasons" class="season-link">
  ${icon('pulse')}<span>Game pitches<small>${number(total)} pitches · ${SEASONS.length} pitcher seasons</small></span>${icon('right')}</button>`

// Every card shares a catcher-facing movement scale of ±24 inches. Sample
// evenly through the season rather than drawing thousands of overlapping dots.
function cloud(groups){
  const dots=groups.map(({id,rows})=>{
    const count=Math.min(48,rows.length)
    let path=''
    for(let i=0;i<count;i++){
      const p=rows[Math.floor(i*rows.length/count)]
      path+='M'+(40+20*p.moveX).toFixed(1)+' '+(40-20*p.moveZ).toFixed(1)+'h.1'
    }
    return `<path d="${path}" stroke="${palette[id]}" stroke-width="3" stroke-linecap="round" opacity=".84"/>`
  }).join('')
  return `<svg viewBox="0 0 80 80" aria-hidden="true" class="shape-cloud">
    <circle cx="40" cy="40" r="20" fill="none" stroke="#ffffff17"/>
    <path d="M0 40h80M40 0v80" stroke="#ffffff36"/>${dots}</svg>`
}

function card(p,current){
  const chosen=current===p
  return `<button class="season-card" data-season="${p.key}" aria-pressed="${chosen}">
    ${cloud(p.pitches)}
    <span class="season-copy">
      <strong>${p.name} <small>${p.hand}HP</small></strong>
      <span>${number(p.rows.length)} pitches · ${p.games} games</span>
      <span class="season-key">${p.pitches.map(({id})=>`<b title="${pitchNames[id]}" style="--dot:${palette[id]}">${codes[id]}</b>`).join('')}</span>
    </span>
    ${icon(chosen?'check':'right')}
  </button>`
}

export function gameLibrary(current){
  const group=year=>`<div class="season-cards">${SEASONS.filter(s=>s.year===year).map(s=>card(s,current)).join('')}
    ${year===2008?'<div class="season-legend">Dots show a sample of pitch movement from the catcher’s view. The ring marks 12 inches of break relative to gravity.</div>':''}</div>`
  return `<div class="season-intro"><b>Pick a season to start Blind Mix at 1×.</b>
    Face real pitches in game order from a random starting point. Press P for a single pitch type or V to repeat a throw.</div>
    ${Array.from(new Set(SEASONS.map(s=>s.year)),year=>
      `<h3>${year} <small>${year===2008?'PITCHf/x · Historical seasons':'Statcast'}</small></h3>${group(year)}`).join('')}
    <p class="note">Pitch paths come from tracking data. Deliveries are hand-animated from footage. The 2008 data uses a fixed release depth and has no measured spin.</p>
    <p class="note">Source · Baseball Savant, regular season. Unclassified pitches, pitchouts, intentional balls and pitches projected to hit the dirt before the catch are excluded.</p>`
}

export function gameDrills(p){
  const {season:s,blind,fixed}=p
  const count=tunnelStarts(s).length
  const label=fixed?'Repeating one recorded pitch':blind?'Blind Mix · Game order':'Drill · '+pitchNames[p.id]
  return `<h3>${s.name} · ${s.year} · ${s.hand}HP</h3>
    <div class="season-intro"><b>${label}</b>Select a type to face different examples at their original locations and speeds. Each speed below is the season sample’s median.</div>
    <button class="row" aria-pressed="${blind}" data-season="${s.key}">${icon('shuffle')} New blind sequence ${icon('right')}</button>
    ${count?`<button class="season-link" data-action="startTunnel">${icon('pulse')}
      <span>Start with a tunnel pair<small>Two pitches from one at-bat start close and finish at least 9″ apart. Press V after both to compare.</small></span>${icon('right')}</button>`:''}
    ${s.pitches.map(group=>{
      const selected=!blind&&!fixed&&group.id===p.id
      return `<button class="row game-drill ${selected?'chosen':''}" data-pitch="${group.id}" aria-pressed="${selected}">
        ${cloud([group])}<span>${pitchNames[group.id]}<small>${number(group.rows.length)} pitches</small></span>
        <b>${group.mph.toFixed(1)} mph</b>${icon(selected?'check':'right')}</button>`
    }).join('')}
    ${gameLink()}
    <button class="secondary" data-action="manual">Switch to adjustable custom pitches</button>`
}
