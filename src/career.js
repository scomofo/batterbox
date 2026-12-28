import { Situation, situationPitch } from './situations.js'
import { evaluateSwing } from './physics.js'
import { boxPosition } from './box.js'
import { playerSettings } from './playerStyle.js'
import { stances, venueSettings } from './presentation.js'
import { careerPitch, schedule, firstAppearance, betweenInnings } from './careerSeason.js'

const saveKey='batterbox.career.v1'
const zero={
  games:0,wins:0,losses:0,ties:0,pa:0,atBats:0,hits:0,doubles:0,triples:0,hr:0,rbi:0,
  walks:0,strikeouts:0,bestExit:0,walkoffs:0,winningSeasons:0,
}
const rate=(numerator,denominator)=>(numerator/(denominator||1)).toFixed(3).replace(/^0/,'')
function totals(games,prior=zero){
  const t={...prior}
  let wins=0
  for(const game of games){
    const line=game.line
    for(const k of Object.keys(zero)){
      if(k==='bestExit')t[k]=Math.max(t[k],line[k])
      else t[k]+=line[k]
    }
    wins+=line.wins
  }
  if(wins>=5)t.winningSeasons++
  t.avg=rate(t.hits,t.atBats)
  t.obp=rate(t.hits+t.walks,t.pa)
  t.slg=rate(t.hits+t.doubles+2*t.triples+3*t.hr,t.atBats)
  return t
}

function milestones(t,wins){
  return [
    ['First hit','Reach safely on a base hit.',t.hits,1],
    ['First homer','Clear the fence.',t.hr,1],
    ['Triple-A','Finish three Rookie games.',t.games,3],
    ['Three RBI','Drive in three runs.',t.rbi,3],
    ['Majors','Finish six games in a season.',t.games,6],
    ['Walk-off','Win a game at the plate.',t.walkoffs,1],
    ['Winning season','Win five games in one season.',t.winningSeasons?5:wins,5],
    ['Century club','Hit a fair ball at 100 mph or faster.',t.bestExit,100],
  ].map(([name,detail,value,goal])=>({name,detail,goal,progress:Math.min(value,goal),earned:value>=goal}))
}

function scoreBatter(t,play,result,state){
  if(result.fair)t.bestExit=Math.max(t.bestExit,result.exitMph??0)
  if(!play.between)return
  const {title,runs}=play
  t.pa++
  if(title==='Walk')t.walks++
  else if(title!=='Sacrifice fly')t.atBats++
  if(title==='Strikeout')t.strikeouts++
  if(result.hit){
    // The winning run can shorten a walk-off double to a single.
    t.hits++
    if(title==='Double')t.doubles++
    if(title==='Triple')t.triples++
    if(title==='Home run')t.hr++
  }
  if(title!=='Double play'&&title!=='Strikeout'&&title!=='Wild pitch')t.rbi+=runs
  if(play.after.status==='won')t.walkoffs++
  if(state.status!=='live'){
    t.games++
    t[{won:'wins',lost:'losses',tied:'ties'}[state.status]]++
  }
}

function hitter(settings){
  const {stance,batter}=settings
  return {...playerSettings(settings),stance:stances.includes(stance)?stance:stances[0],batter:batter==='L'?'L':'R'}
}
function gameSettings(settings,player,{park,weather,lights}){
  return venueSettings({...settings,...player,park,weather,lights,auto:false})
}

class CareerGame extends Situation {
  #career

  constructor(career,settings){
    const fixture=career.next
    const {homeName,awayName,hand,armSlot}=fixture
    const initial=firstAppearance(fixture,career.season)
    super({...fixture,...initial,name:awayName+' at '+homeName},gameSettings(settings,career.player,fixture))
    this.initial=this.state=initial
    this.preview={...this.preview,hand,armSlot}
    this.line={...zero}
    this.earned=[]
    this.#career=career
  }

  get career(){return this.#career}
  get stats(){return totals([this])}

  next(config=this.settings){
    if(this.done)return null
    const {batter}=this.career.player
    const {windup,delivery,mode,camera}=config
    const options=careerPitch(this.state,this.records,batter)
    const pitch=situationPitch({...options,...boxPosition(config),batter,windup,delivery})
    return Object.assign(pitch,this.career.player,{mode,camera})
  }

  commit(pitch,result,swing,play){
    if(this.done||play.before!==this.state)return
    const ended=result.fair||play.title==='Walk'||play.title==='Strikeout'||
      play.after.outs===3||play.after.status!=='live'
    const next=ended?betweenInnings(play.after):play.after
    if(ended){
      const home=next.home-play.after.home,away=next.away-play.after.away
      play.sim={home,away}
      const {homeCode,awayCode}=this.scenario
      const runs=home||away?awayCode+' +'+away+' · '+homeCode+' +'+home:'No other runs'
      play.between=next.status==='live'?runs+' · Up in the '+next.inning+'th.':
        home||away?runs+' after your turn.':'Game over.'
    }
    // The replay ends at the actual play. Only the live game advances
    // through the omitted innings and earns credits for the player.
    if(result.outfield){
      result.outfield.throws=play.throws
      result.outfield.endTime=Math.max(result.fielding.time,play.endTime)
    }
    const record=super.commit(pitch,result,swing,play)
    this.state=next
    const before=this.career.badges
    scoreBatter(this.line,play,result,next)
    this.earned.push(...this.career.badges.filter((badge,i)=>badge.earned&&!before[i].earned))
    return record
  }
}

export class Career {
  constructor(settings={}){
    this.player=hitter(settings)
    this.schedule=schedule
    this.season=1
    this.games=[]
    this.prior={...zero}
  }

  get active(){
    const game=this.games.at(-1)
    return game&&!game.done?game:null
  }
  get next(){return this.schedule[this.active?this.games.length-1:this.games.length]??null}
  get seasonComplete(){return this.next===null}
  get stats(){return totals(this.games)}
  get lifetime(){return totals(this.games,this.prior)}
  get badges(){return milestones(this.lifetime,this.stats.wins)}

  start(settings=this.active?.settings??this.player){
    if(this.seasonComplete)return null
    if(this.active){
      this.active.settings=gameSettings(settings,this.player,this.active.scenario)
      return this.active
    }
    if(!this.games.length&&this.season===1)this.player=hitter(settings)
    const game=new CareerGame(this,settings)
    this.games.push(game)
    return game
  }

  nextSeason(){
    if(!this.seasonComplete)return false
    this.prior=this.lifetime
    this.games=[]
    this.season++
    return true
  }
}

// Keep this season's nine scorebooks as compact, deterministic input logs.
// Older seasons contribute a single line of lifetime stats. No result, score
// or upcoming pitch is trusted from the current season on resume.
export function saveCareer(career,storage){
  try{
    const {player,season,prior}=career
    const games=career.games.map(game=>game.records.map(({pitch,swing})=>({
      ...boxPosition(pitch),windup:pitch.windup,delivery:pitch.delivery,mode:pitch.mode,
      camera:pitch.camera,display:pitch.display,swing,
    })))
    const target=storage??globalThis.localStorage
    target.setItem(saveKey,JSON.stringify({player,season,prior,games}))
    return true
  }catch{return false}
}

export function clearCareer(storage){
  try{
    const target=storage??globalThis.localStorage
    target.removeItem(saveKey)
    return true
  }catch{return false}
}

function validInput({swing,windup}){
  if(windup!=null&&(!Number.isFinite(windup)||windup<=0))return false
  if(swing==null)return true
  if(!Number.isFinite(swing.time))return false
  for(const key of ['x','y','attack','batMph']){
    if(swing[key]!=null&&!Number.isFinite(swing[key]))return false
  }
  if(!swing.impact)return true
  const {time,origin,velocity,spinAxis,exitVelocity,launchAngle,sprayAngle,quality,spinRpm}=swing.impact
  const vector=v=>v&&[v.x,v.y,v.z].every(Number.isFinite)
  return swing.swept&&vector(origin)&&vector(velocity)&&vector(spinAxis)&&
    [time,exitVelocity,launchAngle,sprayAngle,quality,spinRpm].every(Number.isFinite)&&
    exitVelocity>=0&&exitVelocity<300&&Math.abs(origin.y)<1000
}

function validTotals(t,season){
  if(!t||t.games!==(season-1)*schedule.length)return false
  for(const key of Object.keys(zero)){
    if(!Number.isFinite(t[key])||t[key]<0)return false
    if(key!=='bestExit'&&!Number.isSafeInteger(t[key]))return false
  }
  return t.wins+t.losses+t.ties===t.games&&t.pa===3*t.games&&
    t.atBats+t.walks<=t.pa&&t.hits+t.strikeouts<=t.atBats&&t.doubles+t.triples+t.hr<=t.hits&&
    t.walkoffs<=t.wins&&t.winningSeasons<season&&t.rbi<=4*t.pa&&t.bestExit<300
}

export function loadCareer(settings,storage){
  try{
    const data=JSON.parse((storage??globalThis.localStorage).getItem(saveKey))
    if(!data)return null
    const {player,season,prior,games}=data
    if(!player||!Number.isSafeInteger(season)||season<1||!validTotals(prior,season)||
      !Array.isArray(games)||games.length>schedule.length)return null
    const career=new Career(player)
    career.season=season
    for(const key of Object.keys(zero))career.prior[key]=prior[key]
    for(const inputs of games){
      if(career.active||!Array.isArray(inputs))return null
      const game=career.start({...settings,...career.player})
      for(const input of inputs){
        const {swing,display}=input
        if(game.done||typeof input!=='object'||!validInput(input))return null
        const pitch=game.next(input)
        if(display)pitch.display=display
        if(swing?.impact)pitch.hitTime=swing.impact.time
        const result=evaluateSwing(pitch,swing)
        game.commit(pitch,result,swing,game.plan(pitch,result))
      }
    }
    return career
  }catch{return null}
}
