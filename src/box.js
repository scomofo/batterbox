// Distances in inches from the regular stance. "In" always means
// toward the plate, even when the batter changes sides.
export const boxLimits={boxIn:[-8,8],boxUp:[-12,8]}

export function boxPosition(settings){
  const offset=key=>{
    const [lo,hi]=boxLimits[key]
    const n=settings[key]
    return Number.isFinite(n)?Math.max(lo,Math.min(hi,Math.round(n))):0
  }
  return {boxIn:offset('boxIn'),boxUp:offset('boxUp')}
}

export const reachCenter=({boxIn=0,batter})=>batter==='L'?-boxIn:boxIn
export const impactTime=pitch=>pitch.contactPoint?.time??pitch.duration

// Keep the plate crossing for calls and pitch metrics. Find the barrel
// crossing separately on the same path, including late break and drag.
// Rebuild it on replay so we never trust a stale saved position.
export function positionBatter(pitch,settings){
  const {boxIn,boxUp}=boxPosition(settings)
  pitch.boxIn=boxIn
  pitch.boxUp=boxUp
  if(settings.batter)pitch.batter=settings.batter
  if(!boxUp){
    delete pitch.contactPoint
    return pitch
  }
  const z=boxUp/12
  let lo=pitch.duration-.04,hi=pitch.duration+.04
  for(let i=0;i<30;i++){
    const t=(lo+hi)/2
    if(pitch.position(t).z>z)lo=t
    else hi=t
  }
  const time=(lo+hi)/2
  const {x,y}=pitch.position(time)
  pitch.contactPoint={x,y,z,time}
  return pitch
}
