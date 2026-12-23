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
