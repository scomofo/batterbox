// This file runs both at the plate and on the scoring service. Only integer
// swing times cross the network. Pitch selection and outcomes stay here.
import { evaluateSwing, makePitch } from './physics.js'
import { SWING_LEAD } from './pitchTiming.js'
import { playerSettings } from './playerStyle.js'

export const pitchesPerRound=10
export const derbyPitches=12
export const titles={daily:'Daily challenge',derby:'Home Run Derby',arena:'Head-to-head',versus:'Pass and play'}
const limit=mode=>mode==='derby'?derbyPitches:pitchesPerRound
const rules={
  mode:'Simple',batter:'R',boxIn:0,boxUp:0,speed:1,camera:'Plate',windup:1.6,
  auto:false,zone:true,contactPhysics:false,delivery:'Signature',
}

function drawSequence(seed,derby){
  // Every deck has eight strikes and two chase pitches. Shuffle each
  // half separately so one chase lands in the first five and one in the last.
  let state=17
  for(const ch of seed)state=Math.imul(state,31)+ch.charCodeAt(0)|0
  const draw=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0
    return state/4294967296
  }
  const between=(lo,hi)=>lo+Math.floor(draw()*(hi-lo+1))
  if(derby)return Array.from({length:derbyPitches},()=>({
    id:'four-seam',mph:between(84,88),target:{x:between(-4,4),y:between(-2,5)},seed:draw()
  }))
  const pitches=[]
  for(let set=0;set<2;set++){
    const cards=[
      ['four-seam',between(94,98)],['two-seam',between(91,95)],
      [set?'curveball':'changeup',between(79,84)],['cutter',between(88,92)],
      ['slider',between(83,88),true]
    ]
    while(cards.length){
      const [id,mph,chase]=cards.splice(between(0,cards.length-1),1)[0]
      const target=chase?(draw()<.5?{x:between(4,9),y:-18}:{x:16,y:between(-9,0)})
        :{x:between(-8,8),y:between(-11,11)}
      pitches.push({id,mph,target,seed:draw()})
    }
  }
  return pitches
}

function score(before,result){
  const a=before.arcade
  const derby=a.mode==='derby'
  const hr=result.bases===4
  const take=!result.swung&&!result.inZone
  const points=derby?Number(hr):result.hit?result.bases*100:take?25:result.fair?10:0
  const arc={...a,played:a.played+1,points:a.points+points,
    hits:a.hits+Number(result.hit),homers:a.homers+Number(hr),
    best:hr?Math.max(a.best,Math.round(result.distance)):a.best}
  const after={...before,status:arc.played===a.total?'final':'live',arcade:arc}
  const title=take?'Good take':result.outcome
  const detail=result.contact?
    [result.exitMph+' mph off the bat',result.launchAngle+'°',hr?result.distance+' ft':''].filter(Boolean).join(' · '):
    result.description
  return {before,after,title,detail,points,runs:0,moves:[],throws:result.outfield?.throws??[],endTime:0}
}

export class ArcadeRound {
  constructor(mode,seed,settings={},target=null){
    this.mode=mode
    this.seed=seed
    this.name=titles[mode]
    this.scenario={id:mode,name:this.name,goal:mode==='derby'?'Clear the wall on twelve batting practice fastballs.':
      'Earn 100 points per base. Take a ball for 25.'}
    this.settings={...settings,...rules,weather:settings.weather==='Live'?'Clear':settings.weather,batMph:mode==='derby'?90:80}
    this.sequence=drawSequence(seed,mode==='derby')
    this.records=[]
    this.inputs=[]
    this.initial=this.state={inning:1,home:0,away:0,outs:0,bases:[false,false,false],balls:0,strikes:0,
      status:'live',arcade:{mode,total:limit(mode),played:0,points:0,hits:0,homers:0,best:0,target}}
    this.preview=makePitch({seed:.5})
  }

  get done(){return this.state.status!=='live'}

  next(){
    if(this.done)return null
    const {windup,delivery,batter,mode,camera,stance}=this.settings
    const pitch=makePitch({...this.sequence[this.inputs.length],windup,delivery,batter,contactModel:6})
    return Object.assign(pitch,{mode,camera,stance},playerSettings(this.settings))
  }

  plan(pitch,result){
    return score(this.state,result)
  }

  commit(pitch,result,swing,play){
    if(this.done||play.before!==this.state)return
    const record=JSON.parse(JSON.stringify({pitch,result,swing,play}))
    this.inputs.push(swing?Math.round(1000*(swing.time-SWING_LEAD)):null)
    this.state=play.after
    this.records.push(record)
    return record
  }

  // Restore from inputs instead of trusting saved hit metrics or field state.
  // Same aim limits and attack angle as barrel() in Simple mode at neutral depth.
  restore(inputs){
    if(!Array.isArray(inputs)||this.inputs.length+inputs.length>this.sequence.length)throw new RangeError('Invalid round length')
    for(const ms of inputs){
      if(ms!==null&&(!Number.isInteger(ms)||ms<0||ms>600))throw new RangeError('Invalid swing time')
      const pitch=this.next()
      const {x,y}=pitch.target
      const swing=ms===null||ms/1000>pitch.duration+.04?null:{
        time:ms/1000+SWING_LEAD,triggerMs:ms,batter:'R',batMph:this.settings.batMph,
        x:Math.max(-10,Math.min(10,x)),y:Math.max(-13,Math.min(13,y)),attack:8
      }
      const result=evaluateSwing(pitch,swing)
      this.commit(pitch,result,swing,this.plan(pitch,result))
    }
    return this
  }
}

export function verifyArcade(mode,seed,inputs){
  if(!['daily','arena'].includes(mode)||typeof seed!=='string'||!seed||seed.length>16||
      !Array.isArray(inputs)||inputs.length!==pitchesPerRound)throw new RangeError('Invalid round')
  const {points,homers,hits,best}=new ArcadeRound(mode,seed).restore(inputs).state.arcade
  return {points,homers,hits,best}
}
