import { distanceLabel, playDistance, sprayLabel } from './flight.js'
import { $, icon, esc, signed, number } from './icons.js'
import { MOUND_HEIGHT, PITCHES, ZONE_HEIGHT, makePitch, evaluateSwing } from './physics.js'
import { gameLibrary, gameLink, gameDrills } from './seasonPanel.js'
import { seasonByKey } from './seasons.js'
import { TRACKED } from './statcast.js'
import { pitchLens, projectPitch } from './optics.js'
import { CLASSIC, MODERN, MAJORS, AA, BP_COACH } from './roster.js'
import { pitchCue } from './tips.js'
import { guide, lesson } from './guide.js'
import { pitchPair, tunnelMarkup, movePlane } from './tunnel.js'
import { trajectory } from './trajectory.js'
import { drillReport } from './drillReport.js'
import { playMenu } from './playMenu.js'
import { leagueView,leagueRecap,resetLeagueView } from './leagueView.js'
import { arcadeView,arcadeRecap,renderArcade } from './arcadeView.js'
import { situationMenu } from './situationView.js'
import { situationRecap, highlightButtons } from './situationBoard.js'
import { momentPicker, momentLink } from './momentView.js'
import { moments, momentById } from './momentCatalog.js'
import { ordinal } from './matchup.js'
import { readHitter } from './scouting.js'
import { contractView, careerView, renderCareer, careerLink, careerRecap } from './careerView.js'
import { SWING_LEAD, swingTiming, timingLabel } from './pitchTiming.js'
import { runnerTime } from './infield.js'
import { graphicsModes, lightModes } from './renderQuality.js'
import { presentation, parkModes, weatherModes, stances, replayCameras, venueSettings } from './presentation.js'
import { locations, pitchNames, profileSize, heights } from './practice.js'
import baseball from './baseball.svg'
import audioCredits from './audioCredits.html?raw'
import { DeliveryStudy, studyMarkup } from './study.js'
import { BoxPanel, boxMarkup, boxSummary } from './boxPanel.js'
import './panels.css'
import { playerChoices,playerDefaults } from './playerStyle.js'
import { lockerMarkup,previewHitter } from './locker.js'

const names={
  locker:['Locker room','shirt'],
  seasons:['Game pitches','pulse'],lab:['Pitch lab','focus'],box:['Batter’s box','feet'],
  pitches:['Choose pitch','target'],tune:['Pitch settings','sliders'],settings:['Practice settings','settings'],
  strategy:['Pitch strategy','pulse'],
  drill:['Five-swing drill','target'],
  situations:['Play ball','trophy'],
  league:['Nine innings','trophy'],playoffs:['Championship','trophy'],resetLeague:['Start over?','reset'],
  daily:['Daily challenge','target'],derby:['Home Run Derby','trophy'],arena:['Head-to-head','gamepad'],scorebook:['Bottom of the ninth','trophy'],
  moments:['Major Moments','trophy'],
  career:['Career','trophy'],resetCareer:['Reset career?','reset'],newSeason:['Start next season?','trophy'],
  study:['Pitcher profiles','shirt'],roster:['Pitcher profiles','shirt'],aa:['Pitcher profiles','shirt'],controls:['Controls','gamepad'],
  stats:['Session stats','stats'],log:['Pitch history','history'],progress:['Progress','trend'],
  guide:['Pitch recognition','book'],record:['Pitch review','pulse'],new:['New session','reset'],
}
const action=(key,text,cls='secondary')=>`<button data-action="${key}" class="${cls}">${text}</button>`
const link=(to,txt,i='right')=>action(to,txt+icon(i),'panel-link')
const strategyLink=()=>link('strategy',icon('pulse')+' Pitch strategy <kbd>Q</kbd>')
const desc=text=>`<p class="note">${text}</p>`
const tabs=(view,items)=>`<div class="tabs">${Object.entries(items).map(([id,text])=>action(id,text,view===id?'active':'')).join('')}</div>`
const check=on=>on?icon('check'):icon('right')
const toggle=(k,v,label)=>`<button data-toggle="${k}" class="row" aria-pressed="${v}">${label}<span class="switch"></span></button>`
function contactHint(status,enabled){
  if(status==='unavailable')return '3D contact is unavailable in this browser. Standard contact is active.'
  if(!enabled)return 'Standard contact allows more timing error. Turn on 3D for realistic hits and misses.'
  if(status==='loading')return 'Loading 3D contact…'
  return 'The ball must touch the moving bat. Pitch review shows the impact point and bat speed.'
}
function contactToggle(enabled,status){
  return `<button data-toggle="contactPhysics" class="row contact-option" aria-pressed="${enabled}"
    aria-disabled="${status==='unavailable'}" aria-labelledby="contact-label" aria-describedby="contact-hint">
    <span><span id="contact-label">3D contact</span><small>Experimental</small>
    <span role="status" id="contact-hint">${contactHint(status,enabled)}</span></span><span class="switch"></span></button>`
}
function bendDetail(bend){
  if(!Number.isFinite(bend)||Math.abs(bend)<.1)return ''
  return desc(`Curved ${Math.abs(bend).toFixed(1)} ft ${bend>0?'right':'left'} of the initial line.`)
}
function outfieldDetail({fielding,outfield}){
  if(!outfield?.throws.length)return ''
  const {base,bases,runnerTime,tagTime,throws}=outfield
  const target=base===2?'second':'third'
  const route=[fielding.position,...throws.map(t=>t.position)].join(' → ')
  const held=bases<base
  const gap=Math.abs(runnerTime-tagTime)
  const margin=gap<.01?'less than 0.01 s':gap.toFixed(2)+' s'
  const verdict=held?`Held at ${bases===1?'first':'second'}. The tag at ${target} would beat the runner by ${margin}.`
    :`Safe at ${target} by ${margin}.`
  return desc(`<b>${route}</b> · Tag ${tagTime.toFixed(2)} s · ${held?'Projected runner':'Runner'} ${runnerTime.toFixed(2)} s<br>${verdict}`)
}
function impactDetail(impact){
  if(!Number.isFinite(impact?.along)||!Number.isFinite(impact.batSpeed))return ''
  // The bat runs from knob to end cap at ten SVG units per inch.
  const x=10*Math.max(0,Math.min(33,impact.along))
  return `<div class="stat-grid impact-detail">
    <div><small>3D contact</small>
      <svg viewBox="-18 -21 366 42" aria-hidden="true">
        <path fill="#e9c190" d="M3 -5 H86 C170 -5 222 -13.4 280 -13.4 H325 Q330 -13.4 330 -9 V9 Q330 13.4 325 13.4 H280 C222 13.4 170 5 86 5 H3 Z"/>
        <path fill="#8995a6" d="M0 -7 H6 V-5 H86 V5 H6 V7 H0 Z"/>
        <circle cx="${x}" cy="0" r="15" stroke="currentColor" stroke-width="3" fill="#101822"/>
        <circle cx="${x}" cy="0" r="8" fill="currentColor"/>
      </svg>
    </div>
    <div><small>From knob</small><b>${impact.along.toFixed(1)} in</b></div>
    <div><small>Bat speed</small><b>${impact.batSpeed.toFixed(1)} mph</b></div>
    <div><small>Exit spin</small><b>${number(Math.round(impact.spinRpm))} rpm</b></div>
  </div>`
}
const statGrid=values=>`<div class="stat-grid">${values.map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div>`
function range(key,value,label,unit,min,max,step=1){
  return `<label class="slider"><span>${label}<output>${number(value)}${unit}</output></span>
    <input type="range" data-key="${key}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}" style="--pct:${100*(value-min)/(max-min)}%"></label>`
}
function select(key,label,value,items,hint=''){
  return `<label class="row">${label}${hint}<select data-key="${key}" aria-label="${label}">${items.map(item=>{
    const [id,text]=Array.isArray(item)?item:[item,item]
    return `<option value="${id}" ${value===id?'selected':''}>${text}</option>`
  }).join('')}</select></label>`
}
const hands=[['R','Right'],['L','Left']]
const feet=inches=>Math.floor(inches/12)+'′'+inches%12+'″'
const heightOptions=profile=>[
  ...(profile?.height?[['Listed','Listed · '+feet(profile.height)]]:[]),
  ...Object.keys(heights),
]
const fitLabel=fit=>fit.year?fit.year+' Statcast median':'2008 PITCHf/x estimate'
function releaseReadout(p,profile){
  const {x,y}=p.release
  const height=y+ZONE_HEIGHT
  const fit=p.releaseFit
  const source=fit&&fit.slot===p.armSlot?
    `${fitLabel(fit)} · ${number(fit.count)} pitches${p.hand!==profile.hand?' · Mirrored':''}`:
    fit?'Modeled for your arm slot':'Modeled from height and arm slot'
  // Front elevation from behind home plate. The zone and release share
  // one scale, so the dot shows lateral offset and height without depth.
  return `<svg viewBox="-50 -98 100 106" aria-hidden="true">
    <path d="M0 -94V0M-45 0H45" stroke="#627387" stroke-dasharray="2 3"/>
    <path d="M-8.5 -42h17v24h-17z" fill="#dfeaff13" stroke="#a5b6c8" stroke-width="1.5"/>
    <path d="M-8.5 0h17v3L0 7l-8.5-4z" fill="#a5b6c8"/>
    <path d="M0 ${-height}H${x}V0" stroke="currentColor" stroke-opacity=".57" stroke-dasharray="3 3"/>
    <circle cx="${x}" cy="${-height}" r="9" fill="currentColor" fill-opacity=".15"/>
    <circle cx="${x}" cy="${-height}" r="4.3" fill="currentColor"/>
  </svg><div><small>Release point · Catcher’s view</small>
    <b>${feet(Math.round(height))} high · ${Math.round(Math.abs(x))}″ ${x<0?'left':'right'} of center</b>
    <span>${source}</span></div>`
}
const cameras=[['Plate','Behind home plate'],['Eyes','Batter’s eyes'],['Calibrated','Calibrated']]
const labLink=()=>link('lab',icon('focus')+' Pitch lab · Statcast & calibration')
const flightStats=p=>statGrid([['Release',p.mph+' mph'],['Plate',p.plateMph.toFixed(1)+' mph'],
  p.extension==null?['Distance',p.release.z.toFixed(1)+' ft']:['Extension',p.extension.toFixed(2)+' ft'],['Flight',Math.round(p.duration*1000)+' ms']])
function seasonOffer(p){
  const season=seasonByKey(p.profile?.id)
  return season?`<button class="season-link" data-season="${season.key}">${icon('pulse')}
    <span>Face the ${season.year} season<small>${number(season.rows.length)} game pitches · Original speeds and locations</small></span>${icon('right')}</button>`:''
}
function gameDetails(p){
  const row=p.savant
  const legacy=row.reference==='release'
  const measured=(value,unit)=>value==null?'—':number(value)+unit
  return desc(`${legacy?'PITCHf/x':'Statcast'} · ${esc(row.date)} · Game ${Number(row.game)} · PA ${Number(row.ab)} · Pitch ${Number(row.no)}`)+
    statGrid([['Release X',signed(p.release.x)+'″'],['Height',(p.release.y+30).toFixed(1)+'″'],
      ['Horiz. break',signed(p.breakX)+'″'],['Induced vert.',signed(p.breakY)+'″']])+
    (legacy?desc('The 2008 export assumes a 6 ft extension. Spin and arm angle are unmeasured. The ball follows the fitted path.'):
      statGrid([['Effective',measured(row.effective,' mph')],['Spin rate',measured(row.spin,' rpm')],
        ['Spin axis',measured(row.spinAxis,'°')],['Arm angle',measured(row.arm,'°')]])+
      desc('Effective speed is Savant’s extension-adjusted value. At 1×, playback follows the fitted travel time. A dash means no measurement.'))
}
function historyTiming(record){
  if(!record.swing)return 'Take'
  const {label,speed}=swingTiming(record)
  return label+(speed===1?'':speed?' · '+speed+'×':' · 1× reference')
}
function timingStrip(record){
  const {speed,arrival,target,start,label}=swingTiming(record)
  // Keep an early input and a cut after the ball passed in view.
  const from=Math.min(0,start??0),to=Math.max(arrival,start??0)
  const pct=t=>100*(t-from)/(to-from)+'%'
  const time=t=>Math.round(t)+' ms'
  const actual=start!=null?time(start):record.swing?'Unknown':'—'
  return `<section class="swing-timing" aria-label="Swing timing">
    <div><b>From release · ${speed?speed+'×':'1× reference'}</b><strong>${label}</strong></div>
    <div class="swing-track" aria-hidden="true">
      <i style="left:${pct(0)}"></i><i style="left:${pct(arrival)}"></i>
      <i class="swing-target" style="left:${pct(target)}"></i>
      ${start==null?'':`<i class="swing-start" style="left:${pct(start)}"></i>`}
    </div>
    <div class="swing-times">
      <span><small><i class="swing-target"></i>Target start</small>${time(target)}</span>
      <span><small>${start==null?'':'<i class="swing-start"></i>'}Your start</small>${actual}</span>
      <span><small>Ball arrives</small>${time(arrival)}</span>
    </div>
  </section>`
}
const rosterTabs=view=>tabs(view,{roster:'Major leagues',aa:'Double-A',study:'Delivery study',seasons:'Game pitches'})
const statTabs=view=>tabs(view,{stats:'Session',log:'Pitch history',progress:'Progress'})
export class Panels {
  constructor(practice,session,refresh,clear,setVolume){
    this.p=practice
    this.s=session
    this.refresh=refresh
    this.clear=clear
    this.setVolume=setVolume
    this.el=$('#panel')
    this.el.oninput=e=>this.oninput(e.target)
    this.el.onclick=e=>this.click(e)
    this.el.onkeydown=e=>{
      if(this.box)return this.box.keydown(e)
      if(this.view==='moments'&&['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault()
        const i=moments.findIndex(m=>m.id===this.momentId)
        this.selectMoment(moments[(i+(e.key==='ArrowLeft'?-1:1)+moments.length)%moments.length].id)
        return
      }
      if(this.view!=='guide'||!e.key.startsWith('Arrow'))return
      if(this.navigateGuide(e.target,e.key.slice(5)))e.preventDefault()
    }
    this.el.onclose=()=>{
      // A close event may arrive after the next dialog has opened.
      if(this.el.open)return
      this.refresh()
      document.activeElement?.blur()
    }
    window.addEventListener('resize',()=>{
      if(this.el.open&&this.view==='lab')this.previewLens()
    })
    if(typeof this.el.showModal!=='function'){
      const panel=this.el
      panel.classList.add('legacy')
      panel.showModal=()=>{
        panel.open=true
        panel.setAttribute('open','')
        $('#game').style.pointerEvents='none'
        panel.querySelector('button')?.focus()
      }
      panel.close=()=>{
        panel.open=false
        panel.removeAttribute('open')
        $('#game').style.pointerEvents=''
        panel.onclose()
      }
      document.addEventListener('keydown',e=>{
        if(panel.open&&e.key==='Escape'){e.stopImmediatePropagation();this.close()}
      })
    }
    this.el.addEventListener('pointermove',()=>this.el.querySelector('.pad-focus')?.classList.remove('pad-focus'))
  }
  show(view,record=null){
    if(view==='guide'){
      this.guideFromReview=this.el.open&&this.view==='record'
      this.guideRecord=record
    }
    const inRoster=this.el.open && ['roster','aa','study','seasons'].includes(this.view)
    this.study?.pause()
    this.study=null
    this.box=null
    if(view==='roster' && !inRoster && AA.includes(this.p.profile))view='aa'
    const fromSettings=['box','locker'].includes(view)&&this.el.open&&this.view==='settings'
    const fromBox=view==='locker'&&this.el.open&&this.view==='box'
    this.careerLocker=view==='locker'&&this.el.open&&this.view==='career'
    this.pair=null
    this.view=view
    const [defaultTitle,ico]=names[view]
    const attempt=view==='scorebook'?this.situation:null
    const fixture=attempt?.state.career
    const moment=momentById(attempt?.state.moment)
    const club=attempt?.state.league
    const round=attempt?.state.arcade
    const title=club?club.roundName+(club.mode==='playoffs'?' · Game '+club.game:' · Scorebook'):round?attempt.name:fixture?fixture.tier+' · Game '+fixture.game:moment?
      moment.year+' · Game '+moment.game+' · Bottom '+ordinal(moment.inning):defaultTitle
    const hub=['league','playoffs','daily','derby','arena','moments','career'].includes(view)
    const back=hub?'situations':this.careerLocker?'career':fromSettings?'settings':fromBox?'box':view==='guide'&&this.guideFromReview?'record':view==='record'?'log':view==='new'?'stats':null
    const p=this.p
    let content,footer=''
    switch(view){
      case 'lab':content=this.lab();break
      case 'locker':content=lockerMarkup(p.settings,select);break
      case 'seasons':content=rosterTabs(view)+gameLibrary(p.season);break
      case 'box':content=boxMarkup(
        select('batter','Batting side',p.settings.batter,hands,'<kbd class="box-pad">Y / △</kbd>')+
        select('stance','Stance',p.settings.stance,stances,'<kbd class="box-pad">LB / RB</kbd>')+
        link('locker',icon('shirt')+' Locker room <small>#'+p.settings.jerseyNumber+' · '+p.settings.gear+'</small>'));break
      case 'pitches':content=this.pitches();break
      case 'study':content=rosterTabs(view)+studyMarkup(p.profile??MAJORS.find(r=>r.id===p.season?.key),p.settings.windup);break
      case 'roster':case 'aa':content=this.roster(view);break
      case 'tune':content=strategyLink()+this.tune();break
      case 'strategy':content=this.strategy();break
      case 'settings':content=this.settings();break
      case 'guide':content=guide(p,record?.pitch.id??p.id,record);break
      case 'stats':content=this.stats();break
      case 'log':content=this.log();break
      case 'progress':content=this.progress();break
      case 'drill':content=this.drillSummary();break
      case 'situations':content=playMenu(careerLink(),momentLink())+situationMenu();break
      case 'league':case 'playoffs':content=leagueView(this.getLeague(),view,p.settings.weather);break
      case 'resetLeague':content=resetLeagueView(this.getLeague(),this.resetMode);break
      case 'daily':case 'derby':case 'arena':content=arcadeView(view,this.arcade);break
      case 'moments':{
        content=momentPicker(this.momentId,this.momentSaves,this.momentWins)
        const last=this.momentSaves.get(this.momentId)
        const label='Play Game '+momentById(this.momentId).game
        footer=last&&!last.done? action('resumeMoment','Resume inning','primary')+action('playMoment','Start over'):
          action('playMoment',label,'primary')+(last?action('resumeMoment','Last result'):'')
        break
      }
      case 'career':content=careerView(this.getCareer());break
      case 'newSeason':
        content=contractView(this.getCareer())+action('career','Keep this season','primary')
        break
      case 'resetCareer':
        content=desc('This clears your career games, stats and badges. Your locker, practice history and Major Moments stay saved.')+
          action('career','Keep my career','primary')+action('confirmReset','Clear career')
        break
      case 'scorebook':{
        let summary=fixture?careerRecap(attempt,attempt.career):club?leagueRecap(attempt):''
        if(club||fixture?.adaptive){
          const report=readHitter(attempt.records.filter(r=>!r.pitch.command),club?attempt.state.batter:attempt.player.batter)
          if(report.looks)summary+=desc('Scouting report · '+report.label+' · Last '+report.looks+' pitches from this side')
        }
        content=round?arcadeRecap(attempt,this.arcade,this.canRecord?.()):situationRecap(attempt,this.canRecord?.(),summary)
        const resume=action('close','Continue','primary')
        if(round){
          const lobby=['versus','arena'].includes(round.mode)?'arena':round.mode
          const handoff=round.mode==='versus'&&round.target==null
          const label=handoff?'Player 2 up':round.mode==='versus'?'New match':'Play again'
          footer=!attempt.done?resume:round.mode==='arena'?'':`<button class="primary" data-action="playArcade" data-mode="${round.mode}" data-fresh="${!handoff}">${label}</button>`
          footer+=action(lobby,names[lobby][0],footer?'secondary':'primary')
        }else if(club){
          footer=(attempt.done?'':resume)+action(club.mode,names[club.mode][0],attempt.done?'primary':'secondary')
        }else if(fixture){
          const next=attempt.career.next
          const advance=next&&attempt===attempt.career.games.at(-1)
          footer=attempt.done?(advance?action('playCareer','Play game '+next.game,'primary'):''):resume
          footer+=action('career',attempt.career.seasonComplete?'Season recap':'Career',footer?'secondary':'primary')
        }else{
          footer=(attempt.done?action('retrySituation','Retry','primary'):resume)+
            (moment?action('moments','Major Moments'):action('situations','Situations'))
        }
        break
      }
      case 'record':content=this.review();break
      case 'new':content=desc('Save your current totals in Progress and start with a fresh count. Individual pitch replays will be cleared.')+action('reset','Save and start fresh','primary')+action('stats','Keep practicing');break
      case 'controls':content=this.controls();break
    }
    this.el.dataset.view=view
    this.el.innerHTML=`<div class="panel-top">${back?action(back,icon('back'),'squared'):icon(ico)}<h2 id="panelTitle">${title}</h2><button data-action="close" class="squared" aria-label="Close">${icon('x')}</button></div>
      <div class="panel-body">${content}</div>
      ${view==='locker'?'<div class="panel-bottom">'+action('resetKit','Reset look')+action('close','Done','primary')+'</div>':''}
      ${['tune','settings','strategy'].includes(view)?'<div class="panel-bottom">'+action('close','Done','primary')+'</div>':''}
      ${footer?'<div class="panel-bottom">'+footer+'</div>':''}
      ${view==='drill'?'<div class="panel-bottom">'+action('resumeDrill',p.blind?'Resume matchup':'Resume practice','primary')+action('againDrill','Five more swings')+'</div>':''}`
    if(!this.el.open)this.el.showModal()
    this.el.querySelector('.panel-body').scrollTop=0
    if(view==='career')renderCareer(this.el,this.getCareer())
    if(round||['daily','derby','arena'].includes(view)){
      const current=this.el.querySelector('.panel-body')
      renderArcade(this.el,round?.mode??view,this.arcade,()=>{
        if(this.el.open&&this.el.contains(current))this.show(view)
      })
    }
    if(hub||['resetLeague','drill','scorebook','situations','resetCareer','newSeason'].includes(view)){
      const resume=this.el.querySelector(view==='situations'?'[data-scenario]':'.primary')
      if(!resume)return
      if(this.padMode)this.focus(resume)
      else resume.focus({preventScroll:true})
      return
    }
    if(view==='box'){
      this.box=new BoxPanel(this.el,p.settings,()=>{this.clear();this.refresh()},()=>this.close(),this.padMode)
      return
    }
    if(view==='study')this.study=new DeliveryStudy(this.el,p.settings.windup,p.settings.delivery)
    if(view==='tune'&&!p.season)this.breaks()
    if(view==='settings')this.venueControls()
    if(view==='locker'){
      this.contactPose=false
      previewHitter(this.el,p.settings)
    }
    if(view==='lab')this.previewLens()
    if(this.pair)movePlane(this.el.querySelector('[data-key=tunnel]'),this.pair)
    if(view==='guide')return this.selectLesson(record?.pitch.id??p.id,false)
    if(this.padMode){
      const tab=inRoster && this.el.querySelector('.tabs .active')
      const firstTrack=view==='lab'&&this.el.querySelector('[data-track]')
      this.focus(tab||firstTrack||this.el.querySelector('.panel-body button,.panel-body input,.panel-body select,.panel-body [tabindex]'))
    }
  }
  close(){
    if(this.careerLocker)return this.show('career')
    this.padMode=false
    this.el.close()
  }
  selectMoment(id){
    if(!momentById(id))return
    this.momentId=id
    this.show('moments')
  }
  roster(view){
    const isAA=view==='aa'
    const cards=roster=>'<div class="pitcher-list">'+roster.map(p=>`<button class="profile ${p.id===this.p.profile?.id?'chosen':''}" data-profile="${p.id}" aria-pressed="${p===this.p.profile}">
        <span class="code">${p.hand}HP</span><div><b>${p.name}</b><small>${p.height?feet(p.height):profileSize(p)} · ${p.armSlot}° slot</small>
        ${p.height?`<span class="profile-source">Release · ${p.releaseFit?fitLabel(p.releaseFit):'Height and slot model'}</span>`:''}
        ${desc(p.note)}<span class="arsenal">${p.pitches.map(s=>`<em>${pitchNames[s.id]} · ${s.mph}</em>`).join('')}</span></div>
        ${check(p.id===this.p.profile?.id)}</button>`).join('')+'</div>'
    const coach=this.p.profile===BP_COACH
    const custom=!this.p.profile&&!this.p.tracked&&!this.p.season
    return `<div class="practice-pitchers">
      <button class="row ${coach?'chosen':''}" data-profile="${BP_COACH.id}" aria-pressed="${coach}">
        ${icon('target')}<span>${BP_COACH.name}<small>${BP_COACH.pitches[0].mph} mph · Down the middle</small></span>${check(coach)}
      </button>
      ${action('custom',icon('sliders')+'<span>Custom pitcher<small>All '+PITCHES.length+' pitches</small></span>'+check(custom),'row custom'+(custom?' chosen':''))}
      </div>`+
      rosterTabs(view)+
      (isAA?desc('These fictional Double-A pitchers vary in command, speed and spin. Each starts in Blind Mix.')+cards(AA):
        desc('Each pitcher starts in Blind Mix. Use Delivery study for a closer look at the windup, stride and release.')+
        '<h3>Modern pitchers <small>Statcast medians and pitch mixes</small></h3>'+cards(MODERN)+
        '<h3>Classic pitchers <small>Estimated arsenals</small></h3>'+cards(CLASSIC))
  }
  pitches(){
    const p=this.p
    if(p.season)return gameDrills(p)
    return seasonOffer(p)+link('tune',icon('sliders')+' Adjust pitch settings')+
      labLink()+
      toggle('blind',p.blind,icon('shuffle')+' Blind Mix')+
      desc(p.adaptive?'Adaptive pitching locks in a pitch before each delivery using the count and your recent swings. Choose a pitch below to repeat it.':'Blind Mix plans 24 pitches at a time and reveals each after it reaches the plate. Choose a pitch below to repeat it.')+
      (p.profile?link('roster',p.profile.name+' repertoire · Change pitcher'):'')+
      p.repertoire.map(preset=>{
        const opt=p.options(preset.id)
        const on=!p.blind&&!p.tracked&&p.id===opt.id
        return `<button data-pitch="${opt.id}" class="row choice ${on?'chosen':''}"><span class="code">${opt.abbr}</span>
          <span>${pitchNames[opt.id]}</span><small>${opt.mph} mph</small>${check(on)}</button>`
      }).join('')+link('guide',icon('book')+' Pitch recognition tips')
  }
  lab(){
    const p=this.p,s=p.settings
    return `<div class="lab-grid">
      <section>
        <h3>Calibrate your screen</h3>
        ${select('camera','Camera',s.camera,cameras)}
        ${desc('Measure the game from left to right, or adjust the width until the green line measures 5 cm. Then enter your viewing distance.')}
        ${range('screenWidth',s.screenWidth,'Game width',' cm',20,160)}
        <div class="measure"><span></span>5 cm</div>
        ${range('eyeDistance',s.eyeDistance,'Eyes to screen',' cm',25,200)}
        <div class="lens-readout"></div>
        ${action('calibrate','Use calibrated view · 1×','primary')}
        ${desc('Keep your current pitcher. The camera sits 9 ft 4 in behind the plate. Check the line again after resizing.')}
      </section>
      <section>
        ${gameLink()}
        <h3>Statcast pitches</h3>
        ${desc('Pick a delivery to face it at full speed in calibrated view. Press Enter to throw it again.')}
        ${TRACKED.map(t=>`<button data-track="${t.key}" aria-pressed="${t===p.tracked}" class="row choice ${t===p.tracked?'chosen':''}">
          <span class="code">${t.hand}HP</span><span>${pitchNames[t.id]}</span><small><b>${t.mph.toFixed(1)}</b> mph</small>${check(t===p.tracked)}</button>`).join('')}
        ${desc('MLB tracking data · September 3, 2024. The pitcher is a generic model.')}
        ${p.tracked?action('manual','Return to custom pitches'):''}
      </section></div>`
  }
  previewLens(){
    const s=this.p.settings
    const w=innerWidth,h=innerHeight
    const lens=pitchLens(w,h,s,this.p.pitchOptions.releaseFit||this.p.season?MOUND_HEIGHT:0)
    const sample=this.p.tracked??(this.p.season?this.p.pitchOptions:TRACKED[0])
    const release=projectPitch(lens,sample.release)
    const arrival=projectPitch(lens,{...sample.target,z:0})
    const fov=Math.round(360/Math.PI*Math.atan(w/(2*lens.focal)))
    const bar=this.el.querySelector('.measure span')
    bar.style.width=5*w/s.screenWidth+'px'
    this.el.querySelector('.lens-readout').innerHTML=
      `<strong>${fov}° field of view</strong><span>${sample.mph} mph · Ball diameter</span>
      <div><i style="width:${release.r*2}px"></i>${(release.r*2).toFixed(1)} px ${icon('right')}
      <i style="width:${arrival.r*2}px"></i>${(arrival.r*2).toFixed(1)} px</div>`+
      (lens.center.y+14*lens.scale>h?'<small>The bottom of the zone may be off screen. A wider window or closer seat gives you a wider view.</small>':'')
  }
  tune(){
    const p=this.p, opt=p.pitchOptions
    if(p.season)return gameDrills(p)
    if(p.tracked)return `<h3>Statcast · ${pitchNames[p.id]} · ${p.hand}HP</h3>`+
      flightStats(opt)+`<div id="breaks" class="stat-grid"></div>`+
      desc('This pitch repeats its recorded path and location. Switch to custom pitching to adjust speed, spin, location or release.')+
      labLink()+action('manual','Switch to custom pitching')+link('guide',icon('book')+' Pitch recognition tips')
    return seasonOffer(p)+`<button data-action="pitches" class="row choose"><img src="${baseball}" class="baseball" alt="">${pitchNames[opt.id]}${icon('down')}</button>`+
      (p.blind?desc((p.adaptive?'Adaptive pitching':'Blind Mix')+' is on. Selecting a pitch switches to repeat practice.'):'')+
      range('mph',opt.mph,'Velocity',' mph',45,105)+
      range('rpm',opt.rpm,'Spin rate',' rpm',0,4000,5)+
      range('axis',opt.axis,'Base spin axis','°',0,359)+
      range('armSlot',opt.armSlot,'Arm slot','°',-30,90)+
      range('extension',Number(opt.extension.toFixed(2)),'Release extension',' ft',3,9,.01)+
      desc((p.profile?.releaseFit?.extension?`${p.profile.releaseFit.year} Statcast median · ${p.defaultExtension.toFixed(2)} ft of extension.`:
        'Default estimate · 54.50 ft from release to the front of the plate.')+' Changes apply to this pitcher in every view.')+
      action('resetExtension',icon('reset')+' Reset extension','panel-link')+
      (p.profile?.height?'<div id="release-point"></div>':'')+
      `<div id="breaks" class="stat-grid"></div>`+
      desc('Movement is relative to gravity alone. Axis starts at vertical and turns clockwise for a righty at 55°. Lower the arm slot to tilt the break, or switch hands to mirror it.')+
      select('hand','Pitching hand',p.hand,hands)+
      select('size','Pitcher height',p.size,heightOptions(p.profile))+
      select('target','Pitch location',p.target,locations.map((v,i)=>[i,v]))+
      labLink()+
      link('roster',icon('shirt')+(p.profile?.name||'Choose pitcher profile'))+
      link('guide',icon('book')+' Pitch recognition tips')+
      action('restore',icon('reset')+' Restore pitch defaults')
  }
  breaks(){
    const d=makePitch({...this.p.pitchOptions,seed:.5})
    const readout=$('#release-point')
    if(readout)readout.innerHTML=releaseReadout(d,this.p.profile)
    $('#breaks').innerHTML=[['Horizontal',signed(d.breakX)+'″'],['Vertical',signed(d.breakY)+'″'],['Axis',d.effectiveAxis+'°'],['Flight',Math.round(d.duration*1000)+' ms']].map(([l,n])=>`<div><small>${l}</small><b>${n}</b></div>`).join('')
  }
  setContactStatus(status){
    this.contactStatus=status
    const toggle=this.el.querySelector('[data-toggle="contactPhysics"]')
    if(!toggle)return
    toggle.setAttribute('aria-disabled',String(status==='unavailable'))
    toggle.setAttribute('aria-pressed',String(this.p.settings.contactPhysics))
    toggle.querySelector('#contact-hint').textContent=contactHint(status,this.p.settings.contactPhysics)
  }
  workload(){
    const p=this.p,{count,energy}=p.load(this.s)
    const active=p.settings.fatigue!=='Off'&&p.blind
    return `<div><b>${esc(p.profile?.name??'Custom pitcher')}</b><span>${count} thrown</span></div>
      <div class="energy" role="meter" aria-label="Estimated energy" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${energy}">
        <i style="width:${energy}%"></i></div>
      <div><span>${active?energy+'% energy':'Fatigue inactive'}</span><span>${p.adaptive?'Adaptive':p.blind?'Blind Mix':'Repeat practice'}</span></div>`
  }
  strategy(){
    const p=this.p,s=p.settings
    const form=contactToggle(s.contactPhysics,this.contactStatus)+
      select('delivery','Delivery',s.delivery,['Signature','Windup','Stretch'])+
      desc('Signature uses the pitcher’s usual motion. Windup adds a rocker where needed. Stretch starts from a quiet set.')
    if(!p.simulated)return form+desc('Pitch calling, variation and fatigue apply to simulated matchups. Recorded pitches and the BP coach keep their original settings.')+
      link('roster',icon('shirt')+' Choose a pitcher')
    return `<div class="workload" aria-live="polite">${this.workload()}</div>`+
      action('matchup','Start live matchup','primary')+
      desc('Play with adaptive calls, mixed locations, natural variation and fatigue. Keep your contact and delivery settings.')+
      form+toggle('variation',s.variation,'Natural variation')+
      desc('Vary the pace, knee lift and glove height a little on each delivery.')+
      select('calling','Pitch selection',s.calling,[['Mix','Blind Mix'],['Adaptive','Adaptive']])+
      desc('Blind Mix plans 24 pitches ahead. Adaptive follows your timing and tests spots where you chase or miss. See the reason in Pitch review.')+
      desc('Scouting report · '+readHitter(this.s.records,s.batter).label)+
      select('fatigue','Pitcher fatigue',s.fatigue,['Off','Starter','Reliever'])+
      desc('Velocity, spin and command fade with workload. Relievers tire sooner. Calls and fatigue apply only in blind practice.')+
      action('restPitcher','Rest pitcher · Keep session stats')+action('fixedDrills','Return to repeat practice')
  }
  venueControls(){
    const s=venueSettings(this.p.settings)
    const indoor=s.park==='Toronto'
    for(const key of ['lights','weather']){
      const input=this.el.querySelector('[data-key='+key+']')
      input.value=s[key]
      input.disabled=indoor
    }
    this.el.querySelector('.park-note').textContent=indoor?'The Toronto roof is closed. Outdoor settings return when you switch parks.':
      'Live weather changes the sky, wind, carry and wet-field roll in practice and league games. Fixed skies are visual only.'
  }
  settings(){
    const s=this.p.settings
    return select('mode','Swing mode',s.mode,['Simple','Hard'])+
      contactToggle(s.contactPhysics,this.contactStatus)+
      select('batter','Batting side',s.batter,hands)+
      link('box',icon('feet')+' Batter’s box <small>'+s.stance+' · '+boxSummary(s)+'</small>')+
      link('locker',icon('shirt')+' Locker room <small>#'+s.jerseyNumber+' · '+s.gear+'</small>')+
      select('camera','Camera',s.camera,cameras)+labLink()+
      select('replayCamera','Replay camera',s.replayCamera,replayCameras)+
      toggle('broadcast',s.broadcast,'Live matchup graphic')+
      select('graphics','Graphics',s.graphics,graphicsModes)+
      desc('Detail adds finer shading and softer shadows. Auto adapts before release. Performance uses simpler lighting and cached poses.')+
      select('park','Ballpark',s.park,parkModes)+
      select('lights','Stadium lights',s.lights,lightModes)+
      select('weather','Weather',s.weather,weatherModes)+'<p class="note park-note"></p>'+
      link('flyover',icon('focus')+' Stadium flyover')+
      (this.p.tracked||this.p.season?'':select('hand','Pitching hand',this.p.hand,hands))+
      strategyLink()+
      select('windup','Windup to release',s.windup,[[1,'1.0 s'],[1.6,'1.6 s'],[2,'2.0 s'],[2.5,'2.5 s']])+
      select('speed','Pitch playback speed',s.speed,[[1,'Real time'],[.75,'75%'],[.5,'50%'],[.25,'25%']])+
      range('batMph',s.batMph,'Bat speed',' mph',45,90)+
      range('volume',s.volume,'Volume','%',0,100)+
      toggle('umpire',s.umpire,'Umpire voice')+
      toggle('announcements',s.announcements,'Stadium announcer')+
      toggle('commentary',s.commentary,'Play-by-play · Local English voice if available')+
      toggle('crowd',s.crowd,'Crowd sounds')+
      [['auto','Auto pitch every 3.5 seconds'],['tips','Pitch recognition tips'],['vibration','Controller vibration'],['bat','Show hitter and bat'],['gloves','Gloves in first person'],['zone','Strike zone'],['aim','Aim reticle'],['trail','Ball trail · Standard cameras'],['calibratedTrail','Pitch trail · Calibrated camera'],['fadeGuides','Fade guides during pitches']].map(([k,l])=>toggle(k,s[k],l)).join('')+
      link('tune',icon('sliders')+' Pitch settings')+link('roster',icon('shirt')+' Pitcher profiles')+link('guide',icon('book')+' Pitch recognition tips')+
      audioCredits
  }
  selectLesson(id,redraw=true){
    const list=this.el.querySelector('.lesson-list')
    let selected
    for(const button of list.querySelectorAll('button')){
      const active=button.dataset.lesson===id
      if(active)selected=button
      button.setAttribute('aria-pressed',String(active))
      button.tabIndex=active?0:-1
    }
    if(redraw){
      const pane=this.el.querySelector('#lesson')
      pane.innerHTML=lesson(this.p,id,this.guideRecord)
      pane.scrollTop=0
    }
    this.focus(selected)
  }
  navigateGuide(el,key){
    const list=[...this.el.querySelectorAll('.lesson-list button')]
    const options=[...this.el.querySelectorAll('#lesson button')]
    const i=list.indexOf(el)
    if(i<0&&!options.includes(el))return false
    if(i>=0&&(key==='Up'||key==='Down')){
      const next=(i+list.length+(key==='Up'?-1:1))%list.length
      this.selectLesson(list[next].dataset.lesson)
    }else if(key==='Left'||(key==='Up'&&el===options[0])){
      this.focus(list.find(b=>b.tabIndex===0))
    }else if(i>=0)this.focus(options[0])
    else {
      const next=options[options.indexOf(el)+(key==='Up'?-1:1)]
      if(next)this.focus(next)
      else return false
    }
    return true
  }
  stats(){
    const {totals:t,count:c,records}=this.s
    const data=[['Pitches',t.pitches],['Swings',t.swings],['Contact',t.swings?t.contactPct+'%':'—'],['AVG',t.avg],
      ['At-bats',t.atBats],['Hits',t.hits],['Home runs',t.hr],['Best EV',t.bestExit?t.bestExit+' mph':'—'],
      ['Balls',t.balls],['Strikes',t.strikes],['Walks',t.walks],['Strikeouts',t.strikeouts]]
    return statTabs('stats')+`<h3>Inning ${c.inning} · ${c.balls}–${c.strikes} count · ${c.outs} out${c.outs===1?'':'s'}</h3>`+statGrid(data)+
      (records.length?link('last','Review last pitch')+desc('Contact includes foul balls. Batting average counts hits per completed at-bat. Fielding and carry are estimates for a generic park.'):desc('Take a pitch or swing to begin. Stats and progress are saved in this browser.'))+
      link('situations',icon('trophy')+' Situational play')+
      (t.pitches?action('new',icon('reset')+' New session'):'')
  }
  log(){
    const recs=this.s.records
    return statTabs('log')+(!recs.length?desc('Your pitch history will appear here. Choose any past pitch to review it.'):
      recs.map(({pitch,result:r,call},i)=>`<button class="row log" data-review="${i}"><span class="code">${i+1}</span><span><b class="${r.hit?'accent':''}">${esc(call||r.outcome)}</b><small>${pitchNames[pitch.id]} · ${pitch.mph} mph</small></span><small>${historyTiming(recs[i])}</small>${icon('right')}</button>`).reverse().join(''))
  }
  progress(){
    const {history,totals,records}=this.s
    const rows=[{totals,date:null},...history]
    const recent=records.filter(r=>r.result.swung).slice(-20)
    return statTabs('progress')+(this.lastDrill?link('drill',icon('target')+' Last five-swing drill'):'')+`<h3>Timing · Last 20 swings</h3>`+
      (recent.length?`<div class="timing-bars">${recent.map(r=>`<span><b style="--off:${Math.min(100,Math.max(0,50+r.result.timingMs/2))}%;--color:${r.result.contact?'var(--accent)':'#f8a67d'}" title="${timingLabel(r.result.timingMs)}"></b></span>`).join('')}</div>`+desc('All swings use the 1× clock for comparison. Above the line is late. Below it is early. Green dots show contact.'):desc('Swing at a pitch to see your timing chart.'))+
      `<h3>Session history</h3><div class="progress-line caps"><span>Session</span><span>Pitches</span><span>Hits</span><span>Contact</span><span>AVG</span></div>`+
      rows.map(({totals:t,date})=>`<div class="progress-line" tabindex="0"><span>${date?new Date(date).toLocaleDateString(undefined,{month:'short',day:'numeric'}):'Current'}</span><span>${t.pitches}</span><span>${t.hits}</span><span>${t.contactPct}%</span><span>${t.avg}</span></div>`).join('')+
      desc('Start a new session to archive these totals for comparison. History stays in this browser.')+(totals.pitches?action('new',icon('reset')+' New session'):'')
  }
  drillSummary(){
    const {source,settings,records}=this.lastDrill
    const {pitch}=source
    return `<div class="drill-info"><b>${pitchNames[pitch.id]} · ${pitch.mph} mph</b>
      <span>${esc(settings.mode)} · ${settings.speed}× · ${settings.contactPhysics?'3D':'Standard'} contact</span></div>`+
      drillReport(records)+desc('Practice swings leave the count, stats and pitch sequence unchanged.')
  }
  review(){
    const record=this.s.records[this.index]
    const p=makePitch(record.pitch)
    const {display,work,callPlan,delivery,rhythm}=record.pitch
    const r=evaluateSwing(p,record.swing)
    const prior=this.s.records[this.index-1]?.pitch
    const compare=p.savant&&prior?.savant?.season===p.savant.season
    const previous=compare?makePitch(prior):null
    if(compare)this.pair=pitchPair(previous,p)
    return `<h3>#${this.index+1} · ${pitchNames[p.id]} · ${p.mph} mph</h3>
      <div class="verdict">${record.call||r.outcome}</div>`+
      desc(esc(record.pitch.profile)+' · '+p.hand+'HP · '+esc(record.pitch.mode??'Hard')+' · '+r.description)+
      timingStrip(record)+
      action('startDrill',icon('target')+'<span>Five-swing drill<small>'+
        (record.swing?'Compare this swing with four more on the same pitch.':'Take five swings at this exact pitch.')+
        '</small></span>'+icon('right'),'panel-link drill-entry')+
      (callPlan?desc(`Adaptive · ${callPlan.balls}–${callPlan.strikes} · ${esc(callPlan.reason)}`+(callPlan.spot?'':' · Your location setting')):'')+
      (work?desc(`${esc(work.role)} · Pitch ${work.number} · ${work.energy}% energy`+(work.loss>0?` · −${work.loss} mph`:'')):'')+
      (rhythm||delivery&&delivery!=='Signature'?desc(esc(delivery??'Signature')+' delivery'+(rhythm?' · Variable tempo':'')):'')+
      (record.pitch.boxIn||record.pitch.boxUp?desc('Batter’s box · '+boxSummary(record.pitch)):'')+
      (p.savant?action('repeatGame','Face this exact pitch again'):'')+
      trajectory(p,r)+
      outfieldDetail(r)+
      (r.fielding?.firstTime!=null?desc(`At first · Defense ${r.fielding.firstTime.toFixed(2)} s · Runner ${runnerTime.toFixed(2)} s`):'')+
      (r.heightAtWall!=null?desc(`At the ${Math.round(r.wallDistance)} ft fence, the ball was ${r.heightAtWall.toFixed(1)} ft high. The fence is ${r.wallHeight} ft high.`):'')+
      (r.contact?statGrid([['Exit velo',r.exitMph+' mph'],['Launch',r.launchAngle+'°'],[distanceLabel(r),playDistance(r)+' ft'],['Off bat',esc(sprayLabel(r.sprayAngle))]]):'')+
      impactDetail(record.result.impact??r.impact)+bendDetail(r.bendFt)+
      flightStats(p)+
      (display?.retries>0?desc(`${Number(display.retries)} skipped attempt${display.retries===1?'':'s'} · Only this delivery counted.`):'')+
      (display?desc(`At ${Number(display.speed)}× the game drew ${Number(display.frames)} pitch frames. Longest gap was ${Number(display.gapMs)} ms.`+
        (display.graphics==='Performance'?' Performance graphics were active.':
          display.gapMs>55?' Try Performance in Practice settings for smoother flight.':'')):'')+
      (p.trackId?desc(`The fitted path covers ${p.release.z.toFixed(2)} ft from release to the front of the plate. MLB lists ${Math.round(p.plateTime*1000)} ms, apparently using a fixed starting distance. Arm slot is estimated.`):'')+
      (p.savant?gameDetails(p):statGrid([['Spin rate',number(p.rpm)],['Arm slot',p.armSlot+'°'],['Horizontal',signed(p.breakX)+'″'],['Vertical',signed(p.breakY)+'″']]))+
      (compare?tunnelMarkup(previous,p,this.pair):'')+
      desc(pitchCue(p,r))+
      (r.fair?select('replayCamera','Replay camera',this.p.settings.replayCamera,replayCameras):'')+
      (r.contact?highlightButtons(this.canRecord?.()):'')+
      action('replay',r.contact&&!r.fair?'Replay foul · ¼ speed off the bat':'Replay with slow-motion contact','primary')+
      (this.canRecord?.()?action('save','Record replay & save video'):'')+
      link('guide',icon('book')+' Read the '+pitchNames[p.id])+
      link('log','All pitches')
  }
  controls(){
    const speed=this.p.settings.speed
    const combos=[
      ['Start pitch','A / ✕','Enter'],['Swing','RT / R2','Space / click'],['Simple / Hard','LT / L2','D'],['Aim (Hard)','Left stick','Mouse / arrows'],['Path (Hard)','Right stick ↕','W / S'],
      ['Blind Mix','B / ○','B'],['Pitch strategy','X / □ → A / ×','Q'],['Pitch settings','X / □','P'],['Session stats','Y / △','T'],['Pitch history','—','H'],['Last pitch review','—','V'],['Center aim','—','X'],
      ['Pitcher profiles','D-pad ↑','R'],['Pitch guide','D-pad ↓','G'],['Change pitch','LB / RB','[ / ]'],
      ['Batter’s box','Click left stick','J'],['Pitch lab','Click right stick','K'],
      ['Locker room','Settings','L'],['Last contact highlight','Pitch review','I'],
      ['Five-swing drill','Pitch review','5'],['Exit drill','B / ○','Esc'],
      ['Pitch & field','Play','0'],['Nine innings','Play','1'],['Championship','Play','2'],['Daily challenge','Play','3'],
      ['Home Run Derby','Play','4'],['Head-to-head','Play','6'],['Game modes','Stats','9'],['Exit situation','B / ○','Esc'],
      ['Major Moments','Stats → Situational play','7'],['Career','Stats → Situational play','8'],
      ['Settings','Start','O'],['Controls','View','C'],['Mute / fullscreen','—','M / F'],['Navigate','D-pad','Tab / arrows'],['Select or back','A / B','Enter / Esc']]
    return `<div class="device">${icon('gamepad')}${this.connected?'Controller connected':'Keyboard ready · Press a gamepad button to connect'}</div>`+
      desc('Press Enter to start a pitch and Space to swing. Simple aims for you. Press D for Hard, then use the arrows to aim. Hold W to swing up or S to swing down. Press X to center the barrel.')+
      desc(`At ${speed}×, start your swing about ${Math.round(SWING_LEAD*1000/speed)} ms before the ball arrives, or let it pass. On a touch screen, drag to aim and tap Swing.`)+
      `<div class="controls-list">${[['Action','Gamepad','Keyboard'],...combos].map(row=>`<div>${row.map(item=>`<span>${item}</span>`).join('')}</div>`).join('')}</div>`+
      desc('Pitch & field · Select 1–3 or use the bumpers. Aim with the arrows or left stick. Press twice to release in the green. Chase with Space or A, then throw with 1–4 or the D-pad. At bat, G controls running, R steals and J changes slides.')+
      desc('Use a standard Xbox or PlayStation controller in a compatible browser. Click once to allow audio. In menus, press up or down to move and left or right to adjust.')+
      link('guide',icon('book')+' Learn to read pitches')
  }
  oninput(el){
    if(this.study)return this.study.input(el)
    const key=el.dataset.key
    if(key==='tunnel')return movePlane(el,this.pair)
    if(!key)return
    if(this.box)return this.box.update({[key]:el.value})
    const p=this.p
    if(Object.hasOwn(playerChoices,key)){
      if(playerChoices[key].includes(el.value))p.settings[key]=el.value
      previewHitter(this.el,p.settings,this.contactPose)
      return this.refresh()
    }
    const v=Object.hasOwn(presentation,key)||['hand','size','batter','mode','camera','delivery','calling','fatigue','graphics','lights'].includes(key)?el.value:Number(el.value)
    if(key in p.settings) p.settings[key]=v
    else if(key in p)p[key]=v
    else (p.tuning[p.id]??={})[key]=v
    if(this.view==='strategy'&&p.simulated){
      if(!p.blind&&(key==='calling'||key==='fatigue'&&v!=='Off'))p.toggleBlind()
      this.el.querySelector('.workload').innerHTML=this.workload()
    }
    if(el.type==='range'){
      el.previousElementSibling.querySelector('output').textContent=number(v)+el.dataset.unit
      el.style.setProperty('--pct',(v-el.min)*100/(el.max-el.min)+'%')
    }
    if(this.view==='tune')this.breaks()
    if(this.view==='lab')this.previewLens()
    if(key==='park')this.venueControls()
    if(!Object.hasOwn(presentation,key)&&!['volume','batMph','speed','windup','graphics','lights'].includes(key)){
      const keepRetry=['screenWidth','eyeDistance','mode','camera'].includes(key)
      if(!keepRetry&&key!=='batter')p.prepare()
      this.clear({keepRetry})
    }
    this.refresh()
  }
  click(e){
    if(e.target===this.el){
      const r=this.el.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.close()
      return
    }
    const el=e.target.closest('button')
    if(!el||el.getAttribute('aria-disabled')==='true')return
    const {action:a,toggle,pitch,profile,review,track}=el.dataset
    const p=this.p
    if(el.dataset.arcade)return
    const {mode,index,side,club}=el.dataset
    if(a==='pitching')return this.pitching()
    if(a==='reel'){
      this.close()
      return this.reel()
    }
    if(a==='resetLeague'){
      this.resetMode=mode
      return this.show('resetLeague')
    }
    if(a==='chooseClub'||a==='clearLeague'){
      this.adjustLeague(mode,side,club)
      this.show(mode)
      if(side&&this.padMode)this.focus(this.el.querySelector('[data-side="'+side+'"][aria-pressed=true]'))
      return
    }
    if(['playLeague','leagueBook','playArcade','arcadeBook'].includes(a)){
      return this.compete(mode,a.endsWith('Book'),Number(index),el.dataset.fresh==='true')
    }
    if(el.dataset.moment)return this.selectMoment(el.dataset.moment)
    if(a==='startCareer'||a==='playCareer'||a==='careerBook'){
      this.close()
      return this.playCareer(a==='careerBook'?Number(el.dataset.index):null)
    }
    if(a==='equipCareer'){
      const scroll=this.el.querySelector('.panel-body').scrollTop
      this.equipCareer(el.dataset.kit)
      this.show('career')
      this.el.querySelector('.panel-body').scrollTop=scroll
      const kit=this.el.querySelector('.cr-kits [aria-pressed=true]')
      if(this.padMode)this.focus(kit)
      else kit.focus({preventScroll:true})
      return
    }
    if(a==='confirmReset'||a==='confirmSeason')return this.changeCareer(a==='confirmSeason',el.dataset.deal)
    if(a==='flyover')return this.flyover()
    if(a==='resetKit'){
      Object.assign(p.settings,playerDefaults)
      for(const [key,value] of Object.entries(playerDefaults))this.el.querySelector('[data-key='+key+']').value=value
      this.refresh()
      return previewHitter(this.el,p.settings,this.contactPose)
    }
    if(a==='hitPose'||a==='readyPose'){
      this.contactPose=a==='hitPose'
      return previewHitter(this.el,p.settings,this.contactPose)
    }
    if(a==='highlight'||a==='saveHighlight'){
      const record=this.view==='scorebook'?this.situation.records.findLast(r=>r.result.contact):this.s.records[this.index]
      this.close()
      return this.replay(record,a==='saveHighlight',true)
    }
    if(a==='resumeDrill')return this.close()
    if(a==='playMoment'||a==='resumeMoment'){
      this.close()
      return this.startSituation(this.momentId,a==='resumeMoment')
    }
    if(el.dataset.scenario||a==='retrySituation'){
      const id=el.dataset.scenario??this.situation.scenario.id
      this.close()
      return this.startSituation(id)
    }
    if(a==='situationReplay'){
      const record=this.situation.records[el.dataset.index]
      this.close()
      return this.replay(record)
    }
    if(a==='startDrill'||a==='againDrill'){
      const fresh=a==='againDrill'
      const source=fresh?this.lastDrill.source:this.s.records[this.index]
      this.close()
      return this.startDrill(source,fresh)
    }
    if(a==='centerBox')return this.box.reset()
    if(el.dataset.study)return this.study.click(el)
    if(el.dataset.lesson)return this.selectLesson(el.dataset.lesson)
    if(a==='guide')return this.show('guide',this.view==='record'?this.s.records[this.index]:null)
    if(a==='restPitcher'){
      this.s.rest(p.workloadKey)
      this.clear() // A pending throw may still contain the old fatigue and command.
      this.el.querySelector('.workload').innerHTML=this.workload()
      el.textContent='Pitcher rested · Stats kept'
    }else if(a==='matchup'||a==='fixedDrills'){
      const live=a==='matchup'
      p.settings.calling=live?'Adaptive':'Mix'
      p.settings.variation=live
      p.settings.fatigue=live?(p.settings.fatigue==='Reliever'?'Reliever':'Starter'):'Off'
      if(!live)p.settings.delivery='Signature'
      p.blind=live
      p.target=live?2:0
      p.prepare();this.clear();this.refresh();this.close()
    }else if(a==='startTunnel'){
      p.startTunnel()
      this.clear();this.refresh();this.close()
    }else if(el.dataset.season||a==='repeatGame'){
      const row=a==='repeatGame'?(this.view==='guide'?this.guideRecord:this.s.records[this.index])?.pitch.savant:null
      p.useSeason(row?.season??el.dataset.season,row)
      this.clear();this.refresh();this.close()
    }else if(toggle){
      if(toggle==='blind'){p.toggleBlind();this.clear();this.close()}
      else p.settings[toggle]=!p.settings[toggle]
      if(toggle==='contactPhysics')this.setContactStatus(this.contactStatus)
      else el.setAttribute('aria-pressed',String(p.settings[toggle]??p.blind))
      this.refresh()
    }else if(track||a==='calibrate'){
      if(track)p.useTrack(track)
      else{
        p.settings.camera='Calibrated'
        p.settings.speed=1
      }
      this.clear({keepRetry:!track});this.refresh();this.close()
    }else if(a==='manual'){
      if(p.season)p.useProfile(null)
      else p.pickPitch(p.id)
      this.clear();this.refresh();this.show('tune')
    }else if(pitch||profile||a==='custom'){
      if(profile&&this.study)p.settings.delivery=this.study.form
      if(pitch)p.pickPitch(pitch)
      else p.useProfile(profile)
      this.clear();this.refresh();this.close()
    }else if(a==='restore'||a==='resetExtension'){
      if(a==='restore'){
        delete p.tuning[p.id]
        p.armSlot=p.profile?.armSlot??55
        p.size=profileSize(p.profile)
        p.hand=p.profile?.hand||'R'
      }
      p.extension=p.defaultExtension
      p.prepare();this.clear();this.refresh();this.show('tune')
    }else if(review!=null||a==='last'){
      this.index=Number(review??this.s.records.length-1)
      this.show('record')
    }else if(a==='replay'||a==='save'){
      this.close()
      this.replay(this.s.records[this.index],a==='save')
    }else if(a==='reset'){
      this.lastDrill=null
      this.s.reset();this.clear();this.refresh();this.close()
    }else if(a==='close')this.close()
    else if(a)this.show(a)
  }
  focus(el){
    this.el.querySelector('.pad-focus')?.classList.remove('pad-focus')
    if(el){
      el.focus({preventScroll:true});el.classList.add('pad-focus')
      el.scrollIntoView({block:'nearest'})
    }
  }
  input(code){
    this.padMode=true
    if(this.box&&code===8)return this.show('locker')
    if(this.box)return this.box.pad(code)
    if(this.view==='guide'){
      if(code===1&&this.guideFromReview)return this.show('record')
      const active=this.el.querySelector('.pad-focus')||this.el.querySelector('.lesson-list [aria-pressed=true]')
      if(code===0&&active.closest('.lesson-list'))return this.navigateGuide(active,'Right')
      if(code>=12&&code<=15&&this.navigateGuide(active,['Up','Down','Left','Right'][code-12]))return
    }
    if(code===1||code===9){this.close();return}
    const all=[...this.el.querySelectorAll('button,select,input,[tabindex="0"]')].filter(item=>!item.disabled&&!item.closest('[hidden]'))
    let el=this.el.querySelector('.pad-focus')
    if(!el){
      el=all[1]||all[0];this.focus(el)
      if(code!==0)return
    }
    const dir=code===12||code===14?-1:1
    if(code===0&&el.tagName==='BUTTON')el.click()
    else if((code===14||code===15||code===0)&&(el.tagName==='SELECT'||el.type==='range')){
      if(el.type==='range') {
        const delta=el.dataset.key==='rpm'?25:el.dataset.key==='volume'?5:el.dataset.key==='extension'?.1:Number(el.step)
        el.value=Number(el.value)+dir*delta
      } else el.selectedIndex=(el.selectedIndex+dir+el.options.length)%el.options.length
      this.oninput(el)
    }else if(code>=12&&code<=15){
      let next=all[(all.indexOf(el)+dir+all.length)%all.length]
      // Move vertically by a whole row in the two-column pitcher picker.
      // The same controls still work when a phone stacks the cards.
      if(code===13&&this.view==='study'&&el.closest('.tabs')){
        next=this.el.querySelector('.study select')
      }else if(code<=13 && ['roster','aa','seasons'].includes(this.view)){
        const row=all.filter(item=>item.offsetTop===el.offsetTop)
        const adjacent=all[all.indexOf(dir<0?row[0]:row.at(-1))+dir]
        if(adjacent){
          const choices=all.filter(item=>item.offsetTop===adjacent.offsetTop)
          next=choices[row.indexOf(el)]||choices[0]
        }
      }
      this.focus(next)
    }
  }
}
