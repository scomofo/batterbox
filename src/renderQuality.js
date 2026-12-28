// Choose how to draw the players before the stride. Never change
// the camera, the ball, the input clock or the outcome to meet a budget.
export const graphicsModes=['Auto','Detail','Performance']
export const lightModes=['Sunset','Floodlights']

// Spend the budget on the game canvas. HUD text and input coordinates stay
// in CSS pixels. Preserve at least one sample per CSS pixel through 4K and
// keep the long edge within the mobile canvas limit on larger displays.
export function fieldPixels(w,h,ratio,mode,fast=false){
  const detail=mode==='Detail'
  const low=mode==='Performance'||(!detail&&fast)
  const budget=detail?12000000:low?1600000:3600000
  const dpr=Math.max(1,ratio||1)
  const dpi=Math.min(dpr,low?1.5:2,4096/Math.max(w,h),
    Math.max(1,Math.sqrt(budget/(w*h))))
  return {width:Math.max(1,Math.round(w*dpi)),height:Math.max(1,Math.round(h*dpi)),dpi}
}

// A resting pose only needs to breathe and look around. Never throttle a
// pitch, a swing, a runner, an active preview or a moving aim reticle.
export function idleInterval(game){
  if(game.live||game.celebration||game.replay||game.settings.previewWidth||game.settings.graphics==='Detail')return 0
  // A result card can stay up indefinitely. Let both players finish
  // their follow-through and step back before reducing the redraw rate.
  if((game.pitch||game.result)&&!(game.resolved&&game.t>Math.max(2.4,(game.resetAt??0)+1.2)))return 0
  return game.fast||game.settings.graphics==='Performance'?32:16
}

export class RenderQuality {
  constructor(){
    this.measured=false
    this.pressure=0
    this.fast=false
    this.clean=0
    this.slow=0
    this.smooth=0
  }
  sample(ms){
    // Ignore time away from the game and one-off stalls such as a first
    // shader compilation. Never penalize a steady 30 Hz phone as if it
    // had been running at 60 Hz. A faster screen can reveal a drop sooner.
    if(!(ms>0&&ms<1000))return
    if(ms<=21)this.smooth=Math.min(8,this.smooth+1)
    const deadline=this.smooth>=6?29:36
    const pressure=ms>42?2:ms>deadline?1:-1
    this.pressure=Math.min(6,Math.max(0,this.pressure+pressure))
  }
  start(mode,retries=0,slowStart=false){
    if(mode!=='Auto')return mode==='Performance'
    // On a cold start there may have been no idle frames to sample yet.
    // Use the hitter renderer's own timing only until we see a delivery.
    if(retries||this.pressure>=5||(!this.measured&&slowStart)){
      this.fast=true
      this.clean=0
    }
    return this.fast
  }
  finish(mode,{gapMs,frames,speed=1},duration){
    this.pressure=0
    this.smooth=0
    if(mode!=='Auto')return
    this.measured=true
    // Repeated modest delays can make a pitch hard to read even without
    // a single large stall. Account for pitch speed and the two partial
    // intervals at release and arrival. Switch only between deliveries.
    const average=duration>0&&speed>0?1000*duration/(speed*(frames+1)):0
    this.slow=average>36?this.slow+1:0
    if(gapMs>80||frames<6||this.slow>=2){
      this.fast=true
      this.clean=0
    }else if(this.fast){
      // Give the detailed renderer another chance after stable pitches.
      this.clean=gapMs<=35&&!this.slow?this.clean+1:0
      if(this.clean>=3)this.fast=false
    }
  }
}
