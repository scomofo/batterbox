import { texas2023, la2018 } from './extraInnings.js'
import { gameSeven } from './gameSeven.js'
import { la2024, tampa2020 } from './seriesPitches.js'
import { momentById } from './momentCatalog.js'
import { momentMix, momentRig } from './momentMix.js'
import { Situation, situationPitch } from './situations.js'
import { evaluateSwing } from './physics.js'
import { boxPosition } from './box.js'
import { stances } from './presentation.js'
import { playerSettings } from './playerStyle.js'

export const gameSevenScenario=momentById('game7')
const saveKey=id=>'batterbox.'+id+'.v1'

// MLB game 67998 has the calls but no pitch tracking. Simulate the
// deliveries up to the 2–2 pitch while the actual count still matches.
// No pitch in this sequence is labeled recorded.
const toronto1993=[
  [0,0,'four-seam',94, 14,4],
  [1,0,'slider',85,-5,-16],
  [2,0,'four-seam',95,2,7],
  [2,1,'slider',86,-8,-13],
  [2,2,'slider',88,-9,-8,{axis:55,efficiency:.56}],
].map(([balls,strikes,id,mph,x,y,spin],i)=>({
  balls,strikes,outs:1,batter:'R',
  simulated:{id,mph,target:{x,y},seed:(i+1)/7,extension:6.2,...momentRig('toronto1993'),...spin},
}))
// 2011 has PITCHf/x speeds and plate coordinates, but no measured release
// extension or spin. Simulate the path to those spots with a generic arm.
const stl2011=[
  [0,0,'four-seam',94.5,-.76,4.422],[1,0,'slider',84.3,1.12,.868],
  [2,0,'slider',82.8,.472,3.489],[3,0,'four-seam',95.5,-.152,3.44],
  [3,1,'four-seam',95.1,-.061,2.674],[3,2,'changeup',89.7,-.474,2.449],
].map(([balls,strikes,id,mph,x,z],i)=>({
  balls,strikes,outs:0,batter:'R',
  simulated:{id,mph,target:{x:x*12,y:z*12-30},seed:(i+1)/8,...momentRig('stl2011')},
}))
const az2001=[[-6,3],[3,8]].map(([x,y],strikes)=>({
  balls:0,strikes,outs:1,batter:'L',
  simulated:{id:'cutter',mph:94-strikes,target:{x,y},seed:.29+strikes*.38,...momentRig('az2001')},
}))
const sequences={game7:gameSeven,la2024,texas2023,tampa2020,la2018,stl2011,az2001,toronto1993}

function matches(row,state,initial){
  return row&&row.outs===state.outs&&row.balls===state.balls&&row.strikes===state.strikes&&
    row.batter===state.batter&&state.home===initial.home&&state.away===initial.away&&
    state.bases.every((on,i)=>on===initial.bases[i])
}

export class MajorMoment extends Situation {
  constructor(settings,id='game7'){
    const scenario=momentById(id)
    if(!scenario)throw new RangeError('Unknown moment')
    const {park,batter,tracked}=scenario
    super(scenario,{...settings,park,batter,lights:'Floodlights',weather:'Clear'})
    this.state=this.initial={...this.initial,moment:id,hitter:1,batter,
      onSequence:true,source:tracked?'recorded':'simulated'}
    // Use the same generic delivery rig between batters. No upcoming
    // pitch selection, location or velocity belongs in the idle view.
    this.preview=situationPitch({...momentRig(id),seed:.5})
  }

  next(config=this.settings){
    if(this.done)return null
    const {source,batter,onSequence,moment}=this.state
    const row=onSequence?sequences[moment][this.records.length]:null
    const options=row?row.simulated??{savant:row.savant}:momentMix(this.state,this.records)
    const {boxIn,boxUp,windup,delivery}=config
    const pitch=situationPitch({...options,batter,boxIn,boxUp,windup,delivery})
    Object.assign(pitch,playerSettings(config))
    pitch.source=source
    if(row?.playId)pitch.playId=row.playId
    return pitch
  }

  plan(pitch,result){
    const play=super.plan(pitch,result)
    const {after}=play
    const {id,sides,homeName,clincher,game}=this.scenario
    // A ball blocked with nobody on is not a wild pitch. Use the
    // hitter's own swing or take to determine the strike and the count.
    if(play.title==='Wild pitch'&&!play.moves.length){
      play.title=result.outcome
      play.detail='The catcher blocked the pitch in the dirt.'
    }
    if(result.bases===4&&after.status==='won'){
      const prize=clincher?'the Series':'Game '+game
      const hit=play.runs===4?'grand slam':'home run'
      play.detail=homeName+' wins '+prize+' on a '+result.distance+' ft walk-off '+hit+'.'
    }
    if(after.status==='tied'&&result.catchTime!=null&&!play.before.bases.some(Boolean)){
      play.detail='The catch ends the '+after.inning+'th with the score tied '+after.home+'–'+after.away+'.'
    }
    if(after.status==='live'){
      if(!after.strikes&&!after.balls){
        after.hitter++
        after.batter=sides[(after.hitter-1)%sides.length]
      }
      // Match the next pre-pitch state, not the historical swing.
      // Once a branch starts, a later matching count cannot rejoin it.
      if(!matches(sequences[id][this.records.length+1],after,this.initial)){
        after.onSequence=false
        after.source='simulated'
      }
    }
    return play
  }

  commit(...args){
    const record=super.commit(...args)
    if(record)this.settings.batter=this.state.batter
    return record
  }
}

// Save the most recent attempt separately from batting practice. The
// versioned input log includes the 3D collision, so a reload can restore
// the pitch log without a second physical sweep or a network request.
export function saveMoment(attempt,storage){
  try{
    const inputs=attempt.records.map(({pitch,swing})=>({
      ...boxPosition(pitch),mode:pitch.mode,camera:pitch.camera,windup:pitch.windup,stance:pitch.stance,
      ...playerSettings(pitch),delivery:pitch.delivery,display:pitch.display,source:pitch.source,swing,
    }))
    const target=storage??globalThis.localStorage
    target.setItem(saveKey(attempt.scenario.id),JSON.stringify(inputs))
    return true
  }catch{return false}
}

export function loadMoment(settings,storage,id='game7'){
  try{
    if(!momentById(id))return null
    const inputs=JSON.parse((storage??globalThis.localStorage).getItem(saveKey(id)))
    if(!Array.isArray(inputs)||!inputs.length)return null
    const attempt=new MajorMoment(settings,id)
    for(const input of inputs){
      if(attempt.done||input.source!==attempt.state.source)return null
      const {mode,camera,windup,delivery,display,swing}=input
      if(swing!=null&&!Number.isFinite(swing.time))return null
      const pitch=attempt.next({...boxPosition(input),...playerSettings(input),windup,delivery})
      if(stances.includes(input.stance))pitch.stance=input.stance
      Object.assign(pitch,{mode,camera,display})
      if(swing?.impact)pitch.hitTime=swing.impact.time
      const result=evaluateSwing(pitch,swing)
      attempt.commit(pitch,result,swing,attempt.plan(pitch,result))
    }
    return attempt
  }catch{return null}
}
