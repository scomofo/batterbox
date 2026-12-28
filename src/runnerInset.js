import { FRONT, RAD, clamp } from './aero.js'
import { playPosition } from './battedFlight.js'
import { base } from './infield.js'
import { fenceRadius } from './outfieldPath.js'
import { advanceTime } from './runnerPlays.js'
import { batterTimes } from './situationScore.js'
import { insetLayout } from './presentation.js'

const lime='#c0fa37', blue='#81d6ff', amber='#ffc16d', red='#ff9288', white='#ecf5ff', ink='#091521'
const names=['Home','First','Second','Third','Home']
export const bags=[{x:0,z:0},{x:base,z:base},{x:0,z:2*base},{x:-base,z:base},{x:0,z:0}]
const mix=(a,b,u)=>({x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u})
const clock=t=>t.toFixed(2)+' s'

// Preserve the 90-foot baseline scale to second base. Compress the
// outfield beyond it so close plays get most of the room in the inset.
function project({x,z}){
  const d=Math.hypot(x,z)
  const scale=d<=2*base ? .73 : (.73*2*base+.19*(d-2*base))/d
  return [x*scale,-z*scale]
}
const wall=Array.from({length:61},(_,i)=>{
  const angle=i*1.5-45, r=fenceRadius(angle)
  return project({x:r*Math.sin(angle*RAD),z:r*Math.cos(angle*RAD)})
})

function dot(c,x,y,r,color){
  c.beginPath()
  c.arc(x,y,r,0,2*Math.PI)
  c.fillStyle=color;c.fill()
  c.strokeStyle=ink;c.lineWidth=1.5;c.stroke()
}

function park(c){
  c.beginPath()
  c.moveTo(0,0)
  for(const p of wall)c.lineTo(...p)
  c.closePath()
  c.fillStyle='#225347';c.fill()
  c.strokeStyle='#e2f1f5';c.lineWidth=1.4;c.stroke()
  c.save()
  c.clip()
  c.beginPath()
  for(let i=-240;i<100;i+=26){c.moveTo(i,0);c.lineTo(i+145,-145)}
  c.lineWidth=13;c.strokeStyle='#ffffff0e';c.stroke()
  c.beginPath()
  for(const p of wall)c.lineTo(...p)
  c.lineWidth=11;c.strokeStyle='#d8a27391';c.stroke()
  c.lineWidth=2;c.strokeStyle=amber;c.stroke()
  c.restore()

  c.beginPath()
  for(const bag of bags)c.lineTo(...project(bag))
  c.closePath()
  c.fillStyle='#357757';c.fill()
  c.lineWidth=11;c.strokeStyle='#b77d55';c.stroke()
  c.lineWidth=1.1;c.strokeStyle='#fff9';c.stroke()
  c.beginPath();c.arc(0,-43,6,0,Math.PI*2)
  c.fillStyle='#c59065';c.fill()
  c.fillStyle=white
  for(const bag of bags.slice(0,4)){
    const [x,y]=project(bag)
    c.fillRect(x-3.6,y-3.6,7.2,7.2)
  }
}

// Derive the whole scene from the play clock, never from a previous
// animation frame. A runner rounds each intermediate bag in order.
export function advance(move,t){
  const {from,to,start,end,out}=move
  if(t<start)return from
  // A force ends when the defense gets the ball, often with the runner
  // still short of the bag. Don't speed him up to meet the throw.
  if(out&&!start&&!move.slide)return from+Math.min(1,Math.min(t,end)/advanceTime[from])
  if(t>=end)return to
  if(!from&&to>1){
    let i=0
    while(i<to-1&&t>=batterTimes[i+1])i++
    return i+(t-batterTimes[i])/(batterTimes[i+1]-batterTimes[i])
  }
  return from+(to-from)*(t-start)/(end-start)
}
function runnerPath(c,move,t,marks){
  const {from,end,out}=move
  const reached=t>=end
  if(out==='catch'&&reached)return
  const progress=advance(move,t)
  const i=Math.min(3,Math.floor(progress))
  let [x,y]=project(mix(bags[i],bags[i+1],progress-i))
  c.beginPath()
  c.moveTo(...project(bags[from]))
  for(let k=from+1;k<=i&&k<move.to;k++)c.lineTo(...project(bags[k]))
  // Bend the last few feet around the swipe. Use the same play clock in
  // live view and on replay so the hand reaches the bag on the ruling.
  if(move.slide==='hook'&&t>end-.6){
    const [ax,ay]=project(bags[move.to-1]),[bx,by]=project(bags[move.to])
    const dx=bx-ax,dy=by-ay
    const u=clamp((t-end+.6)/.6,0,1)
    const bend=s=>Math.sin(Math.PI*s)*.085
    const length=.6*(move.to-from)/(end-move.start)
    for(let s=0;s<u;s+=.1){
      const d=length*(1-s)
      c.lineTo(bx-dx*d-dy*bend(s),by-dy*d+dx*bend(s))
    }
    x-=dy*bend(u)
    y+=dx*bend(u)
  }
  c.lineTo(x,y)
  c.lineWidth=4;c.strokeStyle=amber;c.stroke()
  if(reached&&out){
    const [bx,by]=project(bags[move.to])
    marks.push({x:bx,y:by,out:true})
  }else marks.push({x,y})
}

function markOut(c,x,y){
  dot(c,x,y,8,red)
  c.beginPath()
  c.moveTo(x-3,y-3);c.lineTo(x+3,y+3)
  c.moveTo(x+3,y-3);c.lineTo(x-3,y+3)
  c.lineWidth=2.3;c.strokeStyle=ink;c.stroke()
}

function ballPath(c,r,throws,t,marks){
  let ball
  if(r.contact&&r.flight){
    const until=Math.min(t,r.fielding?.time??r.catchTime??r.wallTime??(r.flightTime+(r.rollTime??0)))
    const sample=s=>{
      const p=playPosition(r,s)
      return project({x:p.x/12,z:p.z+FRONT})
    }
    c.beginPath()
    for(let i=0;i<=36;i++){
      ball=sample(until*i/36)
      c.lineTo(...ball)
    }
    c.strokeStyle=lime;c.lineWidth=2;c.stroke()
    if(r.catchTime!=null&&t>=r.catchTime)marks.push({x:ball[0],y:ball[1],out:true})
  }else if(!r.contact)ball=[0,10]
  for(const leg of throws){
    if(t<leg.release)break
    const {from,to,release,arrival}=leg
    const p=t>=arrival?to:mix(from,to,(t-release)/(arrival-release))
    const start=project(from)
    ball=project(p)
    c.beginPath()
    c.moveTo(...start);c.lineTo(...ball)
    c.strokeStyle=blue;c.lineWidth=2.6;c.stroke()
    dot(c,...start,4,blue)
  }
  // Markers sit above both trails. A relay can follow the same
  // baseline in reverse, and ball and tag can arrive together.
  for(const {x,y,out} of marks){
    if(out)markOut(c,x,y)
    else dot(c,x,y,6.7,amber)
  }
  if(ball){
    const overlap=marks.some(m=>m.out&&Math.hypot(m.x-ball[0],m.y-ball[1])<10)
    dot(c,ball[0]+(overlap?(ball[0]>0?-11:11):0),ball[1],3.8,white)
  }
}

function headline(r,play,throws,t,done){
  if(done)return play.title.toUpperCase()
  const leg=throws.filter(l=>t>=l.release).at(-1)
  if(leg){
    const target=bags.findIndex(b=>Math.hypot(leg.to.x-b.x,leg.to.z-b.z)<1)
    if(t>=leg.arrival)return target<0?'CUTOFF':'BALL AT '+names[target].toUpperCase()
    return target<0?'RELAY':target===0?'THROW HOME':'THROW TO '+names[target].toUpperCase()
  }
  if(play.steal)return 'STEAL ATTEMPT'
  if(!r.contact)return !r.strike&&play.before.balls===3?'BALL FOUR':'IN THE DIRT'
  if(r.clearsWall&&t>=r.wallTime)return 'HOME RUN'
  if(r.catchTime!=null&&t>=r.catchTime)return play.moves.some(m=>m.from>0&&m.start<=t)?'TAGGING UP':'CAUGHT'
  if(r.fielding&&t>=r.fielding.time)return 'FIELDED'
  if(r.outfield?.reboundTime!=null&&t>=r.outfield.reboundTime)return 'OFF THE WALL'
  return 'BALL IN PLAY'
}

function call(move,t,done,play){
  const {from,to,end,out}=move
  const bag=names[to].toLowerCase()
  if(t>=end){
    if(out==='catch')return [play.title==='Strikeout'?'Strike three':'Caught in air',red]
    if(out)return [(out==='force'?'Force at ':'Out at ')+bag,red]
    if(to!==4)return ['Safe at '+bag,lime]
    // A crossing alone never announces a run. The third out can erase it.
    if(!done)return ['Crossed home',amber]
    if(play.runs)return [from?'Run from '+names[from].toLowerCase():'Batter scores',lime]
    const forced=play.moves.some(m=>m.out==='force'||m.out==='first')
    return [forced?'No run · force':'No run · third out',red]
  }
  if(done)return [to===4?'No run · third out':names[from]+' stranded',red]
  if(t<move.start)return [from?'On '+names[from].toLowerCase():'Batter',amber]
  if(move.slide&&end-t<.6)return [move.slide==='hook'?'Hook slide':'Sliding into '+bag,amber]
  const next=Math.min(to,Math.floor(advance(move,t))+1)
  return [(from?names[from]:'Batter')+' → '+names[next].toLowerCase(),white]
}

export function runnerInset(c,view,game,play,seconds){
  if(seconds<=0)return
  const {w,h}=view, {result:r,settings}=game
  const {moves,before,throws,endTime:end}=play
  const done=seconds>=end,t=Math.min(seconds,end)
  const {left,top,k}=insetLayout(view,settings.batter)

  c.save()
  c.translate(left,top)
  c.scale(k,k)
  c.globalAlpha=clamp(seconds/.14,0,1)
  c.lineJoin=c.lineCap='round'
  c.beginPath()
  if(c.roundRect)c.roundRect(0,0,448,176,16)
  else c.rect(0,0,448,176)
  c.fillStyle='#091521f5';c.fill()
  c.strokeStyle='#ffffff52';c.lineWidth=1;c.stroke()
  c.fillStyle='#ffffff26';c.fillRect(201,16,1,144)

  c.save()
  c.translate(100,158)
  park(c)
  const rows=[],marks=[]
  for(let i=3;i>=0;i--){
    const move=moves.find(m=>m.from===i)
    if(move){
      runnerPath(c,move,t,marks)
      rows.push([...call(move,t,done,play),t>=move.end?clock(move.end):'—'])
    }else if(i&&before.bases[i-1]){
      const [x,y]=project(bags[i])
      marks.push({x,y})
      rows.push([(done?'Held at ':'On ')+names[i].toLowerCase(),amber,'—'])
    }
  }
  ballPath(c,r,throws,t,marks)
  c.restore()

  function label(txt,x,y,color,align='left',limit=155){
    c.fillStyle=color;c.textAlign=align;c.fillText(txt,x,y,limit)
  }
  c.font='800 20px Barlow, sans-serif'
  label(headline(r,play,throws,t,done),219,32,lime)
  c.font='650 14px Inter, sans-serif'
  label(clock(t),430,32,white,'right')
  const gap=rows.length===4?21:25
  rows.forEach(([text,color,time],i)=>{
    const y=92+(i-(rows.length-1)/2)*gap
    label(text,219,y,color)
    label(time,430,y,white,'right')
  })
  c.fillStyle='#ffffff26';c.fillRect(219,136,211,1)
  c.font='650 13px Inter, sans-serif'
  for(const [txt,x,color] of [['Runner',224,amber],['Throw',308,blue],['Out',386,red]]){
    dot(c,x,155,4.8,color)
    label(txt,x+10,159,color)
  }
  c.restore()
}
