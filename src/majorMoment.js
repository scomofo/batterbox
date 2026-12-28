import { gameSeven } from './gameSeven.js'
import { momentMix } from './momentMix.js'
import { Situation, situationPitch } from './situations.js'
import { evaluateSwing } from './physics.js'
import { boxPosition } from './box.js'
import { venueSettings, stances } from './presentation.js'
import { playerSettings } from './playerStyle.js'

export const gameSevenScenario={
  id:'game7',name:'World Series · Game 7',inning:10,away:4,home:4,outs:0,bases:[false,false,false],
  goal:'One run wins the Series for Toronto.'
}

// Batting sides in order from the ninth spot in Toronto's lineup.
// Extra innings in the postseason begin with the bases empty.
const sides='LRRRRLRLR'
const saveKey='batterbox.game7.v1'

function matches(row,state){
  return row&&row.outs===state.outs&&row.balls===state.balls&&row.strikes===state.strikes&&
    row.batter===state.batter&&state.home===4&&state.away===4&&!state.bases.some(Boolean)
}

export class MajorMoment extends Situation {
  constructor(settings){
    super(gameSevenScenario,{...venueSettings(settings,true),batter:sides[0]})
    this.state=this.initial={...this.initial,moment:'game7',hitter:1,batter:sides[0],source:'recorded'}
    // Use the same generic delivery rig between batters. No upcoming
    // pitch selection, location or velocity belongs in the idle view.
    this.preview={...this.preview,armSlot:20,stature:1,hand:'R'}
  }

  next(config=this.settings){
    if(this.done)return null
    const {source,batter}=this.state
    const row=source==='recorded'?gameSeven[this.records.length]:null
    const options=row?{savant:row.savant}:momentMix(this.state,this.records)
    const {boxIn,boxUp,windup,delivery}=config
    const pitch=situationPitch({...options,batter,boxIn,boxUp,windup,delivery})
    Object.assign(pitch,playerSettings(config))
    pitch.source=source
    if(row)pitch.playId=row.playId
    return pitch
  }

  plan(pitch,result){
    const play=super.plan(pitch,result)
    const {after}=play
    // A ball blocked with nobody on is not a wild pitch. Use the
    // hitter's own swing or take to determine the strike and the count.
    if(play.title==='Wild pitch'&&!play.moves.length){
      play.title=result.outcome
      play.detail='The catcher blocked the pitch in the dirt.'
    }
    if(result.bases===4){
      play.detail='Toronto wins the Series on a '+result.distance+' ft walk-off home run.'
    }
    if(after.status==='tied'&&result.catchTime!=null&&!play.before.bases.some(Boolean)){
      play.detail='The catch ends the 10th with the score tied 4–4.'
    }
    if(after.status==='live'){
      if(!after.strikes&&!after.balls){
        after.hitter++
        after.batter=sides[(after.hitter-1)%sides.length]
      }
      // Match the next pre-pitch state, not the historical swing.
      // Once a branch starts, a later matching count cannot rejoin it.
      if(!matches(gameSeven[this.records.length+1],after))after.source='simulated'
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
    target.setItem(saveKey,JSON.stringify(inputs))
    return true
  }catch{return false}
}

export function loadMoment(settings,storage){
  try{
    const inputs=JSON.parse((storage??globalThis.localStorage).getItem(saveKey))
    if(!Array.isArray(inputs)||!inputs.length)return null
    const attempt=new MajorMoment(settings)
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
