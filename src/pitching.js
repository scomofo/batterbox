import { PITCHES } from './physics.js'
import { SWING_LEAD } from './pitchTiming.js'
import { crossingTime } from './box.js'
import { clamp } from './aero.js'
import { tiredPitch, workload } from './duel.js'
import { stream } from './leagueSchedule.js'

export function pitchMenu(arm){
  return arm.mix.map(({id})=>{
    const pitch=PITCHES.find(p=>p.id===id)
    return {...pitch,mph:arm.speed+Math.min(0,pitch.mph-94)}
  })
}

// The release error is signed milliseconds from the center of the green band.
// A late release pulls the throw down and across the body, reversed for lefties.
export function moundPitch(game,input={}){
  const {arm,records,seed}=game
  const random=stream(seed,200000+records.length)
  const limit=(v,n)=>Number.isFinite(v)?clamp(v,-n,n):0
  const slot=[0,1,2].includes(input.slot)?input.slot:0
  const {id,rpm,mph}=pitchMenu(arm)[slot]
  const x=limit(input.x,16),y=limit(input.y,21),miss=Math.round(limit(input.miss,400))
  const error=miss/300,scatter=1.7+5*Math.abs(error)
  const target={x:limit(x+error*(arm.hand==='L'?-5:5)+scatter*(random()-random()),19),
    y:limit(y-error*9+scatter*(random()-random()),32)}
  const load=workload(arm.role==='Starter'?'Starter':'Reliever',arm.pitches)
  return tiredPitch({command:{slot,x,y,miss},id,rpm,hand:arm.hand,armSlot:arm.armSlot,
    mph:Math.round((mph+random()-random()-Math.abs(error)*3)*10)/10,target,seed:random()},load,random)
}

// A hitter learns the last three offerings from this arm. The count changes
// chase probability. Location, recognition and timing have independent errors.
export function cpuSwing(game,pitch){
  const {records,state,seed}=game
  const draw=stream(seed,300000+records.length)
  const {x,y}=pitch.target
  const edge=Math.max(Math.abs(x)/10,Math.abs(y)/13.5)
  const seen=records.slice(-3).filter(r=>r.pitch.command&&r.pitch.id===pitch.id&&
    Math.hypot(r.pitch.target.x-x,r.pitch.target.y-y)<7).length
  const protect=state.strikes===2
  const chance=clamp(.81+(protect?.22:0)+seen*.05-.68*Math.max(0,edge-.68)
    -(state.balls===3&&!protect?.2:0),.035,.98)
  if(draw()>chance)return null
  const error=(1+.18*edge)*(1-.09*seen)
  const time=crossingTime(pitch)+(draw()-draw())*.122*error
  return {time,triggerMs:(time-SWING_LEAD)*1000,batter:pitch.batter,
    x:x*.87+(draw()-draw())*10*error,y:y*.9+(draw()-draw())*8*error,
    attack:3+draw()*12,batMph:67+draw()*11+(state.hitter===4?3:0)}
}

export function releaseLabel({miss}){
  return Math.abs(miss)<=65?'On time':Math.abs(miss)+' ms '+(miss<0?'early':'late')
}
