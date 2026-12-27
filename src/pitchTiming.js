import { crossingTime } from './box.js'

export const SWING_LEAD=.12 // seconds on the simulation clock

export const timingLabel=ms=>ms===0?'On time':Math.abs(ms)+' ms '+(ms>0?'late':'early')

// Translate the saved pitch back to the player's input clock. A 3D hit
// can occur before or after the ball reaches the chosen batting depth.
// Timing practice always targets that depth, independent of the hit.
export function swingTiming({pitch,swing}){
  const rate=pitch.display?.speed
  const speed=Number.isFinite(rate)&&rate>0?rate:null
  const ms=1000/(speed??1)
  const arrival=crossingTime(pitch)*ms
  const target=arrival-SWING_LEAD*ms
  // The windup uses a different clock. For old swings made before
  // release we know the order, but cannot infer a real input time.
  const start=Number.isFinite(swing?.triggerMs)?swing.triggerMs:
    swing?.time>=SWING_LEAD?(swing.time-SWING_LEAD)*ms:null
  const label=!swing?'Take':start==null?'Before release':timingLabel(Math.round(start-target))
  return {speed,arrival,target,start,label}
}

export function bannerTiming(record){
  const {result:r}=record
  if(!r.swung)return r.description
  const {speed,start,label}=swingTiming(record)
  if(speed!==1)return label+' · '+(speed?speed+'×':'1× reference')
  if(start==null||start<0)return label
  return r.timing+' · '+Math.abs(r.timingMs)+' ms'+
    (r.timingMs===0||Math.abs(r.timingMs)>35?'':r.timingMs<0?' early':' late')
}

// A delivered pitch needs at least one draw in the open interval between
// release and the plate (or earlier contact). A frame of the ball still
// at the fingertips, a collision or a catch cannot establish that.
export class PitchTiming {
  constructor(pitch,speed,retries=0){
    this.duration=pitch.duration
    this.last=0
    this.display={speed,frames:0,gapMs:0,retries}
  }
  gap(t){
    const ms=Math.round((t-this.last)*1000/this.display.speed)
    this.display.gapMs=Math.max(this.display.gapMs,ms)
  }
  // Called only after the incoming baseball was painted by the scene.
  drawn(t){
    if(t<0||t>=this.duration)return
    this.gap(t)
    this.last=t
    this.display.frames++
  }
  missed(t,end){
    const limit=Math.min(this.duration,end)
    if(t<limit)return false
    if(this.last===0)return true
    this.gap(limit)
    return false
  }
}
