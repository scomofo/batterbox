import { moundPitch } from './pitching.js'
import { visitorPlay } from './defense.js'
import { weatherAt } from './weather.js'
import { Situation, situationPitch } from './situations.js'
import { boxPosition } from './box.js'
import { PITCHES } from './physics.js'
import { venueSettings } from './presentation.js'
import { callPitch, scouting, tiredPitch, workload } from './duel.js'
import { readHitter, exploit } from './scouting.js'
import { ordinal } from './matchup.js'
import { club, lineup, staff, stream, rounds } from './leagueSchedule.js'

const empty=()=>[false,false,false]
const resetCount={balls:0,strikes:0,outs:0,status:'live'}
function offense(club,player){
  return {order:lineup(club,player),slot:0,runners:[null,null,null]}
}

// Track who is on each bag as well as which bags are occupied. Apply all
// departures before arrivals so a force chain cannot overwrite a runner.
function credit(team,{title,moves,runs,before},fair){
  const batter=team.order[team.slot]
  const next=[...team.runners]
  for(const m of moves)if(m.from)next[m.from-1]=null
  let scored=0
  for(const m of moves.filter(m=>!m.out).sort((a,b)=>a.end-b.end)){
    const runner=m.from?team.runners[m.from-1]:batter
    if(m.to<4)next[m.to-1]=runner
    else if(scored++<runs)runner.runs++
  }
  team.runners=next
  if(!fair&&title!=='Walk'&&title!=='Strikeout')return false
  team.slot=(team.slot+1)%9
  batter.pa++
  if(title==='Walk')batter.walks++
  else if(title!=='Sacrifice fly')batter.atBats++
  if(title==='Strikeout')batter.strikeouts++
  if(['Single','Double','Triple','Home run'].includes(title))batter.hits++
  if(title==='Double')batter.doubles++
  if(title==='Triple')batter.triples++
  if(title==='Home run')batter.hr++
  // On ball four in the dirt only a forced run earns the hitter an RBI.
  if(title==='Walk'&&before)batter.rbi+=Number(before.bases.every(Boolean)&&runs>0)
  else if(title!=='Double play'&&title!=='Strikeout')batter.rbi+=runs
  return true
}

// Play CPU halves one plate appearance at a time. Keep the lineup turning,
// advance only forced runners on a walk and send runners earlier with two out.
function simulate(team,random,needed=Infinity){
  let runs=0,outs=0
  team.runners=[null,null,null]
  while(outs<3&&runs<needed){
    const draw=random()
    let title,moves=[]
    if(draw<.68){
      title=draw<.22?'Strikeout':'Out'
      outs++
    }else if(draw<.76){
      title='Walk'
      for(let i=1;i<=3&&team.runners[i-1];i++)moves.push({from:i,to:i+1})
      moves.push({from:0,to:1})
    }else{
      const bases=draw<.915?1:draw<.965?2:draw<.97?3:4
      title=['','Single','Double','Triple','Home run'][bases]
      for(let from=3;from>0;from--)if(team.runners[from-1]){
        const extra=from+bases===3&&(outs===2||random()<.38)
        moves.push({from,to:Math.min(4,from+bases+Number(extra))})
      }
      moves.push({from:0,to:bases})
    }
    if(title!=='Home run'){
      let left=needed-runs
      moves=moves.filter(m=>m.to!==4||left-- > 0)
    }
    const crossing=moves.filter(m=>m.to===4).length
    credit(team,{title,moves,runs:crossing},true)
    runs+=crossing
  }
  return runs
}

function nextArm(index,inning,pitches){
  if(inning>=9)return 3
  if(inning>=8)return 2
  if(inning>=7||index===0&&pitches>=92)return 1
  return index
}

function delivery(game){
  const {state,records,arm}=game
  const history=records.filter(r=>!r.pitch.command)
  const random=stream(game.seed,100000+records.length)
  const {batter}=state
  const {hand,armSlot,mix,speed,pitches,role}=arm
  const choice=callPitch(mix,state,scouting(history,batter),batter,hand,random)
  const {id}=choice
  const preset=PITCHES.find(p=>p.id===id)
  const mph=Math.round((speed+Math.min(0,preset.mph-94)+random()-random())*10)/10
  const options=exploit({...choice,mph,rpm:preset.rpm,hand,armSlot,seed:random()},
    readHitter(history,batter),state,random)
  const load=workload(role==='Starter'?'Starter':'Reliever',pitches)
  const target={...options.target}
  // Slight misses keep corners hittable. In two-strike counts the pitcher
  // can still expand the zone, especially against a free swinger.
  target.x+=5*(random()-random())
  target.y+=6*(random()-random())
  const pitch=tiredPitch({...options,target},load,random)
  if(!records.length&&game.mode==='league'){
    Object.assign(pitch,{id:mix[0].id,rpm:PITCHES.find(p=>p.id===mix[0].id).rpm,mph:speed,target:{x:0,y:0}})
  }
  return pitch
}

export class LeagueGame extends Situation {
  #finish
  constructor(settings,mode,setup,fixture,finish){
    const home=club(setup.home),away=club(fixture.away)
    const {round,game,wins,losses}=fixture
    const roundName=mode==='league'?'Exhibition':rounds[round-1]
    const info={mode,homeName:home.name,awayName:away.name,homeCode:home.code,awayCode:away.code,
      game,round,roundName,wins,losses}
    const goal=setup.play==='pitch'?'Pitch and defend every visiting half. Your lineup bats automatically.':
      setup.play==='both'?'Pitch and field in the top half. Take the plate in the bottom half.':
      setup.format==='late'?'Take over in the seventh. Bat through the final out.':
      'Bat the entire home lineup. The visitors play between innings.'
    super({...info,bases:empty(),home:0,away:0,outs:0,name:away.name+' at '+home.name,goal},settings)
    this.#finish=finish
    this.mode=mode
    this.seed=setup.seed*10000+home.index*1000+away.index*100+round*10+game
    this.lines=[]
    this.home=offense(home,setup.player)
    this.away=offense(away)
    this.staff=staff(away,game,round)
    this.play=setup.play??'bat'
    this.homeStaff=staff(home,game,round)
    this.arms={home:this.homeStaff[0],away:this.staff[0]}
    this.controls=venueSettings({...settings,weatherSeed:this.seed,park:home.park,lights:home.lights,auto:false,
      weather:setup.sky==='live'?'Live':setup.sky==='clear'?'Clear':settings.weather})
    this.champion=this.clinched=false
    let state={...this.state,league:info}
    if(setup.format==='late'){
      for(let i=1;i<=6;i++){
        state=this.top(state,i,true)
        const runs=simulate(this.home,stream(this.seed,i*2+1))
        state.home+=runs
        this.lines.at(-1).home=runs
      }
    }
    this.initial=this.state=this.prepare(this.top(state,this.lines.length+1))
  }

  top(state,inning,simulateOnly=false){
    if(this.play!=='bat'&&!simulateOnly){
      this.lines.push({away:0,home:null})
      this.away.runners=[null,null,null]
      return {...state,...resetCount,inning,top:true,bases:empty()}
    }
    const runs=simulate(this.away,stream(this.seed,inning*2))
    const away=state.away+runs
    const skip=inning>=9&&state.home>away
    this.lines.push({away:runs,home:skip?null:0})
    this.home.runners=[null,null,null]
    return {...state,...resetCount,inning,away,bases:empty(),status:skip?'won':'live'}
  }

  configure(settings){
    const {park,lights,weather}=this.controls
    this.controls=venueSettings({...this.controls,...settings,weatherSeed:this.seed,park,lights,weather,auto:false})
    this.setKit(this.state)
  }

  setKit(state){
    const team=state.top?this.away:this.home
    const kit=team.order[team.slot].kit
    this.settings={...this.controls,...kit}
    if(state.top)Object.assign(this.settings,{mode:'Simple',camera:'Plate',zone:true,bat:true,
      contactPhysics:false,aim:false,windup:1.35,speed:1,boxIn:0,boxUp:0})
    return kit
  }

  prepare(state){
    const team=state.top?this.away:this.home
    const hitter=team.order[team.slot]
    const {kit,name}=hitter
    const side=state.top?'home':'away'
    const staff=state.top?this.homeStaff:this.staff
    const arm=this.arms[side]
    this.arm=this.arms[side]=staff[nextArm(staff.indexOf(arm),state.inning,arm.pitches)]
    const {hand,armSlot,pitcher,role}=this.arm
    this.preview={...this.preview,hand,armSlot}
    this.setKit(state)
    const league={...state.league,hitter:name,batter:kit.batter,hand,armSlot,pitcher,role}
    return {...state,hitter:team.slot+1,batter:kit.batter,league}
  }

  next(config=this.settings){
    if(this.done)return null
    const {mode,camera,windup,delivery:motion}=config
    const team=this.state.top?this.away:this.home
    const kit=team.order[team.slot].kit
    const options=this.state.top?moundPitch(this,config.command):delivery(this)
    const conditions=weatherAt(this.settings,this.records.length)
    const pitch=situationPitch({...options,conditions,...boxPosition(config),batter:kit.batter,windup,delivery:motion})
    if(options.command)pitch.command=options.command
    return Object.assign(pitch,kit,{mode,camera,profile:this.arm.pitcher})
  }

  plan(pitch,result){
    return this.state.top?visitorPlay(this.state,pitch,result):super.plan(pitch,result)
  }

  bottom(after){
    const {inning,home,away}=after
    if(inning>=9&&home>away)return {...after,status:'won'}
    this.lines.at(-1).home=0
    this.home.runners=[null,null,null]
    const state={...after,...resetCount,top:false,bases:empty()}
    if(this.play==='both')return state
    const runs=simulate(this.home,stream(this.seed,inning*2+1),inning>=9?away-home+1:Infinity)
    this.lines.at(-1).home=runs
    state.home+=runs
    if(inning>=9&&state.home!==away)return {...state,status:state.home>away?'won':'lost',outs:state.home>away?0:3}
    return this.top(state,inning+1)
  }

  commit(pitch,result,swing,play){
    if(this.done||play.before!==this.state)return
    if(result.outfield){
      result.outfield.throws=play.throws
      result.outfield.endTime=Math.max(result.fielding.time,play.endTime)
    }
    const {after}=play
    this.arm.pitches++
    const side=after.top?'away':'home'
    this.lines.at(-1)[side]+=play.runs
    const ended=credit(this[side],play,result.fair)
    // Replays stop exactly at the play. Only the live state advances through
    // the next simulated top half, including a possible unplayed bottom ninth.
    const change=after.outs===3&&(after.status==='live'||after.status==='tied')
    let next=!change?after:after.top?this.bottom(after):this.top(after,after.inning+1)
    let top=''
    if(change&&this.play!=='both'){
      play.sim={away:next.away-after.away,home:next.home-after.home}
      const batting=after.top?'home':'away'
      top=after.league[batting+'Code']+' +'+play.sim[batting]+' · '
    }
    if(next.status!=='live'){
      play.between=top+(next.status==='won'?'Victory':'Final')+' · '+next.home+'–'+next.away
      this.#finish(this,next.status==='won')
      if(this.champion)play.champion=true
    }else if(ended||change){
      next=this.prepare(next)
      play.between=top+(change?(next.top?'Top ':'Bottom ')+ordinal(next.inning)+' · ':'')+
        'Up next · '+next.league.hitter+' ('+next.batter+')'
    }
    const record=super.commit(pitch,result,swing,play)
    this.state=next
    return record
  }
}
