import { clubs, club, rounds, staff } from './leagueSchedule.js'
import { parkNames } from './presentation.js'
import { ordinal } from './matchup.js'
import './leagueView.css'

// Draw each mark in club colors at both matchup and scorecard sizes.
const marks={
  SFN:'M2 28Q10 12 28 5Q23 18 29 24L38 18L35 30Q29 36 19 32Q9 28 2 34ZM11 25Q21 23 31 29Q22 19 11 25Z',
  SUM:'M1 33L12 12L16 19L23 4L39 33H29L23 19L16 33ZM6 30H11L13 25L12 21ZM21 33L24 26L27 33Z',
  PNE:'M17 38V31H2L12 21H6L15 11H11L20 1L29 11H25L34 21H28L38 31H23V38ZM12 28L20 16L17 27Z',
  TOR:'M4 13Q14 2 28 7L39 10L28 15Q16 10 4 13ZM5 17Q16 12 34 18L25 24Q17 19 5 17ZM10 23Q18 23 24 27L17 37L16 29Z',
  DSK:'M23 3A17 17 0 1 0 37 25A14 14 0 0 1 23 3ZM29 5L31 11L37 13L31 15L29 21L27 15L21 13L27 11Z',
  JTS:'M1 18L39 3L23 38L17 23L31 10L14 21ZM3 32L7 25L13 26ZM8 38L14 30L16 34Z',
  RFS:'M18 37V30L4 23V11H9V19L18 23V3H23V16L31 12V6H36V17L23 23V37ZM11 4H15V16H11ZM27 26H38L34 31H27Z',
  FLR:'M3 26Q2 18 13 11L12 21Q23 13 21 1Q31 7 29 20L36 14Q41 33 24 38Q31 31 22 21Q21 29 16 29L14 24Q9 28 15 38Q6 36 3 26Z',
}
const mark=team=>`<svg class="lg-mark" viewBox="0 0 40 40" fill="${team.color}" fill-rule="evenodd" aria-hidden="true"><path d="${marks[team.code]}"/></svg>`
const cup=`<svg class="lg-cup" viewBox="0 0 100 100" aria-hidden="true">
  <path fill="none" stroke="#f3b955" stroke-width="6" d="M24 21H7Q8 46 37 49M76 21H93Q92 46 63 49"/>
  <path fill="#ffe9a1" d="M19 11H81Q79 51 56 59L58 73L71 80V86H29V80L42 73L44 59Q21 51 19 11Z"/>
  <path fill="#f4b64c" d="M50 11H81Q79 51 56 59L58 73L71 80V86H50Z"/>
  <path fill="#a86a1a" d="M26 11H74L72 18H28ZM50 23L54 32L64 33L56 40L58 50L50 45L42 50L44 40L36 33L46 32ZM26 83H74V92H26Z"/>
  <path fill="#fff4cc" d="M18 7H82V14H18ZM26 81H74V86H26Z"/>
</svg>`
const firework=`<span class="lg-burst" aria-hidden="true">${Array.from({length:20},(_,i)=>
  `<i style="left:${i*5+2}%;top:${(i*37)%78+6}%;--turn:${i*71}deg;animation-delay:${(i%4)*.13}s"></i>`).join('')}</span>`
const total=(team,key)=>team.order.reduce((n,row)=>n+row[key],0)
const action=(mode,name)=>`data-action="${name}" data-mode="${mode}"`
const field=(side,id)=>`data-side="${side}" data-club="${id}"`
const headline=(title,detail='')=>`<h3>${title}<span>${detail}</span></h3>`

function lineScore(game){
  const {state,lines}=game
  const innings=Array.from({length:Math.max(9,lines.length)},(_,i)=>i)
  const markInning=i=>i===lines.length-1&&!game.done?' class="lg-live"':''
  const rows=['away','home'].map(side=>{
    const team=game[side]
    const cells=innings.map(i=>`<td${markInning(i)}>${lines[i]?lines[i][side]??(game.done?'X':'·'):'·'}</td>`).join('')
    return `<tr><th scope="row">${state.league[side+'Code']}</th>${cells}
      <td class="lg-runs">${state[side]}</td><td>${total(team,'hits')}</td><td>${total(team,'walks')}</td></tr>`
  }).join('')
  return `<div class="lg-table"><table aria-label="Runs by inning">
    <thead><tr><th>${game.done?'Final':'Inning'}</th>${innings.map(i=>`<th${markInning(i)}>${i+1}</th>`).join('')}
      <th>R</th><th>H</th><th>BB</th></tr></thead>
    <tbody>${rows}</tbody></table></div>`
}

const stats={atBats:'AB',runs:'R',hits:'H',hr:'HR',rbi:'RBI',walks:'BB',strikeouts:'K'}
function box(game,side){
  const team=game[side]
  const name=game.scenario[side+'Name']
  const cells=row=>Object.keys(stats).map(k=>`<td>${row?row[k]:total(team,k)}</td>`).join('')
  const lineup=team.order.map((row,i)=>{
    const up=side===(game.state.top?'away':'home')&&!game.done&&team.slot===i
    return `<tr${up?' class="lg-live" aria-current="true"':''}><th scope="row"><span>${i+1}</span>
      ${row.name} <span>${row.position} · ${row.kit.batter}</span></th>${cells(row)}</tr>`
  }).join('')
  return `<div class="lg-table"><table aria-label="${name} hitters">
    <thead><tr><th>${name}</th>${Object.values(stats).map(k=>`<th>${k}</th>`).join('')}</tr></thead>
    <tbody>${lineup}</tbody><tfoot><tr><th scope="row">Team</th>${cells()}</tr></tfoot></table></div>`
}

function seriesResult(game){
  if(game.mode!=='playoffs')return ''
  const {round,roundName,wins,losses}=game.scenario
  const record=game.done?game.wins+'–'+game.losses:wins+'–'+losses
  if(game.clinched){
    const award=['Semifinal berth','Finals pennant','Championship cup'][round-1]
    return `<div class="lg-prize">${firework}${cup}<div><b>${game.champion?'Champions!':roundName+' won'} · ${record}</b>${award} earned</div></div>`
  }
  return `<p class="lg-note">${roundName} · ${game.losses===4?'Eliminated':'Series'} ${record}</p>`
}

export function leagueRecap(game){
  const arms=[...game.homeStaff,...game.staff].filter(arm=>arm.pitches).map(arm=>arm.pitcher+' '+arm.pitches)
  const skipped=game.done&&game.lines.at(-1).home==null
  return `<section class="lg-recap">
    ${seriesResult(game)}${lineScore(game)}
    ${skipped?'<p class="lg-note">The lead held through the top of the ninth. No home at-bat needed.</p>':''}
    <details><summary>Box score <span>Both lineups · ${game.records.length} pitches</span></summary>
      ${box(game,'home')}${box(game,'away')}
      ${arms.length?`<p class="lg-note">Pitch counts · ${arms.join(' · ')}</p>`:''}
    </details></section>`
}

function chooser(mode,side,selected){
  const home=side==='home'
  const title=home?'Your club':'Visitors'
  return headline(title,home?'Home team':'Computer lineup')+
    `<div class="lg-pick" role="group" aria-label="${title}">${clubs.map(team=>
      `<button ${action(mode,'chooseClub')} ${field(side,team.code)} aria-pressed="${selected===team.code}" style="--club:${team.color}">
        ${mark(team)}${team.name}</button>`).join('')}</div>`
}

function options(mode,setup,sky){
  const controls=headline('Play as','Choose your role')+
    `<div class="lg-format lg-roles" role="group" aria-label="Play as">
    ${[['bat','Bat only','Home lineup'],['both','Both sides','Play every half'],['pitch','Pitch only','Pitch & field']].map(([id,label,hint])=>
      `<button ${action(mode,'chooseClub')} ${field('play',id)} aria-pressed="${setup.play===id}"><b>${label}</b><span>${hint}</span></button>`).join('')}</div>`
  const live=setup.sky==='live'||setup.sky==='auto'&&(setup.play!=='bat'||sky==='Live')
  const weather=club(setup.home).park==='Toronto'?'<p class="lg-note">Roof closed · No wind or rain</p>':
    `<button class="lg-weather" ${action(mode,'chooseClub')} ${field('sky',live?'clear':'live')} aria-pressed="${live}">
    Live weather · ${live?'On':'Off'} <span>Wind, rain &amp; wet grass</span></button>`
  const home=controls+weather+chooser(mode,'home',setup.home)
  if(mode==='league')return home+chooser(mode,'away',setup.away)
  return home+headline('Game length','Applies to every round')+
    `<div class="lg-format" role="group" aria-label="Game length">
    ${[['full','All nine','Start in the first'],['late','Final three','Simulate the first six']].map(([id,label,hint])=>
    `<button ${action(mode,'chooseClub')} ${field('format',id)} aria-pressed="${setup.format===id}">
      <b>${label}</b><span>${hint}</span></button>`).join('')}</div>`
}

function bracket(league){
  const {bracket,playoffs}=league
  const row=(team,score,winner)=>{
    if(!team)return '<div class="lg-tbd">To be decided</div>'
    const item=club(team)
    return `<div class="${team===playoffs.home?'lg-you':''} ${winner&&winner!==team?'lg-out':''}">
      ${mark(item)}<span>${item.name}</span>${team===playoffs.home?'<small>You</small>':''}
      <b${winner===team?' class="lg-winner"':''}>${score}</b></div>`
  }
  return headline('Playoff bracket','Best of seven')+`<div class="lg-bracket">${rounds.map((name,r)=>{
    const matches=Array.from({length:4>>r},(_,index)=>{
      const series=bracket.rounds[r]?.[index]
      return `<div class="lg-pair"><div class="lg-series">
        ${[0,1].map(i=>row(series?.teams[i],series?.score[i],series?.winner)).join('')}
      </div></div>`
    }).join('')
    return `<div class="lg-round"><strong>${name}</strong>${matches}</div>`
  }).join('')}</div>`
}

function history(league,mode){
  const games=league.games(mode)
  const list=games.map(({state,done},index)=>{
    const {roundName,game,awayCode}=state.league
    const result=done?(state.status==='won'?'W':'L'):'Live'
    return `<button ${action(mode,'leagueBook')} data-index="${index}">
      <span>${roundName} · G${game}</span>${awayCode}<b class="lg-${state.status}">${result} ${state.home}–${state.away}</b></button>`
  }).reverse()
  return headline('Game archive','Open a scorebook')+`<div class="lg-history">${list.join('')}</div>`
}

function versus(team,label){
  return `<div style="--club:${team.color}">${mark(team)}<b>${team.name}</b><small>${label}</small></div>`
}

function matchup(league,mode){
  const {bracket}=league
  const post=mode==='playoffs'
  const setup=league[mode]
  const game=league.current(mode)
  const active=game&&!game.done
  const end=post&&league.finished
  const restart=end||!post&&game?.done
  const home=club(setup.home)
  const champion=club(bracket.champion)
  const next=post?bracket.next:null
  const away=club(next?.away??setup.away)
  const openingArm=setup.format==='late'?1:0
  const pitcher=active?game.arm:staff(setup.play==='bat'?away:home,next?.game??1,next?.round??1)[openingArm]
  const header=post?end?'Championship final':
    rounds[next.round-1]+' · Game '+next.game+' · Series '+next.wins+'–'+next.losses:'Exhibition · Nine innings'
  const {state}=game??{}
  const role={pitch:'Pitch only',both:'Both sides',bat:'Bat only'}[setup.play]
  const phase=next?.game===7?'Winner takes all. ':next?.losses===3?'Win to stay alive. ':
    next?.wins===3?'Win to clinch. ':''
  const note=end?(champion===home?'Three series won. The cup is yours.':
    'Eliminated in the '+['quarterfinals','semifinals','championship series'][game.scenario.round-1]+'.'):
    restart?home.name+' '+state.home+' · '+away.name+' '+state.away+' · Final':
    active?(state.top?'Top ':'Bottom ')+ordinal(state.inning)+' · '+state.league.hitter+' ('+state.batter+') · '+state.balls+'–'+state.strikes+' count':
    setup.play!=='bat'?phase+(setup.play==='both'?'Pitch, field and bat. ':'Your lineup bats automatically. ')+
      'Choose 1–3, aim, then press twice to time the release. On contact, chase the ring and throw with 1–4.':
    post?phase+(setup.format==='late'?'Take over in the seventh. ':'Bat the full home lineup. ')+
      (next.round===3?'Four wins earn the cup.':'Four wins advance your club.'):
    'Lead off with your hitter. Bat the entire order while the visitors play between innings. Ties go to extras.'
  const start=restart?(post?'New bracket':'New game'):active?'Resume game':post?'Play game '+next.game:'Play ball'
  const hero=end?`<div class="lg-champ">${champion===home?firework:''}${cup}<div><small>Champions</small><b>${champion.name}</b></div></div>`:
    `<div class="lg-vs" style="--home:${home.color};--away:${away.color}">${versus(away,'Visitors')}<i>at</i>${versus(home,'You')}</div>`
  return `<div class="lg-match">
    ${hero}
    <div class="lg-brief"><strong>${header}</strong>
      ${restart?'':`<b>${parkNames[home.park]} · ${pitcher.hand}HP ${pitcher.pitcher}</b>`}
      <p>${game?role+' · ':''}${note}</p>
      <div><button class="primary" ${action(mode,restart?'resetLeague':'playLeague')}>${start}</button>
      ${game?`<button class="lg-book" ${action(mode,'leagueBook')} data-index="${setup.games.length-1}">Scorebook</button>`:''}</div>
    </div></div>`
}

export function leagueView(league,mode,sky){
  const post=mode==='playoffs'
  const game=league.current(mode)
  const {pennants,finals,cups}=league.honors
  const active=game&&!game.done
  const count=(n,name)=>n+' '+name+(n===1?'':'s')
  const trophies=`<div class="lg-honors">${cup}<b>${count(cups,'cup')}</b> · ${count(finals,'finals pennant')} · ${count(pennants,'semifinal berth')}</div>`
  return `<section class="lg-dashboard">
    ${matchup(league,mode)}
    ${game&&(active||!post)?lineScore(game):''}
    ${game?'':options(mode,league[mode],sky)}
    ${post?bracket(league)+trophies:''}
    ${post&&game?history(league,mode):''}
    ${game&&!post&&game.play==='bat'?'<p class="lg-note">This exhibition is batting only. Choose a new role when you start a new game, or play both sides in Championship with a separate save.</p>':''}
    ${game&&!post?headline('Batting order','Position · Batting side')+box(game,'home'):''}
    <div class="lg-footer"><span>${league.storageWarning?'Storage unavailable. Keep this tab open.':'Progress saves on this device after each pitch.'}</span>
      ${game&&(active||post&&!league.finished)?`<button ${action(mode,'resetLeague')}>Start over</button>`:''}</div>
  </section>`
}

export function resetLeagueView(league,mode){
  const post=mode==='playoffs'
  return `<p class="note">This clears ${post?'the current bracket and its scorebooks. Your honors stay saved.':'this game and its pitch log.'} Your ${post?'exhibition':'playoff bracket'} stays saved.</p>
    <button class="primary" ${action(mode,mode)}>Keep ${post?'bracket':'game'}</button>
    <button class="secondary" ${action(mode,'clearLeague')}>Start a new ${post?'bracket':'game'}</button>`
}
