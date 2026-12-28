import { esc } from './icons.js'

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

export function momentLink(){
  return `<button class="moment-link" data-action="moments">
    ${skyline}
    <span><small>Major Moments</small><b>2025 World Series · Game 7</b>
      <span>Bat for Toronto in the 10th</span></span>
    <svg class="moment-next" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m7 4 6 6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  </button>`
}

export function momentIntro(){
  return `<section class="moment-intro" aria-label="Game 7 challenge">
    <div class="moment-ticket">
      <div class="moment-cover">
        ${skyline}
        <div><small>2025 World Series</small>
          <strong>Game <span>7</span></strong>
          <b>Series tied 3–3</b>
        </div>
      </div>
      <div class="moment-score">
        <span>Los Angeles</span><b>4</b><strong>Bottom<br>10th</strong><b>4</b><span>Toronto</span>
      </div>
    </div>
    <div class="moment-venue">Rogers Centre · Toronto · November 1, 2025</div>
    <h3>One run wins the Series</h3>
    <p>Lead off left-handed for Toronto against a right-hander. Bases empty, nobody out, 0–0 count. Three outs send the game to the 11th and end your attempt.</p>
    <p>You start with pitches recorded in Game 7. If the count, outs or runners differ from 2025, you’ll face simulated pitches for the rest of the inning.</p>
  </section>`
}

export function momentComparison({done,state,records}){
  if(!done)return ''
  const recorded=records.filter(r=>r.pitch.source==='recorded').length
  const simulated=records.length-recorded
  const won=state.status==='won'
  const outcomes=records.map(r=>r.play).filter(play=>play&&
    (play.after.hitter!==play.before.hitter||play.after.status!=='live'))
  const sequence=outcomes.map(({title},i)=>i?title.toLowerCase():title).join(', ')
  const result=won?'Toronto won the World Series.':'On to the 11th.'
  return `<section class="moment-compare" aria-label="Game 7 comparison">
    <div>
      <b>What happened in 2025</b>
      <strong>LA won 5–4 in 11</strong>
      <p>Toronto went down in order in the 10th. Groundout, strikeout, flyout.</p>
    </div>
    <div>
      <b>Your result</b>
      <strong class="${won?'sb-won':'sb-tied'}">${won?'Toronto won':'Tied'} ${esc(state.home)}–${esc(state.away)}</strong>
      <p>${sequence?esc(sequence)+'. ':''}${result}</p>
      <small>${recorded} recorded · ${simulated} simulated</small>
    </div>
  </section>`
}
