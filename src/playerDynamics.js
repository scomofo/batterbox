const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)

// A quick exhale follows the effort. Hitter time here comes from the
// impact clock so the jaw relaxes even during a held follow-through.
export function exhale(seconds){
  if(!(seconds>0&&seconds<.49))return 0
  return ease(seconds/.14)*ease((.49-seconds)/.28)
}

// Underdamped response to the change of velocity as the shoulders brake.
// A disturbance runs down the jersey, reflects at the belt and dissipates.
// Solve from pose time so a skipped frame or a backward scrub is exact.
function impulse(t){
  return t>0&&t<.37?1.47*Math.exp(-11*t)*Math.sin(39*t)*ease((.37-t)/.09):0
}
export function clothWave(time,height){
  const v=height/17
  if(!(v>0&&v<1&&time>0&&time<.51))return 0
  const free=ease(v*4)*ease((1-v)*5)
  return free*(impulse(time-.07*v)-.52*impulse(time-.07*(2-v)))
}
export function cuffWave(time){
  return impulse((time-.015)*1.26)
}
