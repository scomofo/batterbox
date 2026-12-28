// Idle clocks are in seconds. Sample them directly so a skipped frame
// cannot change the stance, or consume a draw from the pitch sequence.
const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
const gesture=(t,start,peak,hold,end)=>ease((t-start)/(peak-start))*ease((end-t)/(end-hold))
const blink=(t,at)=>gesture(t,at,at+.058,at+.075,at+.19)
const {sin}=Math

// Shift weight, check the plate and set the hands again. The eyes lead
// the chin. The barrel lags the hands as the wrists take up its weight.
export function batterRoutine(seconds,amount,routine){
  const t=seconds%8.9
  const glance=gesture(t,1.58,1.92,2.16,2.65)*amount
  const eyes=gesture(t,1.48,1.68,2.08,2.45)*amount
  const drop=gesture(t,1.27,1.92,2.11,2.94)*amount
  const dip=gesture(t,1.48,2.05,2.23,3.04)*amount
  const tuck=gesture(t,5.13,5.52,5.69,6.32)*amount
  const rock=gesture(t,4.83,5.55,5.75,6.66)*amount
  const waggle=sin(seconds*5.73+.36*sin(seconds*2.3))
  // The quiet set keeps the blink and breath. The wrist-driven set
  // flicks the barrel in pairs, while the weight shift starts at the hips.
  const quiet=routine==='Still'
  const flick=routine==='Bat waggle'
  const shift=routine==='Rock back'
  const beat=seconds%3.55
  const gather=shift?amount*gesture(beat,.37,1.22,1.42,2.36):0
  const pulse=flick?amount*(gesture(beat,.13,.44,.48,.83)+gesture(beat,.82,1.13,1.17,1.56)):0
  if(quiet||flick||shift)return {
    breath:amount*sin(1.61*seconds),
    blink:amount*(blink(t,2.24)+blink(t,5.03)+blink(t,8.28)),
    sway:amount*(quiet?.09:.33)*sin(seconds*2.64)-1.14*gather+.24*pulse,
    waggle:amount*(quiet?.05:.35)*waggle-1.52*pulse+.59*gather,
    drop:.17*pulse,dip:.35*gather,tuck:.95*gather,rock:gather,
    glance:shift?.5*glance:0,eyes:shift?.55*eyes:0
  }
  return {
    breath:amount*sin(1.61*seconds+.22*sin(.77*seconds)),
    blink:amount*(blink(t,2.24)+blink(t,5.03)+blink(t,8.28)),
    sway:amount*(.54*sin(seconds*2.64)+.29*sin(seconds*1.38))+.52*drop-.8*rock,
    waggle:amount*waggle*(.7+.3*sin(seconds*2.46))*(1-.84*drop),
    drop,dip,tuck,rock,glance,eyes
  }
}

// Bring the joined hands closer to the chest to check the grip, then
// lean in to the catcher. Use a different cadence from the batter.
export function pitcherRoutine(seconds,amount){
  const t=seconds%10.7
  const check=gesture(t,3.16,3.54,3.79,4.22)*amount
  const glove=gesture(t,2.96,3.57,3.86,4.64)*amount
  const sign=gesture(t,.29,.96,1.48,2.34)*amount
  const nod=gesture(t,1.18,1.37,1.4,1.65)*amount
  const rock=gesture(t,6.4,7.21,7.56,8.76)*amount
  return {
    breath:amount*sin(1.83*seconds+.19*sin(.9*seconds)),
    blink:amount*(blink(t,.63)+blink(t,4.01)+blink(t,7.72)),
    sway:amount*(.56*sin(1.28*seconds)+.19*sin(2.12*seconds))-.89*rock,
    yaw:-5.4*check+2.1*rock,
    lift:-13*check-5.2*nod-1.6*sign,
    glove,sign,rock
  }
}
