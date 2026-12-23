import { makePitch, PITCHES } from './physics.js'
import { seasonByKey } from './seasons.js'
import { pitchNames } from './practice.js'
import { AA, BP_COACH, MAJORS } from './roster.js'
import { LESSONS } from './tips.js'
import { breakChart } from './breakChart.js'
import { icon, number } from './icons.js'
import './guide.css'

const groups = {
  Fastballs: ['four-seam','two-seam','sinker','cutter'],
  'Breaking balls': ['slider','sweeper','curveball','twelve-six','slurve','knuckle-curve','screwball'],
  'Off-speed': ['changeup','circle-change','splitter','forkball'],
  Specialty: ['knuckleball','eephus'],
}
const codes = Object.fromEntries(PITCHES.map(p=>[p.id,p.abbr]))

export function guide(practice,id,record){
  const rows=Object.entries(groups).map(([group,ids])=>
    `<div class="caps">${group}</div>`+
    ids.map(key=>`<button data-lesson="${key}" aria-pressed="${key===id}" aria-controls="lesson">
      <span>${codes[key]}</span>${pitchNames[key]}</button>`).join('')
  ).join('')
  return `<div class="lesson-list" role="group" aria-label="Pitch types">${rows}</div>
    <section id="lesson" aria-labelledby="lesson-name">${lesson(practice,id,record)}</section>`
}

// A completed pitch keeps its own release, target and flutter. Compare it
// with a throw to the same spot, even when reviewing a different pitcher.
// A preview uses a fixed seed and never looks at the Blind Mix sequence.
function matchup(practice,id,record,compare){
  const saved=record?.pitch?.id===id ? record.pitch : null
  const season=saved?seasonByKey(saved.savant?.season):practice.season
  const sample=season?.pitches.find(p=>p.id===id)?.sample
  const profile=saved ? [BP_COACH,...MAJORS,...AA].find(p=>p.name===saved.profile) : practice.profile
  const own=practice.repertoire.some(p=>p.id===id)
  const options=saved??(sample?{savant:sample}:practice.tracked?.id===id?practice.tracked:practice.options(id))
  const primary=makePitch({...options,seed:options.seed??.5})
  const {hand,armSlot,stature,target,releaseFit}=primary
  const reference=(season??profile)?.pitches.find(p=>p.id===compare)
  const second=reference?.sample?{savant:reference.sample}:saved?reference:practice.options(compare)
  const other=makePitch({...second,id:compare,hand,armSlot,stature,target,releaseFit,extension:primary.extension,seed:.5})
  const source=saved ? 'Recorded pitch' : sample?'Season sample':primary.trackId?'Statcast':own ? 'Current settings' : 'Preset'
  const batter=saved?.batter??practice.settings.batter
  const repeat=primary.savant||primary.trackId||own && (!saved || saved.profile===(practice.profile?.name??'Custom'))
  return {primary,other,source,batter,repeat,profile:season?season.name+' · '+season.year:profile?.name,reference}
}

function measure(p,companion,preset){
  const label=pitchNames[p.id]
  return `<tr><th scope="row">${companion?
    `<button data-lesson="${p.id}" aria-label="Study ${label}">${label}${icon('open')}</button>`:
    label}${preset?' <small>(preset)</small>':''}</th>
    <td>${p.mph}</td><td>${p.savant&&p.savant.spin==null?'—':number(p.rpm)}</td><td>${Math.round(p.duration*1000)} ms</td></tr>`
}

export function lesson(practice,id,record){
  const {early,finish,compare,difference,drill}=LESSONS[id]
  const {primary:p,other:q,source,batter,repeat,profile,reference}=matchup(practice,id,record,compare)
  const sameSide=p.hand===batter
  const delta=Math.round(p.duration*1000)-Math.round(q.duration*1000)
  const gap=delta?`${p.abbr} arrives ${Math.abs(delta)} ms ${delta>0?'later':'earlier'} than ${q.abbr}.`:'Both arrive within 1 ms of each other.'
  const pitcher=profile && source!=='Preset'?profile+' · ':''
  return `<div class="lesson-heading">
      <div><h3 id="lesson-name">${pitchNames[id]}</h3>
        <div>${pitcher}${p.hand}HP · ${p.savant&&p.savant.arm==null?'Slot unmeasured':(p.trackId?'Est. ':'')+p.armSlot+'° slot'} · ${batter==='L'?'Left':'Right'}-handed batter</div>
      </div>
      <span class="caps">${source}</span>
    </div>
    <div class="lesson-cues">
      <div><strong>Early read</strong><p>${early}</p></div>
      <div><strong>Typical finish</strong><p>${finish}</p></div>
    </div>
    <div class="lesson-comparison">
      ${breakChart(p,q)}
      <div>
        <table aria-label="Pitch comparison">
          <thead><tr><th>Pitch</th><th>mph</th><th>rpm</th><th>To plate</th></tr></thead>
          <tbody>${measure(p,false,false)}${measure(q,true,(profile||source==='Recorded pitch')&&!reference)}</tbody>
        </table>
        <strong class="lesson-gap">${icon('clock')}${gap}</strong>
        <p>${difference}</p>
      </div>
      <div class="lesson-key">The chart shows break in inches relative to gravity alone. Positive vertical break means less drop.
        For this hitter, arm side is ${sameSide?'inside':'away'} and glove side is ${sameSide?'away':'inside'}.</div>
    </div>
    <div class="lesson-drill">
      <div><strong>${icon('target')} Practice drill</strong><p>${drill}</p></div>
      ${repeat?`<div><button class="primary" ${p.savant&&record?.pitch.id===id?'data-action="repeatGame"':p.trackId?'data-track="'+p.trackId+'"':'data-pitch="'+id+'"'}>${p.savant&&record?.pitch.id!==id?'Drill':'Repeat'} ${pitchNames[id]}</button>
        ${practice.blind?'<small>Turns off Blind Mix</small>':''}</div>`:''}
    </div>`
}
