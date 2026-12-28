import { FRONT, G, ZONE_HEIGHT } from './aero.js'
import { impactTime } from './box.js'
import { fielders } from './infield.js'
import { outfielders, fielderAt } from './outfield.js'
import { playPosition } from './battedFlight.js'
import { bags, advance } from './runnerInset.js'
import { batterTimes } from './situationScore.js'

const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const mix=(a,b,t)=>a+(b-a)*t
const toward=(a,b,t)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const defense=[...fielders,...outfielders,{position:'C',x:0,z:-5}]
const feet=p=>({x:p.x/12,z:p.z+FRONT,y:Math.max(0,(p.y+ZONE_HEIGHT)/12)})

// Use the same airborne, rolling, and relay clocks as the play. Heights
// between glove and glove follow a ballistic arc with the given hang time.
export function fieldPlay(game){
  const {result:r,runPlay:play,t,pitch,flightTime,runTime}=game
  const elapsed=Math.max(0,t-impactTime(pitch))
  const time=play?.endTime?runTime:r.outfield?flightTime:elapsed
  const pickup=pitch.defense?.time??r.fielding?.time??r.catchTime
  const end=pickup??(r.flightTime+(r.rollTime??0))
  const glove=feet(playPosition(r,end))
  const throws=play?.throws??r.outfield?.throws??[]
  function ballAt(s){
    for(let i=throws.length-1;i>=0;i--){
      const {from,to,release,arrival}=throws[i]
      if(s<release)continue
      const u=clamp((s-release)/(arrival-release))
      const next=throws[i+1]
      const transfer=next&&s>arrival?2*ease((s-arrival)/(next.release-arrival)):0
      return {...toward(from,to,u),y:mix(5.4,3.4,u)+G*.5*(arrival-release)**2*u*(1-u)+transfer}
    }
    if(s>pickup&&throws.length){
      return {...glove,y:mix(glove.y,5.4,ease((s-pickup)/(throws[0].release-pickup)))}
    }
    if(pitch.defense?.missed&&s>pickup){
      const dt=Math.min(1.7,s-pickup),length=Math.hypot(glove.x,glove.z)||1
      const scale=1+Math.min(Math.max(0,(r.wallDistance??400)-length),dt*(28-6*dt))/length
      return {x:glove.x*scale,z:glove.z*scale,y:Math.max(.15,glove.y-16*dt*dt)}
    }
    return feet(playPosition(r,Math.max(0,Math.min(end,s))))
  }
  const airborne=r.clearsWall||(!r.outfield&&!r.roll&&r.catchTime==null&&!throws.length)
  const ballTime=airborne?flightTime:time
  const ball=ballAt(ballTime)
  const moves=play?.moves??[{from:0,to:r.bases||1,start:0,end:batterTimes[r.bases||1],
    out:r.hit?null:r.catchTime!=null?'catch':'first'}]
  const runners=[]
  for(const m of moves){
    if(m.out&&time>=m.end)continue
    const progress=advance(m,time)
    const i=Math.min(3,Math.floor(progress))
    const u=progress-i
    const q=toward(bags[i],bags[i+1],u)
    runners.push({...q,heading:bags[i+1],run:(progress-m.from)*90,runner:true,
      speed:time>=m.start&&time<m.end?(r.clearsWall?.64:1):0})
  }
  play?.before.bases.forEach((on,i)=>{
    if(on&&!moves.some(m=>m.from===i+1))runners.push({...bags[i+1],runner:true})
  })
  const defenders=defense.map(start=>{
    const fielding=start.position===(pitch.defense?.position??r.fielding?.position)
    let target=start,at=0,leg=null
    if(fielding){
      at=pickup
      target=pitch.defense?.missed?pitch.defense:glove
      leg=throws[0]
    }else{
      const i=throws.findIndex(leg=>leg.position===start.position)
      if(i>=0){
        target=throws[i].to
        at=throws[i].arrival
        leg=throws[i+1]
      }
    }
    const p=fielding&&r.outfield&&!pitch.defense?.missed?fielderAt(r,time):toward(start,target,at?clamp((time-.15)/Math.max(.05,at-.15)):0)
    const run=distance(start,p)
    const speed=at&&time<at&&run>0?Math.min(1,distance(p,target)/3,run/2):0
    const reach=at>0?ease((time-at+.35)/.35)*ease((at+.48-time)/.48):0
    const throwing=leg?time-leg.release:null
    const heading=leg&&throwing>-.58?leg.to:speed?target:ball
    return {...p,position:start.position,heading,run,speed,reach,high:fielding?glove.y:3.4,throwing}
  })
  return {elapsed,time,ball,ballTime,ballAt,defenders,runners,throws}
}

// A sideline camera swivels around a fixed tripod. The field never rotates
// about the ball. Each shot uses one lens for the track, bags and players.
export function replayLens(w,h,game,play){
  const {ball,elapsed,ballTime,ballAt,runners}=play
  const r=game.result,choice=game.settings.replayCamera
  const automatic=choice==='Broadcast'
  const side=automatic?(r.sprayAngle>0?-1:1):choice==='Third base'?-1:1
  const trot=r.clearsWall&&game.runPlay&&play.time>r.flightTime+.1
  // During a package cut to a low camera on the receiving bag. Keep the
  // runner in the shot through the call, then hold on the return throw.
  const leg=game.reel&&play.throws?.at(-1)
  const close=leg&&play.time>=leg.release+.48*(leg.arrival-leg.release)
  const origin=close?{x:leg.to.x+(leg.to.x<0?-65:65),z:leg.to.z-68,y:44}:{x:side*(automatic?87:143),z:automatic?-106:-49,y:automatic?147:121}
  const focus=close?{...toward(ball,leg.to,.63),y:3}:trot?runners.find(a=>a.run>0)??bags[0]:ball
  const next=close||trot?focus:ballAt(ballTime+.085)
  const target=toward(focus,next,.45)
  const x=target.x-origin.x,z=target.z-origin.z
  const range=Math.hypot(x,z)
  const yawX=x/range,yawZ=z/range
  const height=origin.y-(focus.y??2)*.83
  const depth=Math.hypot(height,range)
  const down=height/depth,forward=range/depth
  const zoom=ease((elapsed-.4)/2.2)
  const span=close?Math.max(46,distance(ball,leg.to)*1.34):trot?98:mix(162,96,zoom)+Math.min(80,(focus.y??0)*.68)
  const scale=Math.min(h,w*1.4)/span
  const focal=depth*scale
  function project(x,z,y=0){
    const dx=x-origin.x,dz=z-origin.z
    const along=dx*yawX+dz*yawZ
    const d=along*forward+(origin.y-y)*down
    const k=focal/Math.max(4,d)
    return {x:w*.5+(dx*yawZ-dz*yawX)*k,y:h*.47+((origin.y-y)*forward-along*down)*k,k,d}
  }
  return {project,origin,side,trot,scale,angle:close?'Bag':trot?'Home run trot':side>0?'First base':'Third base'}
}
