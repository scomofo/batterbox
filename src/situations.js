import { makePitch, BALL_RADIUS, ZONE_HEIGHT } from './physics.js'
import { G } from './aero.js'
import { scorePlay } from './situationScore.js'

// A separate, repeatable sequence leaves the player's practice queue intact.
// Each line is pitch type, release speed and plate location in inches.
const heater=['four-seam',95,0,0]
const chase=['slider',86,11,-12]
const dirt=['splitter',88,6,-31]
const mix=[
  ['cutter',91,-4,6],['slider',85,8,-10],['four-seam',96,1,16],
  ['changeup',84,-6,-9],chase,heater,['two-seam',94,-9,-4],
  ['slider',87,6,-17],['four-seam',96,5,8],dirt,['cutter',92,-5,2],
]

export const situations=[
  {id:'walkoff',name:'Bring him home',away:3,home:3,outs:1,bases:[false,false,true],
    goal:'Score from third. A deep fly can win it.',pitches:[heater,chase,['changeup',85,-5,-7]]},
  {id:'corners',name:'Beat the double play',away:4,home:3,outs:1,bases:[true,false,true],
    goal:'Tie it from third, then bring the winning run around from first.',pitches:[heater,['four-seam',97,4,8],chase]},
  {id:'loaded',name:'Full count',away:5,home:4,outs:2,bases:[true,true,true],balls:3,strikes:2,
    goal:'A walk ties it. A hit can win it. One out ends the game.',pitches:[chase,heater,['cutter',92,1,7]]},
  {id:'dirt',name:'Read the bounce',away:2,home:2,outs:1,bases:[false,true,false],
    goal:'Watch the low pitch. Get the runner from second to home.',pitches:[dirt,heater,['slider',87,4,-8]]},
]

export function openingState(scenario){
  const {home,away,bases,outs,balls=0,strikes=0}=scenario
  return {inning:scenario.inning??9,home,away,bases:[...bases],outs,balls,strikes,status:'live'}
}

// Detect the first touch using the bottom of the ball. Retain the fitted
// incoming path up to the dirt and show the short hop into the backstop.
export function situationPitch(options){
  const pitch=makePitch(options)
  const incoming=pitch.position
  const ground=BALL_RADIUS-ZONE_HEIGHT
  if(incoming(pitch.catchTime).y>ground)return pitch
  let lo=0,hi=pitch.catchTime
  for(let i=0;i<32;i++){
    const t=(lo+hi)/2
    if(incoming(t).y>ground)lo=t
    else hi=t
  }
  const up=.36*(incoming(hi-.001).y-ground)/.001
  pitch.dirtTime=hi
  pitch.position=t=>{
    const p=incoming(t),dt=t-hi
    return dt<=0?p:{...p,y:ground+Math.max(0,dt*(up-6*G*dt))}
  }
  return pitch
}

export class Situation {
  constructor(scenario,settings){
    this.scenario=scenario
    this.name=scenario.name
    this.initial=openingState(scenario)
    this.state=this.initial
    this.records=[]
    this.settings={...settings,auto:false}
    this.preview=makePitch({seed:.5})
  }

  get done(){return this.state.status!=='live'}

  next(){
    if(this.done)return null
    const index=this.records.length
    const {pitches}=this.scenario
    const [id,mph,x,y]=pitches[index]??mix[(index-pitches.length)%mix.length]
    const {batter,boxIn,boxUp,windup,delivery}=this.settings
    const pitch=situationPitch({id,mph,target:{x,y},seed:((index+3)*137%997)/997,
      batter,boxIn,boxUp,windup,delivery})
    pitch.profile='Closer'
    return pitch
  }

  // Resolve once at contact. Commit once after the last runner or on
  // an interruption. Replays read this play without rescoring anything.
  plan(pitch,result){
    return scorePlay(this.state,pitch,result)
  }

  commit(pitch,result,swing,play){
    if(this.done||play.before!==this.state)return
    const record=JSON.parse(JSON.stringify({pitch,result,swing,play}))
    this.state=play.after
    this.records.push(record)
    return record
  }
}
