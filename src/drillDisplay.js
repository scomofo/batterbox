import { calculateDrill } from './drillStats.js'
import { drillLength } from './hittingDrill.js'
import { swingTiming } from './pitchTiming.js'
import { pitchNames } from './practice.js'
import { $, esc, icon } from './icons.js'

// Show one actionable correction. In Simple mode the game controls aim.
function tip(drill,last){
  const {mode}=drill.settings
  const target=Math.round(swingTiming(drill.source).target)
  if(last){
    if(mode==='Hard'&&!last.contact && Math.abs(last.ms??0)<30){
      const {dx,dy}=last
      if(Math.abs(dx)>1||Math.abs(dy)>1){
        return Math.abs(dx)>Math.abs(dy)?(dx>0?'Aim farther left':'Aim farther right'):(dy>0?'Aim lower':'Aim higher')
      }
    }
    if(Math.abs(last.ms)>5)return 'Start '+Math.abs(last.ms)+' ms '+(last.ms<0?'later':'earlier')
  }
  return 'Start '+target+' ms after release'
}

export function displayDrill(drill,take=false){
  const {source,records,settings}=drill
  const {pitch}=source
  const {rows}=calculateDrill(records)
  const last=rows.at(-1),next=rows.length+1
  const status=$('#drillStatus')
  status.dataset.swing=next
  status.innerHTML=`<span>Five-swing drill</span> <b>Swing ${next} of ${drillLength}</b>`
  const slots=Array.from({length:drillLength},(_,i)=>{
    const row=rows[i]
    const label=row?.ms==null?'—':Math.abs(row.ms)
    const direction=row?.ms==null?'':row.ms<0?'Early':row.ms>0?'Late':'On time'
    const state=row?(row.contact?'contact':'miss'):i===rows.length?'next':''
    const feedback=row?esc(row.outcome)+', '+swingTiming(records[i]).label:i===rows.length?'Up next':'Pending'
    return `<li class="${state}" aria-label="Swing ${i+1}, ${feedback}"><span>${i+1}</span><b>${label}</b><small>${direction}</small></li>`
  }).join('')
  $('#drillCard').innerHTML=`<div><strong>${icon('time')} Timing</strong><span>ms from target</span></div>
    <ol>${slots}</ol>
    <div class="drill-key"><span>Contact</span><span>Miss</span><span>Practice only</span></div>`
  const label=take?'Take · Swing again':last?'#'+rows.length+' · '+esc(last.outcome):'Same pitch, five swings'
  const result=$('#result')
  result.innerHTML=`<p class="drill-pitch">${pitchNames[pitch.id]} · ${pitch.mph} mph</p>
    <strong>${tip(drill,last)}</strong>
    <p class="${!take&&last&&!last.contact?'drill-miss':'accent'}">${label}</p>
    <p class="drill-mode">${esc(settings.mode)} · ${settings.speed}× · ${settings.contactPhysics?'3D':'Standard'} contact</p>`
  result.hidden=false
}
