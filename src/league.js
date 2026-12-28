import { evaluateSwing } from './physics.js'
import { boxPosition } from './box.js'
import { stances, venueSettings } from './presentation.js'
import { playerSettings } from './playerStyle.js'
import { LeagueGame } from './leagueGame.js'
import { Bracket, club, clubs } from './leagueSchedule.js'

const modes=['league','playoffs']
const saveKey='batterbox.league.v1'
const setup=seed=>({home:clubs[0].code,away:clubs[1].code,format:'full',seed,player:null,games:[]})
function hitter(settings){
  return {...playerSettings(settings),stance:stances.includes(settings.stance)?settings.stance:stances[0],
    batter:settings.batter==='L'?'L':'R'}
}

export class League {
  constructor(){
    this.league=setup(1)
    this.playoffs=setup(12)
    this.bracket=new Bracket(this.playoffs.home,this.playoffs.seed)
    this.honors={pennants:0,finals:0,cups:0}
  }
  get finished(){return !!this.bracket.champion}
  games(mode){return this[mode].games}
  current(mode){return this.games(mode).at(-1)??null}

  choose(mode,side,id){
    if(!modes.includes(mode)||this.current(mode))return false
    const entry=this[mode]
    if(mode==='playoffs'&&side==='format'&&['full','late'].includes(id))entry.format=id
    else if(club(id)&&(side==='home'||mode==='league'&&side==='away')){
      const other=side==='home'?'away':'home'
      if(entry[other]===id)entry[other]=entry[side]
      entry[side]=id
      if(mode==='playoffs')this.bracket=new Bracket(entry.home,entry.seed)
    }else return false
    return true
  }

  start(settings={},mode='league'){
    if(!modes.includes(mode))return null
    const entry=this[mode],current=this.current(mode)
    if(current&&!current.done){
      const {park,lights}=club(entry.home)
      const {kit}=current.home.order[current.home.slot]
      current.settings=venueSettings({...current.settings,...settings,...kit,park,lights,auto:false})
      return current
    }
    if(mode==='league'&&current)this.reset(mode)
    const fixture=mode==='league'?{away:entry.away,game:1,round:1,wins:0,losses:0}:this.bracket.next
    if(!fixture)return null
    entry.player??=hitter(settings)
    const game=new LeagueGame(settings,mode,entry,fixture,(game,won)=>{
      if(mode!=='playoffs'||this.current(mode)!==game)return
      this.bracket.advance(won)
      game.wins=fixture.wins+Number(won)
      game.losses=fixture.losses+Number(!won)
      game.clinched=game.wins===4
      game.champion=game.clinched&&fixture.round===3
      if(game.clinched){
        const key=['pennants','finals','cups'][fixture.round-1]
        this.honors[key]++
      }
    })
    entry.games.push(game)
    return game
  }

  reset(mode){
    if(!modes.includes(mode))return
    const entry=this[mode]
    entry.games=[]
    entry.seed++
    entry.player=null
    if(mode==='playoffs')this.bracket=new Bracket(entry.home,entry.seed)
  }
}

// Save only input decisions and replay metadata. Credit for this run is
// derived by replaying it once, including the game that earned each trophy.
function compact({pitch,swing}){
  const {windup,delivery,mode,camera,display}=pitch
  return {...boxPosition(pitch),windup,delivery,mode,camera,display,swing}
}

export function saveLeague(league,storage){
  try{
    const data={honors:{...league.honors}}
    for(const mode of modes){
      const {home,away,seed,format,player,games}=league[mode]
      data[mode]={home,away,seed,format,player,games:games.map(game=>game.records.map(compact))}
    }
    for(const game of league.games('playoffs')){
      if(!game.clinched)continue
      const key=['pennants','finals','cups'][game.scenario.round-1]
      data.honors[key]--
    }
    const target=storage??globalThis.localStorage
    target.setItem(saveKey,JSON.stringify(data))
    return true
  }catch{return false}
}

function validInput(input){
  if(!input||typeof input!=='object')return false
  const {swing,windup}=input
  if(windup!=null&&(!Number.isFinite(windup)||windup<=0))return false
  if(swing==null)return true
  if(!Number.isFinite(swing.time))return false
  for(const key of ['x','y','attack','batMph']){
    if(swing[key]!=null&&!Number.isFinite(swing[key]))return false
  }
  if(!swing.impact)return true
  const {time,origin,velocity,spinAxis,exitVelocity,launchAngle,sprayAngle,quality,spinRpm}=swing.impact
  const vector=v=>v&&[v.x,v.y,v.z].every(n=>Number.isFinite(n)&&Math.abs(n)<1000)
  return swing.swept&&vector(origin)&&vector(velocity)&&vector(spinAxis)&&
    [time,exitVelocity,launchAngle,sprayAngle,quality,spinRpm].every(Number.isFinite)&&
    exitVelocity>=0&&exitVelocity<300
}

export function loadLeague(settings={},storage){
  try{
    const data=JSON.parse((storage??globalThis.localStorage).getItem(saveKey))
    if(!data)return null
    const league=new League()
    for(const key of Object.keys(league.honors)){
      const n=data.honors[key]
      if(!Number.isSafeInteger(n)||n<0)return null
      league.honors[key]=n
    }
    for(const mode of modes){
      const {home,away,seed,format,player,games}=data[mode]
      if(!club(home)||!club(away)||home===away||!Number.isInteger(seed)||seed<1||seed>1e9||
        !Array.isArray(games)||games.length>(mode==='league'?1:21)||
        (format!=='full'&&(mode!=='playoffs'||format!=='late')))return null
      league[mode]={home,away,seed,format,player:player?hitter(player):null,games:[]}
      if(mode==='playoffs')league.bracket=new Bracket(home,seed)
      for(const inputs of games){
        const current=league.current(mode)
        if(!player||current&&!current.done||!Array.isArray(inputs))return null
        const game=league.start(settings,mode)
        if(!game)return null
        for(const input of inputs){
          if(game.done||!validInput(input))return null
          const {swing,display}=input
          const pitch=game.next(input)
          if(display)pitch.display=display
          if(swing?.impact)pitch.hitTime=swing.impact.time
          const result=evaluateSwing(pitch,swing)
          game.commit(pitch,result,swing,game.plan(pitch,result))
        }
      }
    }
    return league
  }catch{return null}
}
