import { calculateDrill } from './drillStats.js'
import { esc } from './icons.js'
import { timingLabel } from './pitchTiming.js'

function comparison(rows,median) {
  const first=rows[0]?.ms
  if(rows.length!==5 || !Number.isFinite(median))return ''
  const lead=`Median error for swings 2–5 was <b>${median} ms</b>`
  if(!Number.isFinite(first))return lead+'. Timing for swing 1 is unavailable.'
  const gain=Math.abs(first)-median
  if(!gain)return lead+', matching swing 1.'
  return lead+`, <strong class="${gain>0?'closer':'farther'}">${Math.abs(gain)} ms ${gain>0?'closer to':'farther from'} the target</strong> than swing 1.`
}

// Start time and aim are independent. A centered barrel can still miss
// an early or late pitch. Use the same scale for all five swings.
function timing(ms,range) {
  if(!Number.isFinite(ms))return 'Unavailable'
  const offset=50*ms/range
  return `${timingLabel(ms)}
    <span class="drill-clock" aria-hidden="true">
      <i style="left:${50+Math.min(0,offset)}%;width:${Math.abs(offset)}%"></i>
      <b style="left:${50+offset}%"></b>
    </span>`
}

function barrel({dx,dy},scale) {
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return 'Unavailable'
  const x=Number(dx.toFixed(1)),y=Number(dy.toFixed(1))
  const label=[]
  if(x)label.push(Math.abs(x)+'″ '+(x<0?'left':'right'))
  if(y)label.push(Math.abs(y)+'″ '+(y<0?'low':'high'))
  return `<span class="drill-aim">
    <svg viewBox="-20 -20 40 40" aria-hidden="true">
      <circle r="19" fill="#07101c" stroke="#36475e"/>
      <path d="M-16 0H16M0 -16V16" stroke="#42516a" stroke-width="1"/>
      <circle r="7.5" stroke="#fff" stroke-width="1.6" fill="#ffffff27"/>
      <circle cx="${(x*scale).toFixed(2)}" cy="${(-y*scale).toFixed(2)}" r="4.1" stroke="#06121f" stroke-width="1.3" fill="#89d3ff"/>
    </svg>
    <span>${label.join('<br>')||'Centered'}</span>
  </span>`
}

export function drillReport(records) {
  const {rows,contactPct,medianMs,followupMedianMs}=calculateDrill(records)
  if(!rows.length)return ''
  const contacts=rows.filter(row=>row.contact).length
  const range=Math.max(50,...rows.map(row=>Math.abs(row.ms)))
  const scale=14/Math.max(4,...rows.flatMap(r=>[Math.abs(r.dx),Math.abs(r.dy)]))
  const summary=comparison(rows,followupMedianMs)
  return `<section class="drill-report" aria-label="Swing results">
    <div class="drill-metrics">
      <div>Contact rate<b>${contactPct}% <small>${contacts} of ${rows.length}</small></b></div>
      <div>Median timing error<b>${medianMs==null?'—':medianMs+' ms'}</b></div>
    </div>
    ${summary?`<p>${summary}</p>`:''}
    <table aria-label="Swing comparison">
      <thead><tr><th scope="col">Swing</th><th scope="col">Timing</th><th scope="col">Barrel vs. ball</th></tr></thead>
      <tbody>${rows.map((r,i)=>`<tr>
        <th scope="row"><span>${i+1}</span> ${r.outcome==='Swing and miss'?'Miss':esc(r.outcome)}</th>
        <td>${timing(r.ms,range)}</td>
        <td>${barrel(r,scale)}</td>
      </tr>`).join('')}</tbody>
    </table>
    <div class="drill-report-key"><span>Barrel sweet spot</span><span>Ball at hitting depth</span></div>
  </section>`
}
