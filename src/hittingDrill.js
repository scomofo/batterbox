import { makePitch } from './physics.js'
import { boxPosition } from './box.js'
import { swingTiming } from './pitchTiming.js'
import { playerSettings } from './playerStyle.js'

export const drillLength=5

// Drills own their inputs and scorecard. No delivery comes from the
// practice queue and no attempt enters the count or the scouting history.
export class HittingDrill {
  constructor(source,settings,{fresh=false}={}){
    this.source=source
    const {pitch,swing}=source
    this.settings={
      ...settings,...boxPosition(pitch),...playerSettings(pitch),
      mode:pitch.mode??settings.mode,
      batter:pitch.batter??swing?.batter??settings.batter,
      stance:pitch.stance??'Balanced',
      camera:pitch.camera??settings.camera,
      speed:swingTiming(source).speed??1,
      windup:pitch.windup??settings.windup,
      batMph:swing?.batMph??settings.batMph,
      contactPhysics:swing?!!swing.swept:settings.contactPhysics,
      auto:false,
    }
    this.records=!fresh&&swing&&source.result.swung?[source]:[]
  }

  get done(){return this.records.length===drillLength}

  next(){
    if(this.done)return null
    // Re-integrate from the recorded release and seed. Do not carry the
    // old collision time, display counters or workload into the next pitch.
    const pitch=makePitch(this.source.pitch)
    pitch.profile=this.source.pitch.profile
    return pitch
  }

  add(pitch,result,swing){
    if(this.done||!result.swung||!swing)return
    this.records.push({pitch,result,swing})
  }
}
