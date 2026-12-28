import { localOnly } from './arenaClient.js'
import { esc, icon, number } from './icons.js'
import { swingTiming } from './pitchTiming.js'
import { pitchNames } from './practice.js'
import { highlightButtons } from './situationBoard.js'
import { titles, derbyPitches, pitchesPerRound } from './arcadeScore.js'
import './arcadeView.css'

const date=(iso,options={month:'short',day:'numeric'})=>new Date(iso).toLocaleDateString('en-US',{timeZone:'UTC',...options})
const feet=n=>n?number(n)+' ft':'—'
const pts=n=>number(n)+' pts'
const launch=(mode,label,fresh=false,cls='primary')=>
  `<button type="button" class="${cls}" data-action="playArcade" data-mode="${mode}" data-fresh="${fresh}">${label}${icon('right')}</button>`
const control=(key,label,cls='ar-option')=>`<button type="button" class="${cls}" data-arcade="${key}">${label}</button>`
const book=round=>round?.records.length?`<button type="button" class="ar-option" data-action="arcadeBook" data-mode="${round.mode}">${icon('history')} Pitch log</button>`:''
const share=control('share','Copy result')
const history=(round,copy=true)=>round?.records.length?`<div class="ar-row">${book(round)}${copy&&round.done?share:''}</div>`:''
const discipline='Earn 100 points per base, 25 for taking a ball and 10 for a fair out.'
const fixed='Auto aim · Right-handed · 1× speed'

const serverNote='<p class="note">Private rooms and the daily leaderboard are available in the server edition of BatterBox.</p>'
const warning=arcade=>arcade.temporary?'<p class="ar-message">Progress is saved in this tab only.</p>':''
const status=()=>'<p class="ar-message ar-status" role="status"></p>'

// A ball, a pair of seams and the light trails behind it. The tint and
// horizon change with each event, keeping the same printed poster outline.
function poster(mode,kicker,headline,sub){
  return `<div class="ar-poster ar-${mode}">
    <svg viewBox="0 0 230 136" aria-hidden="true">
      <path fill="currentColor" opacity=".12" d="M4 136 220-14h46L50 136zm68 0L265 0v22L99 136z"/>
      <circle cx="159" cy="59" r="66" fill="none" stroke="currentColor" opacity=".27"/>
      <circle cx="159" cy="59" r="57" fill="currentColor" opacity=".18"/>
      <g transform="rotate(-30 159 59)">
        <path fill="currentColor" d="M-4 40h162v28H22l95-16zM32 76h125v8zm57-45h70v5z"/>
        <circle cx="159" cy="59" r="40" fill="#fbfbef"/>
        <path fill="#c3d6dc" d="M128 84a40 40 0 0 0 60-53c11 34-22 63-60 53Z"/>
        <g stroke="#cc4743" fill="none">
          <path d="M138 26q25 33 0 66m42-66q-25 33 0 66" stroke-width="1.4"/>
          <path d="M138 26q25 33 0 66m42-66q-25 33 0 66" stroke-width="7" stroke-dasharray="1.9 4.4"/>
        </g>
      </g>
      <path fill="currentColor" d="m211 76 2 9 9 2-9 2-2 9-2-9-9-2 9-2Zm-107-58 1.6 7 7 1.6-7 1.6-1.6 7-1.6-7-7-1.6 7-1.6Z"/>
    </svg>
    <small>${kicker}</small><strong>${headline}</strong><span>${sub}</span>
  </div>`
}

function lines(round){
  const {mode,total}=round.state.arcade
  return `<div class="ar-lines" aria-label="Pitch results">
    ${Array.from({length:total},(_,i)=>{
      const r=round.records[i]
      const label=r?esc(r.play.title):'Upcoming'
      const color=r?.result.bases===4?'ar-hr':r?.play.points?'ar-good':r?'ar-blank':''
      const mark=!r?i+1:r.result.bases===4?'HR':mode==='derby'?'–':
        r.result.hit?r.result.bases+'B':r.play.points===25?'B':r.play.points?'F':'×'
      return `<span class="${color}" title="${label}"><span class="sb-spoken">Pitch ${i+1} · ${label}</span><i aria-hidden="true">${mark}</i></span>`
    }).join('')}
  </div>`
}

function roundControls(mode,round,label){
  const live=round&&!round.done
  const text=live?'Resume · '+round.records.length+' of '+round.state.arcade.total:round?'Play again':label
  return `${round?lines(round):''}${launch(mode,text,!!round?.done)}${history(round)}`
}

function league(arcade){
  const board=arcade.board?.day===arcade.day?arcade.board:null
  const best=arcade.dailyBest
  const canPost=best&&(!board?.me||board.me.score==null||best.points>board.me.score)
  const row=(r,index)=>`<tr class="${board.me?.name===r.name?'ar-me':''}">
    <td>${esc(r.rank??index+1)}</td><th scope="row">${esc(r.name)}</th><td>${esc(r.homers)}</td><td>${esc(r.score)}</td></tr>`
  const you=board?.me
  const rows=board?.rows??[]
  return `<div class="ar-header"><h3>Daily leaderboard</h3>${control('rank',icon('reset')+' Refresh','ar-quiet')}</div>
    ${arcade.boardError?`<p class="ar-message">${esc(arcade.boardError)}</p>`:''}
    ${rows.length?`<table class="ar-ranks"><thead><tr><th scope="col">Rank</th><th scope="col">Hitter</th>
      <th scope="col">HR</th><th scope="col">Points</th></tr></thead><tbody>
      ${rows.map(row).join('')}${you?.score!=null&&!rows.some(r=>r.name===you.name)?row({...you,rank:you.rank??'—'}):''}</tbody></table>`:
      board?'<p class="note">The board is open. Be the first to post a score.</p>':
      !arcade.boardError?'<p class="note">Checking today’s scores…</p>':''}
    ${canPost?`${control('postDaily','Post best · '+pts(best.points),'secondary')}
      <p class="note">Share your best score publicly under ${you?.name?esc(you.name):'a generated nickname'}. Your swing timings verify the score.</p>`:
      you?.score!=null?`<p class="note">Posted as ${esc(you.name)} · ${pts(you.score)}</p>`:''}`
}

function daily(arcade){
  const round=arcade.active('daily')
  return `${poster('daily',date(arcade.day)+' · UTC','Daily ten','Ten pitches · Same for everyone')}
    <div class="ar-week">${arcade.week.map(({day,played})=>
      `<span class="${played?'ar-checked':''}" aria-label="${date(day)}, ${played?'complete':'unplayed'}">
        ${date(day,{weekday:'short'})}<i>${played?icon('check'):day.slice(8)}</i></span>`).join('')}</div>
    <div class="ar-header"><span>${arcade.streak?arcade.streak+'-day streak':'Start your streak'}</span><span>Best today <b>${arcade.dailyBest?pts(arcade.dailyBest.points):'—'}</b></span></div>
    <p class="note">${discipline} Finish the round to extend your streak. New pitches at midnight UTC.</p>
    ${roundControls('daily',round,'Play daily challenge')}
    ${status()}
    ${localOnly()?serverNote:'<div class="ar-online">'+league(arcade)+'</div>'}`
}

function derby(arcade){
  const round=arcade.active('derby')
  const {homers,best}=arcade.derbyBest
  return `${poster('derby','Power round','Go deep',derbyPitches+' pitches · 90 mph bat')}
    <div class="ar-duo"><div>Most homers<b>${homers}</b></div><div>Longest homer<b>${feet(best)}</b></div></div>
    <p class="note">Twelve fastballs down the middle at 84–88 mph. Every ball over the fence in fair territory counts. Let it travel a little deeper to get lift.</p>
    ${roundControls('derby',round,'Start derby')}${status()}`
}

const side=(entry,label)=>`<div><small>${label}</small>${esc(entry?.name??'Open seat')}<b>${entry?.score!=null?pts(entry.score):entry?'Ready':'Waiting'}</b></div>`
function match(room){
  const {you,opponent,done}=room
  const label=!done?(opponent?'Match in progress':'Waiting for a challenger'):
    you.score===opponent.score?'Tie game':you.score>opponent.score?'You win':'Opponent wins'
  return `<div class="ar-header"><h3>${label}</h3>${control('check',icon('reset')+' Refresh','ar-quiet')}</div>
    <div class="ar-duo">${side(you,'You')}${side(opponent,'Challenger')}</div>`
}

function roomPanel(arcade,recap=false){
  const {room,code}=arcade
  const round=arcade.active('arena')
  const invite=room&&!room.opponent?control('invite','Copy invite'):''
  const error=arcade.roomError?`<p class="ar-message" role="status">${esc(arcade.roomError)}</p>`:''
  if(!room)return `${error}${code?control('check','Reconnect to '+esc(code),'secondary'):''}`
  const submit=room.you?.score==null&&round?.done
  return `${error}${match(room)}
    <div class="ar-row"><span class="ar-code">Code <b>${esc(room.code)}</b></span>${invite}
      ${!recap?book(round):''}</div>
    ${submit?control('postMatch','Submit my score · '+pts(round.state.arcade.points),recap?'secondary':'primary'):
      !recap&&room.you?.score==null?launch('arena',round?'Resume match':'Play my round'):''}
    ${submit?'<p class="note">Send swing timings to verify your score. Each player can submit once.</p>':''}`
}

function arena(arcade){
  const local=arcade.active('versus')
  const nextPlayer=local?.done&&local.state.arcade.target==null
  const newMatch=local?.done&&!nextPlayer
  const label=nextPlayer?'Player 2 up':newMatch?'New local match':local?'Resume local match':'Play on this device'
  const header=poster('arena','Two players','Face off','One pitch sequence · Two scores')
  const localPanel=`<h3>Pass and play</h3>
    <p class="note">Share a screen. Player 1 sets a target, then Player 2 gets the same pitches. Works offline.</p>
    ${local?localResult(local):''}
    ${launch('versus',label,!!newMatch,localOnly()?'primary':'secondary')}${history(local,false)}`
  if(localOnly())return `${header}<p class="note">${pitchesPerRound} pitches each. ${discipline}</p>${localPanel}${serverNote}`
  return `${header}
    <p class="note">Each player gets ${pitchesPerRound} pitches. Finish within 24 hours. ${discipline}</p>
    <div class="ar-online">${roomPanel(arcade)}</div>
    <div class="ar-controls">
      ${control('create',arcade.code?'Create new match':'Create private match',arcade.room&&!arcade.room.done?'secondary':'primary')}
      <form class="ar-join">
        <input type="text" aria-label="Six-character match code" placeholder="Match code" maxlength="6" autocapitalize="characters" autocomplete="off" spellcheck="false">
        <button type="submit" class="ar-option">Join match</button>
      </form>
    </div>
    ${status()}${localPanel}`
}

function localResult(round){
  const {target,points}=round.state.arcade
  const one=target==null
  const result=one?'Player 1':!round.done?'Player 2':target===points?'Tie game':target>points?'Player 1 wins':'Player 2 wins'
  return `<div class="ar-header"><b>${result}</b><span>${one?pts(points):'P1 '+target+' · P2 '+points}</span></div>`
}

export function arcadeView(mode,arcade){
  const tabs=[['daily','Daily'],['derby','Derby'],['arena','Head-to-head']]
  const current=mode==='versus'?'arena':mode
  return `<section class="ar-panel" data-mode="${current}">
    <div class="tabs" role="group" aria-label="Arcade events">${tabs.map(([id,name])=>
      `<button type="button" class="${id===current?'active':''}" data-action="${id}" ${id===current?'aria-current="page"':''}>${name}</button>`).join('')}</div>
    ${({daily,derby,arena})[current](arcade)}
    ${warning(arcade)}<div class="ar-foot">${fixed}</div>
  </section>`
}

const targetScore=a=>a.target==null?'':pts(a.target)+' to tie'
export function arcadeBoard(state){
  const a=state.arcade
  const derby=a.mode==='derby'
  const label=a.mode==='versus'?(a.target==null?'Player 1':'Player 2'):{daily:'Daily',derby:'Derby',arena:'Duel'}[a.mode]
  return `<span class="sb-strip ar-strip">
    <span>${label}<b>${a.points} ${derby?'HR':'pts'}</b></span>
    <span>Left<b>${a.total-a.played}</b></span>
    <span>${derby?'Long':'Hits'}<b>${derby?feet(a.best):a.hits}</b></span>
    <span>${a.target!=null?'Target':derby?'Pitches':'HR'}<b>${a.target??(derby?a.total:a.homers)}</b></span>
  </span>`
}

export function arcadeCard(attempt){
  const a=attempt.state.arcade
  const goal=targetScore(a)||(a.mode==='derby'?'Longest · '+feet(a.best):'100 points per base')
  return `<span>${icon('trophy')}${titles[a.mode]}</span><b>${attempt.done?'Round complete':goal}</b>
    <span>${icon('history')} Pitch log · ${a.played} / ${a.total} ${icon('right')}</span>`
}

const earned=(mode,play)=>mode==='derby'?'':play.points?' +'+play.points:''
export function arcadeBanner(attempt,record){
  const {name,mode,scenario}=attempt
  const a=attempt.state.arcade
  if(!record)return `<strong class="accent">${name}</strong>
    <p>${a.target!=null?'Player 2 · '+targetScore(a):scenario.goal}</p><p class="reveal">${fixed}</p>`
  const {play,pitch,swing}=record
  return `<strong class="${play.points?'accent':''}">${esc(play.title)}${earned(mode,play)}</strong>
    <p>${esc(play.detail)}</p>
    <p class="reveal">${esc(pitchNames[pitch.id])} · ${pitch.mph} mph · ${swing?swingTiming(record).label:'Take'}</p>`
}

function pitchRow(record,index){
  const {pitch,play}=record
  return `<button type="button" data-action="situationReplay" data-index="${index}" class="sb-replay">
    <span class="sb-spoken">Replay pitch</span><span class="sb-number">${index+1}</span>
    <span>${esc(play.title)}<small>${esc(pitchNames[pitch.id])} · ${pitch.mph} mph · ${swingTiming(record).label}</small></span>
    <span class="sb-change"><b>${play.before.arcade.mode==='derby'?record.result.bases===4?feet(record.result.distance):'':earned('',play)}</b></span>
    ${icon('right')}</button>`
}

function dailyRecap(arcade){
  if(localOnly())return share
  const me=arcade.board?.day===arcade.day?arcade.board.me:null
  const best=arcade.dailyBest
  const posted=me?.score!=null&&me.score>=best?.points
  return `<div class="ar-row">${share}${posted||!best?'':control('postDaily','Post best · '+pts(best.points))}</div>
    <p class="note">${posted?'Posted as '+esc(me.name):'Post your best score and swing timings to the public board under a generated nickname.'}</p>
    ${arcade.boardError?`<p class="ar-message">${esc(arcade.boardError)}</p>`:''}`
}

export function arcadeRecap(round,arcade,canRecord=false){
  const {mode,records,state,done}=round
  const a=state.arcade
  const best=mode==='daily'&&round.seed===arcade.day?arcade.dailyBest:null
  const label=mode==='daily'?date(round.seed)+' · UTC':mode==='arena'?'Room '+esc(round.seed):titles[mode]
  const summary=mode==='daily'&&best?arcade.streak+'-day streak · Best today '+pts(best.points):
    mode==='derby'?'Record · '+arcade.derbyBest.homers+' HR · Longest '+feet(arcade.derbyBest.best):
    a.homers?'Longest homer · '+feet(a.best):round.scenario.goal
  return `<section class="sb-recap ar-panel" data-mode="${mode}">
    <div class="sb-heading"><b>${label}</b><strong class="sb-won">${done?'Final':a.played+' / '+a.total}</strong></div>
    <div class="sb-summary">${arcadeBoard(state)}</div>
    ${lines(round)}
    ${mode==='versus'?localResult(round):`<p class="note">${summary}</p>`}
    ${done&&mode==='daily'?`<div class="ar-online">${best?dailyRecap(arcade):share}</div>`:''}
    ${done&&mode==='derby'?share:''}
    ${mode==='arena'?`<div class="ar-online">${roomPanel(arcade,true)}</div>`:''}
    ${status()}${warning(arcade)}
    ${records.some(r=>r.result.contact)?highlightButtons(canRecord):''}
    ${records.length?`<div class="sb-heading"><b>Pitch log</b><small>Select a pitch to replay</small></div>
      ${records.map(pitchRow).reverse().join('')}`:''}
  </section>`
}

function shareText(round){
  const a=round.state.arcade
  const derby=a.mode==='derby'
  const title=derby?titles.derby:'Daily ten · '+round.seed
  const line=derby?a.homers+' HR · Longest '+feet(a.best):pts(a.points)+' · '+a.hits+' hits · '+a.homers+' HR'
  const sequence=round.records.map(r=>r.result.bases===4?'🟩':r.play.points?'🟦':'⬛').join('')
  const link=location.protocol==='file:'?'':location.origin+location.pathname+'#'+a.mode
  return ['BatterBox · '+title,line,sequence,link].filter(Boolean).join('\n')
}

async function copyText(text,box){
  try{
    await navigator.clipboard.writeText(text)
    box.textContent='Copied to clipboard.'
  }catch{
    box.textContent='Select and copy the text below.'
    const field=document.createElement('textarea')
    field.readOnly=true
    field.setAttribute('aria-label','Text to copy')
    field.value=text
    box.appendChild(field)
    field.select()
  }
}

function paintOnline(panel,arcade){
  const region=panel.querySelector('.ar-online')
  if(!region)return
  const recap=panel.classList.contains('sb-recap')
  const focus=region.contains(document.activeElement)?document.activeElement.dataset.arcade:null
  region.innerHTML=panel.dataset.mode==='daily'?(recap?dailyRecap(arcade):league(arcade)):roomPanel(arcade,recap)
  if(focus){
    const next=[...region.querySelectorAll('[data-arcade]')].find(b=>b.dataset.arcade===focus)
    ;(next??region.querySelector('button'))?.focus({preventScroll:true})
  }
}

export async function arcadeAction(button,arcade,refresh){
  const panel=button.closest('.ar-panel')
  if(!panel||panel.getAttribute('aria-busy')==='true')return
  const live=panel.querySelector('.ar-status')
  const key=button.dataset.arcade
  const mode=panel.dataset.mode
  if(key==='invite')return copyText(location.origin+location.pathname+'#match/'+arcade.code,live)
  if(key==='share'){
    const saved=arcade.rounds.get(mode)
    if(saved)return copyText(shareText(saved),live)
    return
  }
  const form=panel.querySelector('.ar-join')
  const join=!key&&form?.contains(button)
  const action=join?()=>arcade.loadRoom(form.querySelector('input').value):{
    create:()=>arcade.createRoom(),check:()=>arcade.refreshRoom(),postMatch:()=>arcade.postMatch(),
    rank:()=>arcade.leaderboard(),postDaily:()=>arcade.leaderboard(true)
  }[key]
  if(!action)return
  live.textContent='Connecting…'
  panel.setAttribute('aria-busy','true')
  try{await action()}
  finally{
    live.textContent=''
    panel.removeAttribute('aria-busy')
  }
  if(!panel.isConnected||!panel.closest('dialog')?.open)return
  if((join||key==='create')&&!arcade.roomError)return refresh()
  paintOnline(panel,arcade)
  if(join&&arcade.roomError)form.querySelector('input').focus()
}

export function renderArcade(el,mode,arcade,refresh){
  const panel=el.querySelector('.ar-panel')
  if(!panel)return
  const active=()=>el.open&&el.contains(panel)
  panel.onclick=e=>{
    const button=e.target.closest('[data-arcade]')
    if(!button)return
    e.stopPropagation()
    arcadeAction(button,arcade,refresh)
  }
  const form=panel.querySelector('.ar-join')
  if(form)form.onsubmit=e=>{
    e.preventDefault()
    arcadeAction(form.querySelector('button'),arcade,refresh)
  }
  if(localOnly())return
  if(mode==='daily'&&!panel.classList.contains('sb-recap')){
    arcade.leaderboard().then(()=>{if(active())paintOnline(panel,arcade)})
  }
  if(mode!=='arena')return
  async function poll(){
    if(!active()||!arcade.code||arcade.room?.done)return
    if(!document.hidden&&!arcade.roomPending&&!panel.hasAttribute('aria-busy')){
      const old=arcade.room
      await arcade.refreshRoom()
      if(!active())return
      if(JSON.stringify(old)!==JSON.stringify(arcade.room)||arcade.roomError)paintOnline(panel,arcade)
      if(arcade.roomError)return
    }
    setTimeout(poll,10000)
  }
  if(arcade.code&&!arcade.roomError)poll()
}
