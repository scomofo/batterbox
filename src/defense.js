import { FRONT, FPS, clamp } from './aero.js'
import { fielders, base } from './infield.js'
import { outfielders } from './outfield.js'
import { playPosition } from './battedFlight.js'
import { scorePlay, settlePlay, scoreAt } from './situationScore.js'

const team=[...fielders,...outfielders,{x:0,z:-4,position:'C'}]
const bags=[null,{x:base,z:base},{x:0,z:2*base},{x:-base,z:base},{x:0,z:0}]
const names=['','first','second','third','home']
const targets=['','1B','2B','3B','C']
const arrivals=[4.25,3.25,3.23,3.2]
export const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

// Hand off to the defender who can actually play this batted path.
// The live view stretches the reaction window on hard-hit infield balls.
// Runners, tags and throws still race on the original field clock.
export function fieldChance(r){
  const time=r.catchTime??r.fielding?.time??r.infieldEnd??r.flightTime
  const p=playPosition(r,time)
  const glove={x:p.x/12,z:p.z+FRONT}
  const player=team.find(f=>f.position===r.fielding?.position)??
    team.reduce((a,b)=>gap(a,glove)<gap(b,glove)?a:b)
  const range=gap(player,glove)
  const seconds=clamp(1.8+range/52,2,4.25)
  return {glove,player,time,seconds,speed:Math.max(24,range/(seconds-.77)),
    fly:r.catchTime!=null,reach:Math.max(7,Math.min(13,range*.22))}
}

function relay(from,bag,time,transfer){
  const to=bags[bag],release=time+transfer
  return {from,to,position:targets[bag],release,arrival:release+gap(from,to)/(79*FPS)}
}

function fieldAction(before,pitch,r){
  const {defense}=pitch
  const {glove,player,time,reach,fly}=fieldChance(r)
  const {x,z,bag,delay}=defense
  const caught=[x,z].every(Number.isFinite)&&gap(glove,{x,z})<=reach
  const route=player.position
  const safe=(detail,bases=1)=>{
    const hit={...r,bases,hit:true,outfield:null}
    const play=scorePlay(before,{},hit)
    play.detail=detail
    return play
  }
  if(!caught)return safe(route+' could not get there. The ball gets through.',Math.min(3,Math.max(1,r.bases||1)+(time>4.5?1:0)))
  if(fly)return scorePlay(before,pitch,r)
  if(!Number.isInteger(bag)||bag<1||bag>4)return safe('No throw. The runners advance.',r.bases||1)
  const leg=relay(glove,bag,time,.35+clamp(Number(delay)||0,0,3))
  // Long hits have already beaten the infield. Cut off the extra base by
  // getting the ball to that bag before the batter turns the corner.
  if(r.bases>1){
    const stop=bag===r.bases&&leg.arrival<(bag===2?7.65:11.15)
    const play=safe(stop?'The throw holds the hitter to '+names[bag-1]+'.':'The drive gets past the infield.',r.bases-Number(stop))
    play.throws=[leg]
    play.endTime=Math.max(play.endTime,leg.arrival)
    return play
  }
  const forced=bag===1||before.bases.slice(0,bag-1).every(Boolean)
  const moves=arrivals.flatMap((end,from)=>from&&!before.bases[from-1]?[]:[{from,to:from+1,start:0,end}])
  const runner=moves.find(m=>m.to===bag)
  const arrival=leg.arrival+(forced?0:.24)
  const throws=[leg]
  let title='Single',detail=runner?'The throw to '+names[bag]+' arrives late.':'No play at '+names[bag]+'.'
  if(runner&&arrival<runner.end){
    runner.end=arrival
    runner.out=bag===1?'first':forced?'force':'tag'
    title=bag===1?'Groundout':"Fielder’s choice"
    detail=route+' to '+names[bag]+'. Out by '+(arrivals[bag-1]-arrival).toFixed(2)+' s.'
    if(bag===2&&before.outs<2){
      const turn=relay(bags[2],1,arrival,.46)
      throws.push(turn)
      if(turn.arrival<arrivals[0]){
        title='Double play'
        detail=route+' to second, back to first. Two outs on the turn.'
        Object.assign(moves[0],{end:turn.arrival,out:'first'})
      }else detail+=' Safe on the turn.'
    }
  }
  return settlePlay(before,{title,detail,moves,throws})
}

// The existing runner rules advance the home score and test for a walk-off.
// Score a visiting play in a non-terminal inning, then restore team identity.
export function visitorPlay(state,pitch,result){
  const offense={...state,inning:1,home:state.away,away:state.home}
  const manual=pitch.defense&&result.fair&&!result.clearsWall
  const play=manual?fieldAction(offense,pitch,result):scorePlay(offense,pitch,result)
  if(manual){
    const {glove,reach,player,time}=fieldChance(result)
    const {x,z}=pitch.defense
    Object.assign(pitch.defense,{position:player.position,time,missed:!Number.isFinite(x+z)||gap(glove,{x,z})>reach})
    const bases=['','Single','Double','Triple'].indexOf(play.title)
    result.bases=Math.max(0,bases)
    result.hit=bases>0
    result.outcome=play.title
    play.endTime=Math.max(play.endTime,time)
  }
  play.before=state
  play.after={...play.after,home:state.home,away:play.after.home,inning:state.inning}
  return play
}

export function liveScore(play,time){
  if(!play.before.top||time>=play.endTime)return scoreAt(play,time)
  const score=scoreAt({...play,before:{...play.before,home:play.before.away},
    after:{...play.after,home:play.after.away}},time)
  return {...score,home:play.before.home,away:score.home}
}
