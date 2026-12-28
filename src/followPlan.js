// Time is in 120 Hz steps from release. Prepare a usable 30 fps pass
// through the hitting zone before filling in the intervening frames.
export function followPlan(launch=false){
  const queue=[]
  if(launch)queue.push(2,4,6,8,10)
  for(let i=12;i<=44;i+=4)queue.push(i)
  if(launch)queue.push(1,3,5,7,9,11)
  for(let i=48;i<=72;i+=4)queue.push(i)
  for(let i=14;i<=72;i+=4)queue.push(i)
  for(let i=13;i<=72;i+=2)queue.push(i)
  return queue
}

export function followFrame(frames,t,fast){
  const tick=t*120
  const nearest=Math.round(tick)
  const exact=frames.get(nearest)
  if(exact||!fast||nearest<5)return exact
  // Only the follow-through can use a nearby sample. The ball and
  // throwing hand around separation always run on the live clock.
  const direction=tick<nearest?-1:1
  for(const offset of [direction,-direction,2*direction,-2*direction]){
    const i=nearest+offset
    if(i>=5&&Math.abs(i-tick)<=2&&frames.has(i))return frames.get(i)
  }
}
