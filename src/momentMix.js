import { callPitch, scouting } from './duel.js'
import { momentById } from './momentCatalog.js'

// Game 813024, visiting reliever, innings 9–11. Use aggregate usage and
// ranges from MLB playByPlay, never the order or locations of later pitches.
// Angle and efficiency tune the game's lift model to the mean movement.
const gameSevenMix=[
  {id:'splitter',weight:19,mph:[90.4,93.1],rpm:[1133,1540],extension:[6.26,6.66],angle:-74,efficiency:.78},
  {id:'four-seam',weight:5,mph:[96.2,97.3],rpm:[2209,2377],extension:[6.27,6.53],angle:-20,efficiency:1},
  {id:'cutter',weight:5,mph:[90.7,92.8],rpm:[2446,2689],extension:[6.31,6.48],angle:42,efficiency:.38},
  {id:'curveball',weight:4,mph:[76.7,80.3],rpm:[2829,2970],extension:[6.26,6.45],angle:136,efficiency:.90},
  {id:'sinker',weight:1,mph:[95.6,95.6],rpm:[2250,2250],extension:[6.274,6.274],angle:-57,efficiency:1},
]

// Unrecorded branches use plausible repertoires for each matchup. The
// historical measurements themselves are only in the tracked pitch rows.
const profiles={
  game7:{slot:20,lateral:24.05,height:62.57,mix:gameSevenMix},
  la2024:{slot:65,lateral:6,height:69.3,mix:[
    {id:'four-seam',weight:5,mph:[91,94],rpm:[2270,2440],extension:[5.7,6.2],angle:-12,efficiency:1},
    {id:'cutter',weight:4,mph:[85,89],rpm:[2210,2520],extension:[5.7,6.2],angle:40,efficiency:.54},
    {id:'sweeper',weight:2,mph:[77,81],rpm:[2330,2610],extension:[5.5,6],angle:91,efficiency:.68},
  ]},
  tampa2020:{slot:50,lateral:22,height:75.5,mix:[
    {id:'cutter',weight:7,mph:[89,94],rpm:[2410,2600],extension:[6.6,7.8],angle:34,efficiency:.78},
    {id:'slider',weight:2,mph:[81,85],rpm:[2310,2550],extension:[6.6,7.7],angle:118,efficiency:.5},
    {id:'sinker',weight:1,mph:[92,95],rpm:[2170,2350],extension:[6.7,7.6],angle:-27,efficiency:.96},
  ]},
  toronto1993:{slot:32,lateral:25,height:65,mix:[
    {id:'four-seam',weight:6,mph:[92,97],rpm:[2150,2410],extension:[5.8,6.6],angle:-18,efficiency:.96},
    {id:'slider',weight:4,mph:[83,88],rpm:[2230,2570],extension:[5.8,6.5],angle:111,efficiency:.44},
  ]},
}

export function momentRig(id){
  const {slot,lateral,height}=profiles[id]
  return {hand:momentById(id).hand,armSlot:slot,stature:1,
    releaseFit:{slot,lateral,height,rubber:0}}
}

export function momentMix(state,records){
  // Recreate the stream from the completed state on every call. A dropped
  // frame, an interrupted delivery or a replay cannot advance the sequence.
  const occupied=state.bases.reduce((mask,on)=>2*mask+Number(on),0)
  const turn=8*(3*records.length+state.outs)+occupied
  const moment=state.moment??'game7'
  const {hand,gamePk}=momentById(moment)
  const {slot:armSlot,mix:repertoire}=profiles[moment]
  let seed=gamePk+Math.imul(turn,2654435761)
  seed^=seed>>>16
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32)
  const read=scouting(records,state.batter)
  const {id,target}=callPitch(repertoire,state,read,state.batter,hand,random)
  const pitch=repertoire.find(p=>p.id===id)
  const sample=([lo,hi])=>lo+(hi-lo)*(random()+random())/2
  return {
    id,target,...momentRig(moment),seed:random(),
    mph:Math.round(sample(pitch.mph)*10)/10,rpm:Math.round(sample(pitch.rpm)),
    extension:sample(pitch.extension),efficiency:pitch.efficiency,
    axis:pitch.angle+55-armSlot+(random()-random())*8,
  }
}
