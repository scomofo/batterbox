import { BALL_RADIUS, RUBBER_TO_FRONT } from './physics.js'

// Use the same setback as projectHitter, with a crouched viewpoint to
// keep the lower edge of the zone in frame. This is a shifted
// pinhole lens. The horizon is anchored to the park at one fixed depth,
// independent of the next pitch's release, extension or plate location.
const setback=112, eyeHeight=39
export function pitchLens(width,height,settings,mound=0){
  const focal=width*settings.eyeDistance/settings.screenWidth
  const scale=focal/setback
  const horizon=height*(width/height<.95?.458:.552)-(eyeHeight-mound)*focal/(setback+12*(RUBBER_TO_FRONT-6.4))
  const center={x:width/2,y:horizon+(eyeHeight-30)*scale}
  return {focal,scale,horizon,center}
}

// Public x/y are inches relative to the strike zone, z is in feet.
// There is no minimum ball size, interpolated zoom or size easing here.
export function projectPitch(lens,position){
  const scale=lens.focal/(setback+12*position.z)
  const ground=lens.horizon+eyeHeight*scale
  return {
    x:lens.center.x+position.x*scale,
    y:ground-(position.y+30)*scale,
    ground,r:BALL_RADIUS*scale
  }
}
