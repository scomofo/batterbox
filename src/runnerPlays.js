import { FPS, FRONT, RAD } from './aero.js'
import { base, runnerTime } from './infield.js'

// Field feet from the back corner of home. Play times are measured from
// contact. A runner already leading off gets a jump on the batter.
const bags = [null, {x:base,z:base}, {x:0,z:2*base}, {x:-base,z:base}, {x:0,z:0}]
export const advanceTime = [runnerTime,3.25,3.23,3.2]
const target = ['', '1B', '2B', '3B', 'C']
const name = ['', 'first', 'second', 'third', 'home']
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const margin = t => Math.abs(t)<.01?'less than 0.01 s':Math.abs(t).toFixed(2)+' s'
const move = (from,end,out=null,start=0) => ({from,to:from+1,start,end,out})

function glovePoint(r){
  if(r.outfield?.glove)return r.outfield.glove
  if(r.fielding?.glove)return r.fielding.glove
  if(r.catchTime!=null&&r.fieldPoint)return {x:r.fieldPoint.x/12,z:r.fieldPoint.z+FRONT}
  // Older snapshots lack pickup coordinates. Project the recorded range
  // along the final bearing rather than stopping at the first bounce.
  const angle=(r.fieldAngle??r.sprayAngle??0)*RAD
  const range=r.fielding?.distance??r.distance
  return {x:range*Math.sin(angle),z:range*Math.cos(angle)}
}

function leg(from,to,release,position,mph=74){
  return {from,to,release,arrival:release+distance(from,to)/(mph*FPS),position}
}

// Reuse the outfield's 185 ft cutoff threshold and transfer times. For a
// tag-up the runner starts from the bag, at the instant of first touch.
function tagUp(before,r){
  const caught=r.catchTime??r.fielding?.time??r.flightTime
  const moves=[move(0,caught,'catch')]
  const hold=detail=>({title:r.outcome,detail,moves,throws:[]})
  if(before.outs===2)return hold('The catch ends the inning before anyone can tag up.')
  const runner=before.bases.lastIndexOf(true)+1
  if(!runner)return hold('The defense caught the ball in the air.')
  const glove=glovePoint(r)
  const bag=runner+1, to=bags[bag]
  const release=caught+.65
  const throws=[]
  if(distance(glove,to)>185){
    const relay={x:glove.x*.48+to.x*.52,z:glove.z*.48+to.z*.52}
    const cut=leg(glove,relay,release,bag!==2&&glove.x>0?'2B':'SS')
    throws.push(cut,leg(relay,to,cut.arrival+.75,target[bag]))
  }else throws.push(leg(glove,to,release,target[bag],82))
  const tag=throws.at(-1).arrival+.25
  const arrival=caught+4
  const gap=tag-arrival
  // Take a close chance for the tying or winning run. With no run at
  // stake, only send the lead runner if there is room to spare.
  const urgent=bag===4&&before.inning>=9&&before.home+1>=before.away
  if(gap<(urgent?-.18:.18)){
    return hold('The runner held at '+name[runner]+'. The throw to '+name[bag]+' was too short to risk a tag-up.')
  }
  const out=gap<0
  moves.push(move(runner,out?tag:arrival,out?'tag':null,caught))
  if(out)return {title:'Double play',detail:'The runner tagged up but was out at home by '+margin(gap)+'.',moves,throws}
  const detail='The runner tagged up and beat the tag at '+name[bag]+' by '+margin(gap)+'.'
  return {title:bag===4?'Sacrifice fly':r.outcome,detail,moves,throws}
}

function groundBall(before,r){
  const [one,two,three]=before.bases
  const glove=glovePoint(r)
  const release=(r.fielding?.time??r.infieldEnd??r.flightTime)+.55
  const first=leg(glove,bags[1],release,'1B')
  // A first baseman may carry the ball to the bag instead of throwing.
  const firstTime=r.fielding?.firstTime??first.arrival
  const second=leg(glove,bags[2],release,glove.x>0?'SS':'2B')
  const turn=leg(bags[2],bags[1],second.arrival+.52,'1B')
  const home=leg(glove,bags[4],release,'C')
  const forced=one&&two&&three
  const plate=home.arrival+(forced?0:.25)
  const gap=plate-advanceTime[3]
  const urgent=before.inning>=9&&before.home+1>=before.away
  const forceSecond=one&&second.arrival<advanceTime[1]
  const canTurn=forceSecond&&turn.arrival<runnerTime
  const send=three&&(forced||before.outs===2||gap>=(urgent?-.22:.15))

  // A force at second removes the force at home. Record the runner
  // crossing even when the batter is subsequently retired for out three.
  // The scorer applies the third-out rule to the complete set of moves.
  const moves=[]
  if(send)moves.push(move(3,advanceTime[3]))
  if(two&&(!three||send))moves.push(move(2,advanceTime[2]))
  const doublePlay=canTurn&&(before.outs===1||!send||!urgent)
  // With the winning run breaking, a lone out at first can't save the game.
  const playHome=send&&urgent&&(before.home===before.away||forced||gap<=.2)
  if(before.outs<2&&forceSecond&&(doublePlay||!playHome)){
    moves.push(move(1,second.arrival,'force'))
    if(doublePlay){
      moves.push(move(0,turn.arrival,'first'))
      return {title:'Double play',detail:'A force at second and a relay to first beat the batter by '+margin(runnerTime-turn.arrival)+'.',
        moves,throws:[second,turn]}
    }
    moves.push(move(0,runnerTime))
    return {title:'Fielder’s choice',detail:'The defense took the force at second. The batter reached first.',
      moves,throws:[second]}
  }
  if(one)moves.push(move(1,advanceTime[1]))
  if(before.outs<2&&playHome){
    const out=gap<0, play=forced?'force':'tag'
    if(out)moves[0]=move(3,plate,play)
    moves.push(move(0,runnerTime))
    const detail=out?'The '+play+' at home beat the runner by '+margin(gap)+'.':
      'The runner beat the '+play+' at home by '+margin(gap)+'.'
    return {title:out?'Out at home':'Safe at home',detail,moves,throws:[home]}
  }
  moves.push(move(0,firstTime,'first'))
  const detail=three&&!send?'The runner held at third as the defense took the out at first.':
    send&&before.outs<2?'The runner broke for home as the defense took the out at first.':
    'The defense beat the batter to first by '+margin(runnerTime-firstTime)+'.'
  const carry=r.fielding?.position==='1B'&&firstTime<first.arrival-1e-6
  return {title:'Groundout',detail,moves,throws:carry?[]:[first]}
}

export function outPlay(before,result){
  return result.outcome==='Groundout'?groundBall(before,result):tagUp(before,result)
}
