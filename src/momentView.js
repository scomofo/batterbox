import { esc } from './icons.js'
import { moments, momentById } from './momentCatalog.js'
import { ordinal } from './matchup.js'

// An original Toronto skyline for the challenge card and the compact picker.
const skyline=`<svg class="moment-skyline" viewBox="0 0 222 138" fill="none" aria-hidden="true">
  <circle cx="147" cy="94" r="70" fill="#b8d8ff" opacity=".08"/>
  <circle cx="147" cy="94" r="57" fill="#b8d8ff" opacity=".1"/>
  <path d="M47 58h34m-28 4h7m81-13h44m-23 4h54M66 47h28m60-9h27" stroke="#93dfff" opacity=".4"/>
  <path d="M37 121V99h8V88h5v-7h10v12h6V77h16v14h5V63h10v13h9V55h12v43h9V85h20V65h9v25h10V60h12v10h13V48h18v27h6V61h7v77H37Z" fill="#18446a"/>
  <path d="M37 132v-25h8v-6h13V84h15v13h5V62h6v35h14V73h17v28h32V76h10V54l11 7v25h4V71h11v28h12V65h13v29h4V82h11v56Z" fill="#102b4e"/>
  <path d="M81 64v20m21-7v22m9-22v18m50-32v23m3-19v12m12-5v21m6-19v13m17-17v28m5-32v17m12 2v12" stroke="#83e4ff" stroke-width="2" stroke-dasharray="1.5 4"/>
  <path d="M128 120l4-84h4l5 84z" fill="#102745" stroke="#a0ddff"/>
  <path d="M134 42v68" stroke="#e5f6ff" stroke-width="1.5"/>
  <path d="M132 38l1-15h2l1 15zm1-16V11h2v11" fill="#c6e9ff"/>
  <path d="M134 10v7m0 1v2" stroke="#ff9d86" stroke-width="1.5"/>
  <path d="M129 30h10v4h-10zm-5 7h20v4l-7 7h-6l-7-7Z" fill="#152e50" stroke="#b7ebff"/>
  <path d="M125 40h18" stroke="#ffcf83" stroke-width="2"/>
  <path d="M22 138v-29h12V95h9v17h17v-7h15v33zm148 0v-26h15V87h7v24h17V97h13v41Z" fill="#0b192f"/>
  <path d="M51 132v-16c14-16 39-25 65-25s51 9 65 25v16Z" fill="#193759" stroke="#6fa3c3"/>
  <path d="M49 117a1 1 0 0 1 0-2q67-58 134 0v2Z" fill="#99cbdf"/>
  <path d="M54 116q62-50 124 0M83 116q33-55 66 0M104 116q12-55 24 0" stroke="#325e83" stroke-width="2"/>
  <path d="M49 116h134" stroke="#e4f7ff" stroke-width="2"/>
  <path d="M53 123h128" stroke="#ffcf83" stroke-width="4" stroke-dasharray="3 3"/>
  <path d="M16 129h206v9H16Z" fill="#071729"/>
  <path d="M60 131h48m12 3h47m9-3h31" stroke="#3973a4" stroke-width="1.5"/>
  <path d="M66 31h6m-3-3v6m104-15h7m-3.5-3v6m20 8h4m-2-2v4M94 18h3m-1.5-1.5v3" stroke="#d9f1ff"/>
</svg>`

// Different skyline, time of day and colors for each host city. Game 4
// took place in Arlington even though Tampa Bay was the home club.
const palms=`<svg class="moment-skyline" viewBox="0 0 246 138" fill="none" aria-hidden="true">
  <circle cx="154" cy="62" r="46" fill="#ffedc0" opacity=".25"/>
  <circle cx="154" cy="62" r="33" fill="#ffda99"/>
  <path d="M3 63l38-21 15 3 27-11 31 18 15 3 34 17 28-12 19 3 36-22v97H3" fill="#95445c"/>
  <path d="M15 87l30-28 44 7 26 15 24-8 17 6 39-12 22 4 29-7v74H15Z" fill="#522b54"/>
  <path d="M51 92h32V77h8v-6h5V56h8v9h7v9h10V60h8v12h7v11h15V72h10v18h14v-8h20v10h32v46H51Z" fill="#31214a"/>
  <path stroke="#ffa876" stroke-width="2" stroke-dasharray="2 4" d="M99 61v22m7-15v12m19-14v16m32-4v11m-66 3h81"/>
  <path fill="#131c37" d="M0 136q58-52 117-35t129-22v59H0Z"/>
  <path d="M48 119q96-30 198 3m-44 6q-61-17-106-9" stroke="#b76965" stroke-width="2"/>
  ${[[193,35,1],[222,62,.8],[71,64,.67],[123,92,.32],[144,85,.46]].map(([x,y,s])=>`
    <g transform="translate(${x} ${y}) scale(${s})" fill="#0c172f">
      <path d="M-3 0q11 60-5 120H2Q12 55 0 0ZM0 2q-28-14-31 6Q-12-2 0 3q-16-1-18 17Q-10 11 0 5l-4 17L2 6l8 14Q11 9 6 4q17 3 20 14Q25 0 6 0q13-8 26-3Q21-18 3-5q1-10 10-16Q-2-18 0-5q-5-13-20-11Q-8-12 0 2Z"/>
    </g>`).join('')}
</svg>`

const arlington=`<svg class="moment-skyline" viewBox="0 0 246 138" fill="none" aria-hidden="true">
  <circle cx="158" cy="48" r="41" fill="#c1fcfe" opacity=".13"/>
  <circle cx="158" cy="48" r="29" fill="#d6fff8" opacity=".44"/>
  <path d="M12 135l10-35 158-45 67 26v57H12Z" fill="#103351"/>
  <path d="M31 97l148-43 68 25M40 94l56-30 74-16 67 26M65 85l36-18 66-14" stroke="#8edadb" stroke-width="2"/>
  <path d="M16 109l163-46 68 26v49H16Z" fill="#071c38"/>
  <path d="M44 111l135-39 64 25M43 118l135-39 64 25" stroke="#fdd695" stroke-width="4" stroke-dasharray="2 3"/>
  <path d="M192 56v-25m18 31V37M192 31l18 17-18 6 18-17" stroke="#13324e" stroke-width="2"/>
  <path d="M186 25l32 10v8l-32-10z" fill="#fff8c2" stroke="#fffde7"/>
  <path d="M39 136l140-43 64 24" stroke="#55baca" stroke-width="6" stroke-dasharray="8 4"/>
  <path d="M45 136l143-34 64 20M102 138l80-23 64 19" stroke="#196480" stroke-width="3"/>
  <path d="M127 24v8m-4-4h8m-47 17v6m-3-3h6m138-34v7m-3-3h6" stroke="white"/>
</svg>`
const arch=`<svg class="moment-skyline" viewBox="0 0 246 138" fill="none" aria-hidden="true">
  <circle cx="157" cy="66" r="50" fill="#ffc785" opacity=".38"/>
  <path fill="#362348" d="M0 138V99h80V75h12V64h7V47h10v27h21V54h16v34h40V69h15V55h9v38h14V76h26v62Z"/>
  <path stroke="#ffd294" stroke-width="3" stroke-dasharray="2 4" d="M104 53v30m31-21v25m5-26v25m64-23v32"/>
  <path stroke="#f4e3cb" stroke-width="5" d="M67 131Q144 -90 225 131"/>
  <path stroke="#927da7" stroke-width="3" d="M72 131Q144 -90 224 131"/>
  <path stroke="#080f22" stroke-width="22" d="M0 129h246"/>
  <path stroke="#f8c483" stroke-width="4" stroke-dasharray="10 5" d="M20 123h226"/>
</svg>`
const covers={texas2023:arlington,la2018:palms,stl2011:arch,az2001:arlington,game7:skyline,la2024:palms,tampa2020:arlington,toronto1993:skyline}

export function momentLink(){
  return `<button class="moment-link" data-action="moments">
    ${skyline}
    <span><small>Major Moments</small><b>2025 World Series · Game 7</b>
      <span>Eight finishes from 1993 to 2025</span></span>
    <svg class="moment-next" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m7 4 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </button>`
}

export function momentPicker(selected,saves,wins){
  const list=moments.map(m=>{
    const saved=saves.get(m.id)
    const status=saved&&!saved.done?'In progress':wins.has(m.id)?'Won':saved?'Last result':'Game '+m.game
    return `<button class="moment-year" data-moment="${m.id}" aria-pressed="${selected===m.id}"
        aria-label="${m.year} World Series Game ${m.game}, ${m.awayName} at ${m.homeName}, ${status}">
      <b>${m.year}</b>
      <span><strong>${m.awayCode} <i>at</i> ${m.homeCode}</strong><small>${status}</small></span>
      ${wins.has(m.id)?'<em aria-hidden="true">✓</em>':''}
    </button>`
  }).join('')
  return `<div class="moment-archive"><div>
    <div class="moment-progress">World Series <b>${wins.size} / ${moments.length} won</b></div>
    <div class="moment-years" role="group" aria-label="Choose a World Series">${list}</div>
    </div>${momentIntro(selected)}</div>`
}

export function momentIntro(id='game7'){
  const m=momentById(id)
  const city=m.city??(m.id==='tampa2020'?'Arlington':m.homeName)
  const runners=!m.bases.some(Boolean)?'Bases empty':m.bases.every(Boolean)?'Bases loaded':'Runners on first and second'
  const setup=m.id==='game7'?
    'Lead off left-handed for Toronto against a right-hander. Bases empty, nobody out, 0–0 count. Three outs send the game to the 11th and end your attempt.':
    runners+', '+m.outs+' out'+(m.outs===1?'':'s')+'. '+m.goal
  const notes=m.id==='game7'?
    'You start with pitches recorded in Game 7. If the count, outs or runners differ from 2025, you’ll face simulated pitches for the rest of the inning.':
    m.id==='la2024'?'Face the recorded first pitch. If the at-bat continues, you’ll face simulated pitches.':
    id==='stl2011'?'Historical pitch speeds and plate locations, with simulated release and movement.':
    m.tracked?'Follow the recorded sequence while the count matches. A different count or a new batter brings in simulated pitches.':
    'The opening sequence follows the historical count. Pitch speeds, locations and movement are simulated.'
  return `<section class="moment-intro" data-host="${id}" aria-label="Game ${m.game} challenge">
    <div class="moment-ticket">
      <div class="moment-cover">
        ${covers[id]}
        <div><small>${m.year} ${m.series}</small>
          <strong>Game <span>${m.game}</span></strong>
          <b>${m.seriesState}</b>
        </div>
      </div>
      <div class="moment-score">
        <span>${m.awayName}</span><b>${m.away}</b><strong>Bottom<br>${ordinal(m.inning)}</strong><b>${m.home}</b><span>${m.homeName}</span>
      </div>
    </div>
    <div class="moment-venue">${m.venue} · ${city} · ${m.date}</div>
    <h3>${m.headline}</h3>
    <p>${setup}</p>
    <div class="moment-details"><span>${m.batter}HB vs ${m.hand}HP</span><span>${m.tracked?'Recorded start':'Simulated pitches'}</span></div>
    <p>${notes}</p>
  </section>`
}

export function momentComparison({done,state,records}){
  if(!done)return ''
  const m=momentById(state.moment??'game7')
  const recorded=records.filter(r=>r.pitch.source==='recorded').length
  const simulated=records.length-recorded
  const won=state.status==='won',tied=state.status==='tied'
  const outcomes=records.map(r=>r.play).filter(play=>play&&
    (play.after.hitter!==play.before.hitter||play.after.status!=='live'))
  const sequence=outcomes.map(({title},i)=>i?title.toLowerCase():title).join(', ')
  const result=tied?'On to the '+ordinal(m.inning+1)+'.':won?
    (m.clincher?m.homeName+' won the World Series.':'A walk-off in Game '+m.game+'.'):'The third out ended the game.'
  const score=tied?'Tied '+state.home+'–'+state.away:won?
    m.homeName+' won '+state.home+'–'+state.away:m.awayName+' won '+state.away+'–'+state.home
  return `<section class="moment-compare" aria-label="Game ${m.game} comparison">
    <div>
      <b>What happened in ${m.year}</b>
      <strong>${m.historyTitle}</strong>
      <p>${m.history}</p>
    </div>
    <div>
      <b>Your result</b>
      <strong class="sb-${state.status}">${esc(score)}</strong>
      <p>${sequence?esc(sequence)+'. ':''}${result}</p>
      <small>${recorded} recorded · ${simulated} simulated</small>
    </div>
  </section>`
}
