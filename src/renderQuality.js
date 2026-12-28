// Choose how to draw the players before the stride. Never change
// the camera, the ball, the input clock or the outcome to meet a budget.
export const graphicsModes=['Auto','Detail','Performance']
export const lightModes=['Sunset','Floodlights']

export class RenderQuality {
  constructor(){
    this.measured=false
    this.pressure=0
    this.fast=false
    this.clean=0
  }
  sample(ms){
    // Ignore time away from the game and one-off stalls such as a first
    // shader compilation. A string of missed frames is more useful.
    if(ms>0&&ms<1000)this.pressure=Math.min(6,Math.max(0,this.pressure+(ms>42?2:-1)))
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
  finish(mode,{gapMs,frames}){
    this.pressure=0
    if(mode!=='Auto')return
    this.measured=true
    if(gapMs>80||frames<6){
      this.fast=true
      this.clean=0
    }else if(this.fast){
      // Give the detailed renderer another chance after stable pitches.
      this.clean=gapMs<=35?this.clean+1:0
      if(this.clean>=3)this.fast=false
    }
  }
}
