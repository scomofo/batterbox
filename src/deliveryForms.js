// Alternate entries on the same pitcher. Work on the input to the joint
// solver, never interpolate rendered arms or feet between two poses.
// All times are relative to release, all lengths on the 72-inch rig.
const ease=v=>v<=0?0:v>=1?1:v*v*(3-2*v)
const ramp=(t,a,b)=>ease((t-a)/(b-a))
const mix=(a,b,u)=>a+(b-a)*u
function blend(values,goals,u){
  for(let i=0;i<goals.length;i++)values[i]=mix(values[i],goals[i],u)
}

function openingFor(style,form){
  if(form==='Stretch')return stretch
  // A full filmed rocker already supplies the best windup. Pitchers
  // filmed from the set get a rocker before their usual leg lift.
  if(form==='Windup'&&(style.body[0][4]>45||style.body[0][0]>=-1.1))return rocker
  return null
}
export function openingTime(style,form){
  const entry=openingFor(style,form)
  if(entry===stretch)return Math.min(-1.15,style.split[0]-.61)
  if(entry===rocker)return Math.min(-1.83,style.kneeLift[0]-.79)
  return style.body[0][0]
}

function stretch(t,style,body,lead,drive,glove,lift){
  const split=style.split[0]
  const go=Math.min(-.74,split-.27)
  const peak=go+.205
  const back=t>0
  const set=back?ramp(t,1.28,1.50):1-ramp(t,go,split)
  const leg=back?ramp(t,1.33,1.49):1-ramp(t,peak,-.265)
  // A fixed pivot across the rubber and a quiet chest-high set.
  const pin=style.push[0][1]
  const up=back?0:ramp(t,go,peak)
  const pivot=back?ramp(t,1.21,1.36):1-ramp(t,split,-.27)
  blend(drive,[pin,3,0,-83,0],pivot)
  blend(body,[pin+1-1.7*up,35.7+.8*up,7-2*up,78+12*up,80+16*up,4-3*up,-2],set)
  blend(glove,[-13-2*up,-5+3*up,6+4*up,-.9,.55,.22],set)
  // Lift straight off the ground out of the hold. The foot goes
  // down the slope without rising back into a full windup kick.
  const extend=back?0:ramp(t,peak,-.26)
  const tuck=back?0:up
  blend(lead,[pin+4-14*tuck+5*extend,1.88+14*tuck-9*extend,
    16-2*tuck+14*extend,-73+12*extend,13*tuck-18*extend],leg)
  if(!back){
    const high=Math.max(0,lead[1]-15)
    lead[1]-=.75*high*high/(high+4)*ramp(t,-.255,-.39)
    blend(lift,[go,peak],leg)
  }else{
    // Move the foot while it is off the dirt on the last return step.
    lead[1]+=Math.sin(Math.PI*leg)*Math.min(4,Math.abs(style.stride[0][1]-pin)+2)
  }
  return set
}

function rocker(t,style,body,lead,drive,glove){
  const back=t>0
  const go=style.kneeLift[0]
  const pin=style.push[0][1]
  const set=back?ramp(t,1.28,1.50):1-ramp(t,go-.09,go+.19)
  const step=back?0:ramp(t,go-.69,go-.39)
  const turn=back?0:ramp(t,go-.40,go+.02)
  const raise=back?0:ramp(t,go-.68,go-.29)*(1-ramp(t,go-.22,go+.1))
  const front=back?ramp(t,1.33,1.49):1-ramp(t,go-.075,go+.20)
  const pivot=back?ramp(t,1.21,1.36):1-ramp(t,go-.31,go)
  // The short step back takes the weight while the rear foot turns.
  blend(body,[pin+6+1.2*step-6*turn,35.8+step,2-5*step+6*turn,
    14+51*turn,17+52*turn,5-4*step,0],set)
  blend(drive,[pin,3,0,-13-70*turn,0],pivot)
  blend(lead,[pin+12+2*step,2.8+.6*step+4*Math.sin(Math.PI*step),
    3-8*step,7-18*step,8*Math.sin(Math.PI*step)],front)
  if(back)lead[1]+=4*Math.sin(Math.PI*front)
  blend(glove,[-4-3*turn,-5+22*raise,14-4*raise,-.4,.94,.2-.58*raise],set)
  return set
}

export function openingPose(style,t,form,rhythm,channels){
  const entry=openingFor(style,form)
  if((!entry&&!rhythm)||(t>=-.24&&t<=1.2))return null
  const body=channels(style.body,t),lead=channels(style.stride,t)
  const drive=channels(style.push,t),glove=channels(style.fielding,t)
  const lift=style.kneeLift.slice()
  const set=entry?entry(t,style,body,lead,drive,glove,lift):0
  if(rhythm&&t<-.24){
    const airborne=ramp(lead[1],5,14)
    const weight=airborne*ramp(t,-.24,-.48)
    lead[1]+=weight*rhythm.lift
    glove[1]+=weight*rhythm.hands*ramp(t,style.split[0],style.split[0]-.11)
  }
  return {body,lead,drive,glove,lift,set,reset:entry&&t>1.2,
    compact:entry===stretch?ramp(t,-.255,-.4):0,start:openingTime(style,form)}
}
