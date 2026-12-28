import { FPS, clamp } from './aero.js'
import { base } from './infield.js'

export function canCoach(state){
  return !!state?.league&&state.status==='live'&&!state.top&&!state.before?.top&&!state.pitching&&
    state.outs<3&&state.bases.some(Boolean)
}

// Only a runner with an open destination can steal. Never send a runner
// home on a pitch or force a double steal behind the lead runner.
export function stealFrom({bases:[one,two,three]}){
  if(two&&!three)return 2
  return one&&!two?1:0
}

// Use the same validation at the plate and on a restored pitch. In
// particular the input never supplies a runner, destination or outcome.
export function runnerCall(state,call){
  if(!call||!canCoach(state))return
  const choice={}
  if(call.run==='send'||call.run==='hold')choice.run=call.run
  if(call.hook===true)choice.hook=true
  if(call.steal===true&&stealFrom(state)){
    choice.steal=true
    if(Number.isFinite(call.jump))choice.jump=clamp(call.jump,-.85,.55)
  }
  if(choice.run||choice.hook||choice.steal)return choice
}

// A hook reaches around the glove. The longer path costs a little time,
// but a defender receiving the ball must sweep farther to make the tag.
// If the defense gets there well ahead, it must still wait for the runner.
export function tagRace(arrival,tag,coach){
  const hook=coach?.hook
  const touch=arrival+(hook ? .04 : 0)
  const gap=tag+(hook ? .14 : 0)-touch
  return {gap,end:touch+Math.max(-.12,Math.min(0,gap)),out:gap<0?'tag':null,
    slide:hook?'hook':'straight'}
}

export const margin=t=>Math.abs(t)<.01?'less than 0.01 s':Math.abs(t).toFixed(2)+' s'

export function trySteal(before,pitch,action,coach){
  if(!coach?.steal||pitch.dirtTime!=null)return action
  const from=stealFrom(before)
  // A forced advance on a walk is not a steal. A strikeout for the
  // third out ends the inning before the catcher can make a throw.
  if(action.moves.some(m=>m.from===from)||action.title==='Strikeout'&&before.outs===2)return action
  const to=from+1
  const origin={x:0,z:-5}
  const bag=to===2?{x:0,z:2*base}:{x:-base,z:base}
  const {x=0,y=0}=pitch.target??{}
  const reach=Math.hypot(x,Math.min(0,y))
  // Seconds from receipt. Low and wide pitches slow the exchange. Use
  // the pitch seed for reproducible variation in the catcher's pop time.
  const release=.64+.19*(pitch.seed??.5)+Math.min(.21,reach*.008)
  const arrival=release+Math.hypot(bag.x,bag.z-origin.z)/(81*FPS)
  const start=(coach.jump??-.73)-(pitch.catchTime??pitch.duration??.43)
  // A runner on second can take a longer lead than a runner on first.
  const race=tagRace(start+(from===1?3.22:3.01),arrival+.18,coach)
  const {end,out,slide,gap}=race
  const title=out?'Caught stealing':'Stolen base'
  const both=action.title==='Strikeout'||action.title==='Walk'
  const target=to===2?'second':'third'
  const call=(out?'Out':'Safe')+' at '+target+' by '+margin(gap)+' on a '+slide+' slide.'
  return {title:both?action.title:title,steal:true,
    detail:(both?action.detail+' ':action.title?action.title+'. ':'')+call,
    throws:[{from:origin,to:bag,position:to+'B',release,arrival}],
    moves:[...action.moves,{from,to,start,end,out,slide}]}
}
