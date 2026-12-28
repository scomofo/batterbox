import { callPitch, scouting } from './duel.js'

// Game 813024, visiting reliever, innings 9–11. Use aggregate usage and
// ranges from MLB playByPlay, never the order or locations of later pitches.
// Angle and efficiency tune the game's lift model to the mean movement.
const repertoire=[
  {id:'splitter',weight:19,mph:[90.4,93.1],rpm:[1133,1540],extension:[6.26,6.66],angle:-74,efficiency:.78},
  {id:'four-seam',weight:5,mph:[96.2,97.3],rpm:[2209,2377],extension:[6.27,6.53],angle:-20,efficiency:1},
  {id:'cutter',weight:5,mph:[90.7,92.8],rpm:[2446,2689],extension:[6.31,6.48],angle:42,efficiency:.38},
  {id:'curveball',weight:4,mph:[76.7,80.3],rpm:[2829,2970],extension:[6.26,6.45],angle:136,efficiency:.90},
  {id:'sinker',weight:1,mph:[95.6,95.6],rpm:[2250,2250],extension:[6.274,6.274],angle:-57,efficiency:1},
]

export function momentMix(state,records){
  // Recreate the stream from the completed state on every call. A dropped
  // frame, an interrupted delivery or a replay cannot advance the sequence.
  const occupied=state.bases.reduce((mask,on)=>2*mask+Number(on),0)
  const turn=8*(3*records.length+state.outs)+occupied
  let seed=813024+Math.imul(turn,2654435761)
  seed^=seed>>>16
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  const read=scouting(records,state.batter)
  const {id,target}=callPitch(repertoire,state,read,state.batter,'R',random)
  const pitch=repertoire.find(p=>p.id===id)
  const sample=([lo,hi])=>lo+(hi-lo)*(random()+random())/2
  const armSlot=20
  return {
    id,target,hand:'R',armSlot,stature:1,seed:random(),
    releaseFit:{slot:armSlot,lateral:24.05,height:62.57,rubber:0},
    mph:Math.round(sample(pitch.mph)*10)/10,rpm:Math.round(sample(pitch.rpm)),
    extension:sample(pitch.extension),efficiency:pitch.efficiency,
    axis:pitch.angle+55-armSlot+(random()-random())*8,
  }
}
