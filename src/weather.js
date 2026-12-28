import { clamp } from './aero.js'

// Move a front across the park on the pitch clock. This clock stops for
// menus and replays. Water remains on the field as the sky clears.
// Pitches, mph toward center, mph toward right, cloud, rain, surface water.
const front=[
  [ 0,  8,  4,.08,  0,  0],
  [ 6,  6,  9,.59,  0,  0],
  [10,  2, 13,.83,.34,.13],
  [15, -6,  8,  1,  1,.85],
  [20,-11, -3,.76,  0,  1],
  [26, -9, -7,.34,  0,.74],
  [35, -3,-10,.05,  0,.36],
  [45,  6, -6, .3,  0,  0],
  [52, 12, -2,.56,  0,  0],
  [64,  8,  4,.08,  0,  0],
]
const round=value=>Math.round(value*100)/100

export function weatherAt(settings,index=0){
  if(settings?.weather!=='Live'||settings.park==='Toronto')return
  const harbor=settings.park==='Harbor', canyon=settings.park==='Canyon'
  const n=Number.isFinite(index)?Math.max(0,Math.floor(index)):0
  // A fixed fixture seed shifts first pitch without consuming any RNG
  // used for lineups or pitch selection. Later fronts vary in strength.
  const phase=Math.imul(settings.weatherSeed??0,0x9e3779b9)>>>26
  const clock=n+(harbor?5:canyon?49:0)+phase
  const time=clock%64
  const strength=[1,.25,.74,0,.52][Math.floor(clock/64)%5]
  const end=front.findIndex(row=>row[0]>time)
  const a=front[end-1],b=front[end]
  const t=(time-a[0])/(b[0]-a[0])
  const blend=i=>a[i]+(b[i]-a[i])*t*t*(3-2*t)
  const bank=clamp(Math.min(time/6,(35-time)/10),0,1)
  const cloud=round(blend(3)*(1-.55*bank*(1-strength))*(canyon?.8:1))
  const rain=round(blend(4)*strength*(canyon?.35:1))
  const wet=round(blend(5)*strength*(canyon?.46:1))
  const out=round(blend(1)+1.6*Math.sin(clock/12))
  const cross=round((blend(2)+1.3*Math.sin(clock/18))*(harbor?1.2:1))
  return {sky:rain>0?'Rain':cloud>=.43?'Mist':'Clear',out,cross,cloud,rain,wet}
}

// Recorded conditions are part of the pitch, independent of whichever
// park or presentation preference happens to be selected at replay time.
export function readConditions(c){
  if(!c||!['Clear','Mist','Rain'].includes(c.sky))return
  const limit=(v,min=0,max=1)=>Number.isFinite(v)?clamp(v,min,max):0
  return {sky:c.sky,out:limit(c.out,-25,25),cross:limit(c.cross,-25,25),
    cloud:limit(c.cloud),rain:limit(c.rain),wet:limit(c.wet)}
}

const directions=['out to CF','out to RF','to right','in from LF','in from CF','in from RF','to left','out to LF']
export function weatherLabel(c){
  if(!c)return ''
  const speed=Math.round(Math.hypot(c.out,c.cross))
  const direction=directions[(Math.round(Math.atan2(c.cross,c.out)*4/Math.PI)+8)%8]
  return c.sky+' · '+(speed?speed+' mph '+direction:'Calm')
}

// Use the same surface for a bounding ball, a skip through the infield
// and a ricochet off the wall. Dry resistance is 6 feet per second².
export function surfaceResponse(wet=0){
  return {resistance:6+wet*4,restitution:1-.33*wet}
}
