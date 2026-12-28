import { swingTiming } from './pitchTiming.js'

// Use the player's input clock, as in Pitch review. Swing timing falls
// back to the simulated swing when there's no saved trigger. We can't
// recover a real start from a legacy swing during the variable windup.
function timingError(record){
  const {start,target}=swingTiming(record)
  if(start==null||!Number.isFinite(target))return null
  return Math.round(start-target)||0
}

function medianError(rows){
  const errors=rows.filter(r=>r.ms!=null).map(r=>Math.abs(r.ms)).sort((a,b)=>a-b)
  if(!errors.length)return null
  const middle=Math.floor(errors.length/2)
  return errors.length%2?errors[middle]:(errors[middle-1]+errors[middle])/2
}

// Both Standard and 3D save the committed sweet spot aim in world inches.
// Compare it to the ball at the chosen batting depth, independently of
// timing or where a swept collision first touched the wood. Reach limits
// and handedness have already been applied. Positive is right and up.
const offset=(aim,ball)=>Number.isFinite(aim)&&Number.isFinite(ball)?aim-ball:null

export function calculateDrill(records){
  const rows=[]
  for(const record of records){
    const {pitch,swing,result}=record
    if(!swing||!result.swung)continue
    const ball=pitch.contactPoint??pitch.target
    rows.push({
      ms:timingError(record),
      dx:offset(swing.x,ball?.x),dy:offset(swing.y,ball?.y),
      contact:result.contact,outcome:result.outcome,
    })
  }
  const contacts=rows.filter(row=>row.contact).length
  return {
    rows,
    contactPct:rows.length?Math.round(contacts*100/rows.length):null,
    medianMs:medianError(rows),
    followupMedianMs:medianError(rows.slice(1)),
  }
}
