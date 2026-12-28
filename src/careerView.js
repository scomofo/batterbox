import { equipment,merit } from './progression.js'
import { esc,icon } from './icons.js'
import { drawHitter } from './hitter.js'
import { makeBat } from './maple.js'
import { makePitch } from './physics.js'
import { parkNames } from './presentation.js'
import './careerView.css'

// The three home clubs share a 40-unit grid so their marks can also fit
// on the schedule and the small printed band on the trading card.
const marks={
  Rookie:`<path d="M2 3 14 9 20 8 26 9 38 3 34 19 37 23 26 29 20 38 14 29 3 23 6 19Z"/>
    <path fill="#101a27" d="m6 8 8 5-6 4zm28 0-8 5 6 4zM9 20l8 2 1 5zm22 0-8 2-1 5zm-14 9h6l-3 4z"/>`,
  'Triple-A':`<path d="M3 30 16 9 37 0 23 15 40 6 29 21Q21 38 3 38l11-7Z"/>
    <circle cx="17" cy="24" r="9" fill="#101a27"/><circle cx="17" cy="24" r="5.5"/>`,
  Majors:`<path d="m20 1 5.7 12.5L40 15 29.5 25 32 39 20 32 8 39l2.5-14L0 15l14.3-1.5Z"/>
    <path fill="#101a27" d="M20 11 22 19l8-2-7 6 2 7-5-4-5 4 2-7-7-6 8 2Z"/>`
}
const crest=tier=>`<svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">${marks[tier]}</svg>`
const tierClass=tier=>tier==='Majors'?'cr-majors':tier==='Triple-A'?'cr-triple':'cr-rookie'
const record=s=>`${s.wins}–${s.losses}${s.ties?'–'+s.ties:''}`
const resultCode={won:'W',lost:'L',tied:'T'}
const gameNo=n=>String(n).padStart(2,'0')

export function careerLink(){
  return `<button class="cr-link" data-action="career">
    ${crest('Majors')}<span><b>Career</b><small>From the Rookie league to the Majors</small></span>
    ${icon('right')}
  </button>`
}

function card({tier,homeName},{jerseyNumber,batter}){
  return `<div class="cr-card ${tierClass(tier)}">
    <div class="cr-art">
      <span class="cr-sign" aria-hidden="true">${esc(jerseyNumber)}</span>
      <canvas width="720" height="576" aria-hidden="true"></canvas>
    </div>
    <div class="cr-strip">${crest(tier)}<b>${esc(homeName)}</b>
      <span>#${esc(jerseyNumber)} · ${batter==='L'?'LHB':'RHB'}</span>
    </div>
  </div>`
}

let bat
export function renderCareer(el,{look:player}){
  // Isolate the portrait from the game clock, queued pitches and aim.
  const canvas=el.querySelector('.cr-art canvas')
  if(!canvas)return
  const settings={...player,boxUp:0,boxIn:0,lights:'Sunset',graphics:'Detail'}
  const pitch=makePitch({seed:.42,batter:settings.batter,windup:1})
  const swing={time:pitch.duration,x:0,y:0,attack:8,batMph:74}
  const c=canvas.getContext('2d')
  const scale=canvas.width/47
  const center={x:canvas.width/2+(player.batter==='L'?-1:1)*scale*40,y:scale*41}
  c.clearRect(0,0,canvas.width,canvas.height)
  drawHitter(c,{center,scale,pan:0},{settings,pitch,swing,t:swing.time+.27,connects:true},0,bat??=makeBat())
}

function featured(career,fresh){
  const {season,look:player,active,schedule,seasonComplete,stats}=career
  const fixture=career.next??schedule.at(-1)
  const {homeName,awayName,tier,game,park,hand,scouting}=fixture
  const {balls,strikes,inning,career:info}=active?.state??{}
  const matchup=active?`${active.state.home}–${active.state.away}`:'vs'
  const title=seasonComplete?'Season complete':`${esc(homeName)} <i>${matchup}</i> ${esc(awayName)}`
  const stage=seasonComplete?'Final':`Game ${game} of ${schedule.length}`
  const line=seasonComplete?`${stats.wins} ${stats.wins===1?'win':'wins'} · ${stats.hits} ${stats.hits===1?'hit':'hits'} · ${stats.rbi} RBI`:
    active?`Bottom ${inning} · Plate appearance ${info.pa}/3 · Count ${balls}–${strikes}`:
    `${esc(parkNames[park])} · ${hand==='L'?'Left':'Right'}-handed pitcher`
  const intro=seasonComplete?'Keep your hitter, career totals and badges for another season. Review this season’s scorebooks before you move on.':
    fresh?'Bat three times per game. Hits and walks earn one point each. A home run earns two. Reach Triple-A with three points after three games, then the Majors with six after six.':
    `${active?esc(parkNames[park])+' · '+esc(hand)+'HP · ':''}${esc(scouting)}`
  const [action,label]=seasonComplete?['newSeason','Start season '+(season+1)]:
    fresh?['startCareer','Start career']:['playCareer',(active?'Resume':'Play')+' game '+game]
  return `<section class="cr-hero ${tierClass(tier)}">
    ${card(fixture,player)}
    <div class="cr-title">
      <div class="cr-kicker">${esc(tier)} <span>Season ${season} · ${stage}</span></div>
      <h3>${title}</h3><b>${line}</b>
    </div>
    <p>${intro}</p>
    <div class="cr-start">
      <div><button class="primary" data-action="${action}">${label}${icon('right')}</button>
        ${fresh?`<button class="cr-edit" data-action="locker">${icon('shirt')}Locker room</button>`:''}</div>
      ${fresh?'<small>Choose your hitter before your debut. Earn new equipment as you play.</small>':''}
    </div>
  </section>`
}

function statLine(stats){
  const cells=[
    ['AVG','Batting average',stats.avg],['H/AB','Hits per at-bats',stats.hits+'/'+stats.atBats],
    ['HR','Home runs',stats.hr],['RBI','Runs batted in',stats.rbi],['BB','Walks',stats.walks],
    ['SO','Strikeouts',stats.strikeouts],['OBP','On-base percentage',stats.obp],['SLG','Slugging percentage',stats.slg],
  ]
  return `<dl class="cr-stats">${cells.map(([label,name,value])=>
    `<div><dt title="${name}" aria-label="${name}">${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`
}

function fixtureRow(fixture,career,index){
  const attempt=career.games[index]
  const played=attempt?.done
  const current=fixture.game===career.next?.game
  const {home,away,status}=attempt?.state??{}
  const score=played?`<strong class="sb-${status}">${resultCode[status]} ${home}–${away}</strong>${icon('right')}`:
    current?`<strong>${attempt?'Live':'Up next'}</strong>`:''
  const kit=attempt||current?`<small class="${tierClass(fixture.tier)}">${fixture.homeCode}</small>`:''
  const content=`<span>${gameNo(fixture.game)}</span>${kit}<b>${esc(fixture.awayName)}</b>${score}`
  if(!played)return `<div class="cr-game" ${current?'aria-current="step"':''}>${content}</div>`
  return `<button class="cr-game" data-action="careerBook" data-index="${index}">
    <span class="sb-spoken">Open scorebook for game</span>${content}
  </button>`
}

function schedule(career){
  const {schedule,stats}=career
  const groups=[]
  for(let i=0;i<schedule.length;i+=3){
    const tier=['Rookie','Triple-A','Majors'][i/3]
    groups.push(`<div class="cr-team ${tierClass(tier)}">
      <div>${crest(tier)}${['Opening series','Midseason','Final stretch'][i/3]} <small>${i+1}–${i+3}</small></div>
      ${schedule.slice(i,i+3).map((fixture,j)=>fixtureRow(fixture,career,i+j)).join('')}
    </div>`)
  }
  return `<section class="cr-schedule">
    <h3>Season schedule <span>${stats.games?'Select a result for the scorebook':'Nine games · Three clubs'}</span></h3>
    <div class="cr-fixtures">${groups.join('')}</div>
  </section>`
}

function development(career){
  const {rank,stats,deal,active,adaptive,seasonComplete,gear,kit}=career
  const {reach,power}=active?.skills??career.skills
  const points=merit(stats)
  const goal=rank===0?'Triple-A · 3 games and 3 points':rank===1?'Majors · 6 games and 6 points':'Majors · Top level'
  const status=seasonComplete?career.offers.length+' contract offer'+(career.offers.length===1?'':'s')+' for next season':
    adaptive?goal:'Original schedule · Promotions after games 3 and 6'
  return `<section class="cr-skills"><h3>${deal?deal.name:'Player development'} <span>${status}</span></h3>
    <div class="cr-levels">
      <div><b>${points} pts</b> <small>1 per hit or walk · 2 per HR</small></div>
      <div><b>+${power} mph</b> <small>Bat speed · 90 mph limit</small></div>
      <div><b>+${reach} in</b> <small>Plate coverage</small></div>
    </div>
    <p>${active?'Finish this game to update your ratings and change equipment.':adaptive?
      'Power grows with hits and homers. Hits and walks extend auto aim and help steer manual swings.':'New ratings and contracts take effect next season.'}</p>
    <div class="cr-kits">${equipment.map(item=>{
      const owned=gear.includes(item)
      return `<button data-action="equipCareer" data-kit="${item.id}" aria-pressed="${kit===item.id}" ${active||!owned?'disabled':''}>
        <i></i><span>${item.name}<small>${kit===item.id?'Equipped':owned?'Equip':'Unlock · '+item.goal}</small></span></button>`
    }).join('')}</div></section>`
}

export function contractView(career){
  return `<div class="cr-offers">
    <p>Choose a one-season contract for season ${career.season+1}. You keep your player, ratings, equipment and career totals. Save any highlights first. Signing retires this season’s scorebooks.</p>
    ${career.offers.map(item=>`<button data-action="confirmSeason" data-deal="${item.id}"><span><b>${item.name}</b><small>${item.terms}</small></span>Sign ${icon('right')}</button>`).join('')}
    <p>Two homers unlock the Slugger offer. Reach base eight times for the Comets, or 12 times with five wins for the Stars.</p>
  </div>`
}

function achievements(badges){
  const count=badges.filter(b=>b.earned).length
  return `<section><h3>Career badges <span>${count} of ${badges.length} earned</span></h3>
    <ul class="cr-badges">${badges.map(({name,detail,earned,progress,goal})=>
      `<li class="${earned?'cr-earned':''}">${icon(earned?'trophy':'target')}
        <div><b><span class="sb-spoken">${earned?'Earned':'Goal'} </span>${esc(name)}</b>
          ${!earned&&goal>1?` <span class="cr-progress">${esc(progress)}/${esc(goal)}</span>`:''}
          <small>${esc(detail)}</small>
        </div>
      </li>`).join('')}</ul>
  </section>`
}

export function careerView(career){
  const {season,stats,games,lifetime,badges}=career
  const fresh=season===1&&!games.length
  return `<div class="cr-dashboard">
    ${featured(career,fresh)}
    <section><h3>Season ${season} <span>${stats.games} of 9 games · ${record(stats)} ${stats.ties?'W–L–T':'W–L'}</span></h3>
      ${statLine(stats)}</section>
    ${development(career)}
    ${schedule(career)}
    ${season>1?`<section><h3>Career totals <span>${lifetime.games} games · ${record(lifetime)} ${lifetime.ties?'W–L–T':'W–L'}</span></h3>
      ${statLine(lifetime)}</section>`:''}
    ${achievements(badges)}
    <div class="cr-save"><span>${career.storageWarning?'Storage unavailable. Keep this tab open to retain progress.':'Career and scorebooks save in this browser.'}</span>
      ${fresh?'':'<button data-action="resetCareer">Reset career</button>'}
    </div>
  </div>`
}

// Use the attempt's ledger exclusively so archived box scores never acquire
// the totals, promotions or achievements of a more recent appearance.
export function careerRecap(attempt,career){
  const {records,stats,earned,scenario}=attempt
  const last=records.at(-1)?.play
  const trips=records.filter(r=>r.play.between)
  const next=career.schedule[scenario.game]
  const promotion=attempt.done&&next&&next.tier!==scenario.tier
  return `<section class="cr-recap">
    <div class="sb-heading"><b>Your line</b><small>${stats.hits} for ${stats.atBats} · ${stats.rbi} RBI · ${stats.walks} BB</small></div>
    <div class="cr-trips">${[0,1,2].map(i=>{
      const {play,result}=trips[i]??{}
      const live=!play&&i===trips.length&&!attempt.done
      const highlight=live||result?.hit||play?.title==='Walk'
      return `<div><small>${play?'Bot '+play.before.inning:'PA '+(i+1)}</small>
        <b class="${highlight?'accent':''}">${play?esc(play.title):live?'At bat':'—'}</b></div>`
    }).join('')}</div>
    ${last?.between&&(!attempt.done||last.sim?.home||last.sim?.away)?`<p>${esc(last.between)}</p>`:''}
    ${attempt.done&&stats.bestExit?`<p>Top exit velocity · <b>${stats.bestExit.toFixed(1)} mph</b></p>`:''}
    ${promotion?`<p class="cr-promotion">${crest(next.tier)}Promoted to ${esc(next.tier)} · ${esc(next.homeName)}</p>`:''}
    ${earned.length?`<p class="cr-awards">${icon('trophy')}Earned · ${earned.map(b=>esc(b.name)).join(' · ')}</p>`:''}
  </section>`
}
