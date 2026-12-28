// Offsets into one dry studio take. Leave quiet space on both sides of each cue.
export const calls={
  welcome:[0,2.95], play:[4.1,1.32], ninth:[6.6,3.04], tenth:[10.96,2.74],
  single:[14.96,2.12], homer:[18.3,1.93], win:[21.7,1.95],
}

export function crowdLevel(state){
  if(!state)return .84
  const traffic=state.bases?.filter(Boolean).length??0
  const pressure=state.strikes===2?.18:0
  return Math.min(1.75,(state.moment?1.26:1)+traffic*.11+pressure)
}

// Score-dependent cues only fire after the play has been committed. A hit
// with runners in motion can still become a force out or a walk-off.
export function stadiumCall(result,play){
  if(play?.after.status==='won')return 'win'
  if(!result.fair)return
  if(result.clearsWall)return 'homer'
  if(result.hit&&result.bases===1&&(!play||play.title==='Single'))return 'single'
}

export function roar(result,play){
  if(play?.after.status==='won')return {level:.66,seconds:9.5}
  if(result.clearsWall)return {level:.53,seconds:6}
  if(play?.runs)return {level:.45,seconds:4}
  if(result.fair&&result.hit)return {level:.22,seconds:2.7}
  if(result.fair&&result.catchTime!=null)return {level:.1,seconds:1.7}
}
