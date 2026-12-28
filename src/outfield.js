import { FPS, FRONT, RAD, ZONE_HEIGHT, clamp } from './aero.js'
import { base, infieldDepth, runnerTime } from './infield.js'
import { outfieldPath } from './outfieldPath.js'

// Field coordinates are feet from the back point of home. All times
// are seconds since contact, including transfers, throws and tags.
export const outfield = [[287,-31,'LF'],[317,0,'CF'],[287,31,'RF']]
export const outfielders = outfield.map(([r,a,position])=>({
  x:r*Math.sin(a*RAD), z:r*Math.cos(a*RAD), position,
}))
const bags = [{x:0,z:0},{x:base,z:base},{x:0,z:2*base},{x:-base,z:base}]
const splits = [0, runnerTime, 7.65, 11.15]
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)
const field = p => ({x:p.x/12,z:p.z+FRONT})
const toward = (a,b,u) => ({
  x:a.x+(b.x-a.x)*clamp(u,0,1), z:a.z+(b.z-a.z)*clamp(u,0,1),
})
const reaction = .4, acceleration = .8, speed = 22, reach = 6

function run(time) {
  const t = Math.max(0,time-reaction)
  return speed*(t<acceleration ? .5*t*t/acceleration : t-acceleration/2)
}

function closest(q) {
  let best = outfielders[0]
  for (const f of outfielders) if (distance(f,q)<distance(best,q)) best=f
  return best
}

// A defender already set on the track can reach up before a high fly
// meets the padding. Reserve room to brake before running into the wall.
export function setAtFence(point,time) {
  const q=field(point)
  return distance(closest(q),q)+reach<=run(time)
}

// A chaser can cut off a ball before it reaches the warning track, or
// meet it on its way back. Search forward so the first such play wins.
function pickup(path, start) {
  function reachable(t) {
    // A change of direction at the padding costs a read and a step.
    if(path.reboundTime!=null&&t>=path.reboundTime&&t<path.reboundTime+.3)return false
    const p=path.sample(t), q=field(p)
    return (p.y+ZONE_HEIGHT)/12<=7 && distance(closest(q),q)<=run(t)
  }
  let hi=start
  if (reachable(hi)) return hi
  while (hi<path.stopTime && !reachable(hi)) hi=Math.min(path.stopTime,hi+1/120)
  // A stopped ball waits on the turf until the fielder arrives.
  if (!reachable(hi)) {
    const q=field(path.sample(hi))
    return Math.max(reaction+acceleration/2+distance(closest(q),q)/speed,(path.reboundTime??0)+.3)
  }
  let lo=Math.max(start,hi-1/120)
  for(let i=0;i<16;i++){
    const mid=(lo+hi)/2
    if(reachable(mid))hi=mid
    else lo=mid
  }
  return hi
}

function throwTo(glove,time,base) {
  const target=bags[base], throws=[]
  let from=glove, release=time+.65
  function leg(to,position,mph) {
    const arrival=release+distance(from,to)/(mph*FPS)
    throws.push({from,to,release,arrival,position})
    from=to
    release=arrival+.75
  }
  if(distance(glove,target)>185){
    // The cutoff man lines up between the outfielder and the bag.
    // The shortstop covers the relay to second to leave the bag clear.
    const relay=base===3&&glove.x>0?'2B':'SS'
    leg(toward(glove,target,.52),relay,74)
  }
  leg(target,base+'B',throws.length?74:82)
  return {base,throws,tagTime:throws.at(-1).arrival+.25,runnerTime:splits[base]}
}

// Choose how far to run against the defense's best throw to each bag.
// On a hold, report the throw to the next base as a projected race.
function advance(glove,time) {
  const second=throwTo(glove,time,2)
  if(second.tagTime<second.runnerTime)return {...second,bases:1}
  const third=throwTo(glove,time,3)
  if(third.tagTime>=third.runnerTime)return {...third,bases:3}
  return {...(second.tagTime-second.runnerTime<.65?second:third),bases:2}
}

export function resolveOutfield(path,contact,velocity) {
  if(!path.fair||path.clearsWall||path.fielding)return
  const caught=path.catchTime!=null
  if(!caught&&path.roll){
    // Leave a ball that stopped in the infield to the infield clock.
    const last=field(path.roll(path.rollTime))
    if(Math.hypot(last.x,last.z)<infieldDepth-.001)return
  }
  const startTime=path.wallTime??path.flightTime
  const travel=caught?null:outfieldPath(path,contact,velocity)
  const time=caught?path.catchTime:pickup(travel,startTime)
  const glove=field((travel?.sample??path.flight)(time))
  const {position,x,z}=closest(glove)
  if(caught&&distance({x,z},glove)>run(time)+reach)return // shallow infield pop
  const reboundTime=travel?.reboundTime!=null&&travel.reboundTime<=time?travel.reboundTime:null
  const play=caught?{base:null,runnerTime:null,tagTime:null,bases:0,throws:[]}:advance(glove,time)
  const endTime=caught?time:Math.max(play.tagTime,splits[play.bases])
  path.fielding={position,time,distance:distance(field(path.flight(0)),glove)}
  path.outfield={start:{x,z},glove,reaction,reboundTime,endTime,...play}
  if(travel){
    path.travel=travel.sample
    if(path.roll){
      path.rollTime=time-path.flightTime
      path.roll=dt=>travel.sample(path.flightTime+Math.max(0,dt))
    }
    delete path.infieldEnd
  }
}

export function fielderAt(result,t) {
  const {start,glove}=result.outfield
  const d=distance(start,glove)
  if(t<=reaction)return start
  if(t>=result.fielding.time||!d)return glove
  // Reach the catch point early when possible. Extend the glove over
  // the last quarter second for balls on the limit of the running range.
  const stretch=Math.max(0,d-run(result.fielding.time))
  const step=run(t)+stretch*clamp(1-(result.fielding.time-t)/.25,0,1)
  return toward(start,glove,step/d)
}

export function runnerAt(result,t) {
  const {bases}=result.outfield
  for(let i=1;i<=bases;i++){
    if(t<splits[i])return toward(bags[i-1],bags[i],(t-splits[i-1])/(splits[i]-splits[i-1]))
  }
  return bags[bases]
}

export function throwAt(result,t) {
  const {throws}=result.outfield
  if(!throws.length||t<result.fielding.time)return null
  for(const {from,to,release,arrival} of throws){
    if(t<=release)return from
    if(t<arrival)return toward(from,to,(t-release)/(arrival-release))
  }
  return throws.at(-1).to
}
