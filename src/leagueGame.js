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
function simulate(team,random){
  let runs=0,outs=0
  team.runners=[null,null,null]
  while(outs<3){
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
  const random=stream(game.seed,100000+records.length)
  const {batter}=state
  const {hand,armSlot,mix,speed,pitches,role}=arm
  const choice=callPitch(mix,state,scouting(records,batter),batter,hand,random)
  const {id}=choice
  const preset=PITCHES.find(p=>p.id===id)
  const mph=Math.round((speed+Math.min(0,preset.mph-94)+random()-random())*10)/10
  const options=exploit({...choice,mph,rpm:preset.rpm,hand,armSlot,seed:random()},
    readHitter(records,batter),state,random)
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
    const goal=setup.format==='late'?'Take over in the seventh. Bat through the final out.':
      'Bat the entire home lineup. The visitors play between innings.'
    super({...info,bases:empty(),home:0,away:0,outs:0,name:away.name+' at '+home.name,goal},settings)
    this.#finish=finish
    this.mode=mode
    this.seed=setup.seed*10000+home.index*1000+away.index*100+round*10+game
    this.lines=[]
    this.home=offense(home,setup.player)
    this.away=offense(away)
    this.staff=staff(away,game,round)
    this.arm=this.staff[0]
    this.settings=venueSettings({...settings,park:home.park,lights:home.lights,auto:false})
    this.champion=this.clinched=false
    let state={...this.state,league:info}
    if(setup.format==='late'){
      for(let i=1;i<=6;i++){
        state=this.top(state,i)
        const runs=simulate(this.home,stream(this.seed,i*2+1))
        state.home+=runs
        this.lines.at(-1).home=runs
      }
    }
    this.initial=this.state=this.prepare(this.top(state,this.lines.length+1))
  }

  top(state,inning){
    const runs=simulate(this.away,stream(this.seed,inning*2))
    const away=state.away+runs
    const skip=inning>=9&&state.home>away
    this.lines.push({away:runs,home:skip?null:0})
    this.home.runners=[null,null,null]
    return {...state,...resetCount,inning,away,bases:empty(),status:skip?'won':'live'}
  }

  prepare(state){
    const hitter=this.home.order[this.home.slot]
    const {kit,name}=hitter
    this.arm=this.staff[nextArm(this.staff.indexOf(this.arm),state.inning,this.arm.pitches)]
    const {hand,armSlot,pitcher,role}=this.arm
    this.preview={...this.preview,hand,armSlot}
    this.settings={...this.settings,...kit}
    const league={...state.league,hitter:name,batter:kit.batter,hand,armSlot,pitcher,role}
    return {...state,hitter:this.home.slot+1,batter:kit.batter,league}
  }

  next(config=this.settings){
    if(this.done)return null
    const {mode,camera,windup,delivery:motion}=config
    const kit=this.home.order[this.home.slot].kit
    const pitch=situationPitch({...delivery(this),...boxPosition(config),batter:kit.batter,windup,delivery:motion})
    return Object.assign(pitch,kit,{mode,camera,profile:this.arm.pitcher})
  }

  commit(pitch,result,swing,play){
    if(this.done||play.before!==this.state)return
    if(result.outfield){
      result.outfield.throws=play.throws
      result.outfield.endTime=Math.max(result.fielding.time,play.endTime)
    }
    const {after}=play
    this.arm.pitches++
    this.lines.at(-1).home+=play.runs
    const ended=credit(this.home,play,result.fair)
    // Replays stop exactly at the play. Only the live state advances through
    // the next simulated top half, including a possible unplayed bottom ninth.
    const change=after.outs===3&&(after.status==='live'||after.status==='tied')
    let next=change?this.top(after,after.inning+1):after
    if(change)play.sim={away:next.away-after.away,home:0}
    const top=change?after.league.awayCode+' +'+play.sim.away+' · ':''
    if(next.status!=='live'){
      play.between=top+(next.status==='won'?'Victory':'Final')+' · '+next.home+'–'+next.away
      this.#finish(this,next.status==='won')
      if(this.champion)play.champion=true
    }else if(ended){
      next=this.prepare(next)
      play.between=top+(change?'Bottom '+ordinal(next.inning)+' · ':'')+
        'Up next · '+next.league.hitter+' ('+next.batter+')'
    }
    const record=super.commit(pitch,result,swing,play)
    this.state=next
    return record
  }
}
