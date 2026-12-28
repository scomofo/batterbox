import { base } from './infield.js'
import { extraBase, outPlay } from './runnerPlays.js'
import { runnerCall, trySteal } from './baseCoach.js'

const move=(from,to,end,out=null,start=0)=>({from,to,start,end,out})
export const batterTimes=[0,4.25,7.65,11.15,15]
const hits=['','Single','Double','Triple','Home run']
const baseNames=['home','first','second','third','home']

function onHit(before,r,coach){
  const moves=[]
  const homer=r.bases===4
  // With two outs the runners are moving on contact. Send an extra
  // base on a deep pickup when there is no runner blocking the path.
  const extra=!coach?.run&&before.outs===2&&r.fielding?.distance>=250
  for(let from=3;from>0;from--){
    if(!before.bases[from-1])continue
    let to=Math.min(4,from+r.bases)
    if(extra&&to===3)to=4
    moves.push(move(from,to,(to-from)*(homer?4.25:3.3)-from*.07))
  }
  // A game-ending hit is credited only for the bases needed to bring
  // the winning runner home, except on a home run over the fence.
  const needed=before.away-before.home+1
  let crossing=before.inning<9?null:moves.filter(m=>m.to===4)[needed-1]
  // Only challenge the throw with the first runner who isn't already
  // scoring. A preceding walk-off run ends the play before that decision.
  const runner=moves.find(m=>m.to<4)
  const race=coach?.run==='send'&&runner&&!crossing?extraBase(before,r,runner,coach):null
  if(race&&before.inning>=9)crossing=moves.filter(m=>m.to===4&&!m.out)[needed-1]
  const bases=homer||!crossing?r.bases:Math.min(r.bases,4-crossing.from)
  if(crossing&&!homer){
    for(const m of moves){
      if(m.from>=crossing.from)continue
      m.to=Math.min(m.to,m.from+4-crossing.from)
      m.end=(m.to-m.from)*3.3-m.from*.07
    }
  }
  moves.push(move(0,bases,batterTimes[bases]))
  const throws=race?.throws??(homer||crossing?[]:r.outfield?.throws??[])
  const detail=homer?'Everyone scores on a home run over the fence.':
    crossing?'The runner from '+baseNames[crossing.from]+' scored the winning run.':
    moves.some(m=>m.to===4)?'The hit brought a runner home.':
    moves.length===1?'The batter reached '+baseNames[bases]+'.':'The runners advanced on the hit.'
  return {title:hits[bases],detail:race?race.detail:detail,moves,throws}
}

function onPitch(before,pitch,r){
  const walk=!r.strike&&before.balls===3
  const strikeout=r.strike&&before.strikes===2
  const loose=pitch.dirtTime!=null
  const moves=[],throws=[]
  // Ball four awards first and advances only a continuous chain of
  // forced runners. A loose ball also lets unforced runners advance.
  let forced=walk
  for(let from=1;from<=3;from++){
    forced=forced&&before.bases[from-1]
    if(forced||loose&&before.bases[from-1]){
      moves.push(move(from,from+1,loose?3.45-from*.08:4.25))
    }
  }
  if(walk){
    moves.push(move(0,1,4.25))
    return {title:'Walk',moves,throws,detail:before.bases.every(Boolean)?'Ball four forced the runner home.':
      loose?'Ball four skipped away. The runners took a base.':'Ball four put the batter on first.'}
  }
  if(strikeout){
    // On an uncaught third strike the batter can try for first if it
    // was unoccupied, or with two outs. Model a recovery and throw.
    if(loose&&(!before.bases[0]||before.outs===2)){
      const release=2.35,arrival=release+90/(74*5280/3600)
      throws.push({from:{x:0,z:0},to:{x:base,z:base},position:'1B',release,arrival})
      moves.push(move(0,1,arrival,'first'))
      return {title:'Strikeout',moves,throws,detail:'The catcher recovered strike three in the dirt and threw the batter out at first.'}
    }
    moves.push(move(0,1,0,'catch'))
    return {title:'Strikeout',moves,throws,detail:loose?'First was occupied. The batter is out on strike three.':
      r.swung?'The batter missed strike three.':'Strike three caught the zone.'}
  }
  if(loose){
    return {title:'Wild pitch',moves,throws,detail:moves.length?'The pitch bounced away. Each runner advanced one base.':'The pitch bounced past the catcher.'}
  }
  return {title:r.outcome,detail:r.description,moves,throws}
}

// A force or the batter being retired before first erases every run
// on the play. A tag on a different runner is instead a race in time.
export function settlePlay(before,action,count={balls:0,strikes:0}){
  const {moves,throws}=action
  let {detail}=action
  const outs=moves.filter(m=>m.out).sort((a,b)=>a.end-b.end)
  const third=outs[2-before.outs]
  const force=third&&third.out!=='tag'
  const across=moves.filter(m=>m.to===4&&!m.out).sort((a,b)=>a.end-b.end)
  const valid=across.filter(m=>!third||(!force&&m.end<third.end))
  // In early career innings the home side may lead and keep batting.
  // Count every valid run and let the game advance after out three.
  const winner=before.inning<9?null:valid[before.away-before.home]
  const homer=action.title==='Home run'
  const runs=winner&&!homer?before.away-before.home+1:valid.length
  const home=before.home+runs
  const recorded=winner?outs.filter(m=>m.end<winner.end):outs
  const outCount=Math.min(3,before.outs+recorded.length)
  const status=winner?'won':outCount<3||before.inning<9?'live':home===before.away?'tied':'lost'
  if(third&&across.length>valid.length){
    const why=third.out==='first'?'the batter was out before reaching first':
      third.out==='force'?'a force made the third out':third.out==='catch'?'the catch ended the inning':
      'the third out came before the runner crossed'
    detail+=' No run counted because '+why+'.'
  }else if(third&&runs){
    detail+=' The run counted because it crossed before the third-out tag.'
  }
  const bases=[...before.bases]
  for(const m of moves)if(m.from)bases[m.from-1]=false
  for(const m of moves)if(!m.out&&m.to<4)bases[m.to-1]=true
  if(outCount===3)bases.fill(false)
  const after={...before,...count,outs:outCount,home,bases,status}
  const last=Math.max(0,...moves.map(m=>m.end),...throws.map(t=>t.arrival))
  const endTime=third&&!winner?third.end:last
  return {...action,before,after,runs,detail,endTime}
}

export function scorePlay(before,pitch,result){
  if(before.status!=='live')throw new Error('The inning is over')
  const coach=runnerCall(before,pitch?.coach)
  if(result.fair){
    const signs=coach?.run||coach?.hook?coach:undefined
    return settlePlay(before,result.hit?onHit(before,result,signs):outPlay(before,result,signs))
  }
  if(result.contact){
    return settlePlay(before,{title:'Foul ball',moves:[],throws:[],
      detail:before.strikes===2?'The count holds at two strikes.':'The foul adds a strike.'},
      {balls:before.balls,strikes:Math.min(before.strikes+1,2)})
  }
  const action=trySteal(before,pitch,onPitch(before,pitch,result),coach)
  const strikes=before.strikes+Number(result.strike)
  const balls=before.balls+Number(!result.strike)
  return settlePlay(before,action,balls===4||strikes===3?undefined:{balls,strikes})
}

// Update the strip on a catch, arrival or force. Never flash a provisional
// run on the scoreboard if the relay to first will erase it.
export function scoreAt(play,time){
  const {before,after,moves,endTime}=play
  if(time>=endTime)return after
  const bases=[...before.bases]
  for(const m of moves)if(m.from&&time>=m.end)bases[m.from-1]=false
  let {home,outs}=before
  for(const m of moves){
    if(time<m.end)continue
    if(m.out)outs=Math.min(outs+1,after.outs)
    else if(m.to===4)home=Math.min(home+1,after.home)
    else bases[m.to-1]=true
  }
  return {...before,bases,home,outs}
}
