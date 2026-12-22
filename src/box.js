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
// Aim and timing feedback always refer to the batter's chosen depth.
// Once a swept hit is committed, the flight/replay clock uses first touch.
export const crossingTime=pitch=>pitch.contactPoint?.time??pitch.duration
export const impactTime=pitch=>pitch.hitTime??crossingTime(pitch)

// Find each crossing on the same trajectory, including drag and late
// break. The mitt is 42 inches behind the front edge of home plate.
function timeAtDepth(pitch,z){
  let lo=pitch.duration-.04,hi=pitch.duration+.1
  for(let i=0;i<30;i++){
    const t=(lo+hi)/2
    if(pitch.position(t).z>z)lo=t
    else hi=t
  }
  return (lo+hi)/2
}

// Keep the plate crossing for calls and pitch metrics. Find the barrel
// crossing separately on the same path, including late break and drag.
// Rebuild it on replay so we never trust a stale saved position.
export function positionBatter(pitch,settings){
  const {boxIn,boxUp}=boxPosition(settings)
  pitch.catchTime=timeAtDepth(pitch,-3.5)
  pitch.boxIn=boxIn
  pitch.boxUp=boxUp
  if(settings.batter)pitch.batter=settings.batter
  if(!boxUp){
    delete pitch.contactPoint
    return pitch
  }
  const z=boxUp/12
  const time=timeAtDepth(pitch,z)
  const {x,y}=pitch.position(time)
  pitch.contactPoint={x,y,z,time}
  return pitch
}
