// Sample the projected path in time, including the increase in radius
// past the plate. A screen-space chord gives too much weight to the
// last, fastest part of the approach. Never sample a future position.
const clamp=x=>Math.max(0,Math.min(1,x))
function sweepPitch(ctx,point,start,end,opacity,caught=false){
  if(!(end>start)||opacity<=0)return
  const from=point(start),to=point(end)
  const distance=Math.hypot(to.x-from.x,to.y-from.y)
  if(distance+from.r-to.r<.4&&!caught)return
  // Keep adjacent samples within a fraction of a radius, including
  // on a diagonal pitch moving several diameters in a single refresh.
  const count=Math.max(3,Math.min(44,Math.ceil(distance/Math.max(.65,from.r*.23))))
  const base=ctx.globalAlpha
  ctx.save()
  ctx.fillStyle='#fff9ed'
  for(let i=0;i<count;i++){
    const u=(i+.5)/count
    const p=point(start+(end-start)*u)
    // The integral of the weights is one for every sample count.
    // On a partial catch frame the exposure ends at the mitt.
    const weight=caught?1:.3+1.4*u
    ctx.globalAlpha=base*(1-(1-opacity)**(weight/count))
    ctx.beginPath()
    ctx.arc(p.x,p.y,p.r,0,Math.PI*2)
    ctx.fill()
  }
  ctx.restore()
}

export function pitchExposure(ctx,view,pitch,t,prior,rate,trail,held){
  const point=seconds=>view.project(pitch.position(seconds),pitch)
  const exposure=Math.min(t,.006*rate)
  const span=t-prior
  // Calibrated mode retains its fixed six-millisecond shutter. In the
  // other cameras, extend only the faint trailing edge for large jumps.
  const interval=view.lens?exposure:Math.min(span,rate/60)
  if(t>=pitch.catchTime){
    if(prior<0||prior>=pitch.catchTime||span>.035*rate)return
    const start=Math.max(prior,t-interval)
    const fraction=(pitch.catchTime-start)/span
    sweepPitch(ctx,point,start,pitch.catchTime,.52*fraction,true)
    return
  }
  if(trail)sweepPitch(ctx,point,Math.max(0,t-.026*rate),t,.13)
  if(interval>exposure&&prior>=0){
    const a=point(t-interval),b=point(t)
    const fast=clamp((Math.hypot(a.x-b.x,a.y-b.y)-b.r)/(a.r+b.r))
    sweepPitch(ctx,point,t-interval,t,.34*fast)
  }
  if(held&&t<.006*rate){
    // Approximate only the short arc before release with a quadratic
    // through three actual hand samples. All flight samples stay exact.
    const start=t-.006*rate
    const a=held(start),b=held(start/2),c=point(0)
    const crossing=seconds=>{
      if(seconds>=0)return point(seconds)
      const u=seconds/start
      const A=u*(2*u-1),B=4*u*(1-u),C=1-A-B
      return {x:A*a.x+B*b.x+C*c.x,y:A*a.y+B*b.y+C*c.y,r:A*a.r+B*b.r+C*c.r}
    }
    sweepPitch(ctx,crossing,start,t,.42)
  }else sweepPitch(ctx,point,t-exposure,t,.42)
}
