import { weatherAt } from './weather.js'
import { readHitter, exploit } from './scouting.js'
import { PITCHES, RUBBER_TO_FRONT, makePitch } from './physics.js'
import { seasonByKey, tunnelStarts } from './seasons.js'
import { TRACKED } from './statcast.js'
import { MAJORS, AA, BP_COACH } from './roster.js'
import { callPitch, scouting, workload, tiredPitch } from './duel.js'
import { boxPosition, reachCenter } from './box.js'
import { graphicsModes, lightModes } from './renderQuality.js'
import { presentation } from './presentation.js'
import { playerDefaults,playerSettings } from './playerStyle.js'

export const defaults = {
  ...playerDefaults, commentary:false, announcements:true, crowd:true, broadcast:true,
  batter:'R', boxIn:0, boxUp:0, camera:'Plate', batMph:74, contactPhysics:false, speed:1, windup:1.6, auto:false, volume:80,
  screenWidth:60, eyeDistance:60, calibratedTrail:false, fadeGuides:true,
  graphics:'Auto', lights:'Sunset',
  park:'Classic', weather:'Clear', stance:'Balanced', replayCamera:'Broadcast',
  delivery:'Signature', variation:false, calling:'Mix', fatigue:'Off',
  zone:true, aim:true, trail:true, bat:true, gloves:true, tips:true, vibration:true, umpire:true, mode:'Simple',
}
export const heights = { Short:.92, Regular:1, Tall:1.10 }
export const profileSize=p=>p?.height?'Listed':p?.size||'Regular'
export const pitchNames = Object.fromEntries(PITCHES.map(p=>[p.id,p.name.replace(/\b\w/g, s=>s.toUpperCase())]))
pitchNames['four-seam']='4-Seam Fastball'
pitchNames['two-seam']='2-Seam Fastball'
export const locations = ['Center','In zone','Mixed','High','Low','Left edge','Right edge','High left','High right','Low left','Low right','Above zone','Below zone','Wide left','Wide right']
const fixedTargets = [[0,0], null, null, [0,9],[0,-9],[-7,0],[7,0],[-6,8],[6,8],[-6,-8],[6,-8],[0,16],[0,-16],[-13,0],[13,0]]
const between = n=>(Math.random()*2-1)*n

// The swing passes through its chosen point 120 ms after the trigger.
// In Simple mode the batter tracks the pitch up to a realistic reach limit.
export function barrel(pitch,mode,aim,path=0){
  const center=reachCenter(pitch)
  const target=pitch.contactPoint??pitch.target
  const reach=pitch.trainingReach??0
  if(mode==='Simple')return {
    x:Math.max(center-10-reach,Math.min(center+10+reach,target.x)),
    y:Math.max(-13-reach,Math.min(13+reach,target.y)), attack:8
  }
  const correct=(value,spot)=>value+Math.max(-reach,Math.min(reach,spot-value))
  return {x:Math.max(center-15,Math.min(center+15,correct(aim.x,target.x))),y:correct(aim.y,target.y),attack:Math.round(8+path*27)}
}

function location(index) {
  if (index === 1 || (index === 2 && Math.random()<.68)) return {x:between(8.5),y:between(12)}
  if (index === 2) {
    const edge = Math.random()>.5?1:-1
    return Math.random()>.5 ? {x:edge*(11+Math.random()*3),y:between(12)} : {x:between(8.5),y:edge*(14+Math.random()*3)}
  }
  const [x,y]=fixedTargets[index]||[0,0]
  return {x,y}
}

// Blind mode commits to a batch before the windup. Its next pitch never enters
// the pre-pitch UI. Sliders and preview analytics always use a manual selection.
export class Practice {
  constructor(){
    this.season=null
    this.fixed=null
    this.profile=null
    this.tracked=null
    this.blind=false
    this.hand='R'
    this.armSlot=55
    this.size='Regular'
    this.target=0
    this.id=PITCHES[0].id
    this.tuning={}
    this.sequence=[]
    this.settings={...defaults}
    this.extensions={}
    try {
      const saved=JSON.parse(localStorage.getItem('batterbox.options')||'{}')
      for (const key of Object.keys(defaults)){
        if (typeof saved[key]===typeof defaults[key]) this.settings[key]=saved[key]
      }
      // Earlier versions always saved a 6.4 ft camera default. Preserve
      // deliberate adjustments on Custom without overriding measured arms.
      if(!saved.extensions&&saved.extension!==6.4)this.extension=saved.extension
      for(const key of ['custom',BP_COACH.id,...MAJORS.map(p=>p.id),...AA.map(p=>p.id)]){
        const v=saved.extensions?.[key]
        if(Number.isFinite(v)&&v>=3&&v<=9)this.extensions[key]=v
      }
    } catch {}
    Object.assign(this.settings,boxPosition(this.settings),playerSettings(this.settings))
    if(!graphicsModes.includes(this.settings.graphics))this.settings.graphics=defaults.graphics
    if(!lightModes.includes(this.settings.lights))this.settings.lights=defaults.lights
    for(const [key,choices] of Object.entries(presentation)){
      if(!choices.includes(this.settings[key]))this.settings[key]=defaults[key]
    }
  }
  save(){
    try{localStorage.setItem('batterbox.options',JSON.stringify({...this.settings,extensions:this.extensions}))}catch{}
  }
  // Release depth belongs to the pitcher, independent of the camera.
  // Keep the original 54.5 ft flight for unmeasured practice pitchers.
  get defaultExtension(){return this.profile?.releaseFit?.extension??RUBBER_TO_FRONT-54.5}
  get extension(){return this.extensions[this.profile?.id??'custom']??this.defaultExtension}
  set extension(v){
    const key=this.profile?.id??'custom'
    if(v===this.defaultExtension)delete this.extensions[key]
    else if(Number.isFinite(v)&&v>=3&&v<=9)this.extensions[key]=v
  }
  useProfile(id,{blind=true}={}){
    this.season=this.fixed=this.preview=null
    this.tracked=null
    const profile=[BP_COACH,...MAJORS,...AA].find(p=>p.id===id)??null
    this.profile=profile
    this.hand=profile?.hand||'R'
    this.armSlot=profile?.armSlot??55
    this.size=profileSize(profile)
    this.id=profile?.pitches[0].id||PITCHES[0].id
    this.tuning={}
    this.blind=blind && !!profile && profile!==BP_COACH
    this.target=this.blind?2:0
    this.prepare()
  }
  useSeason(key,repeat=null){
    const season=seasonByKey(key)
    if(!season)return
    this.useProfile(null)
    this.season=season
    this.hand=season.hand
    this.id=repeat?.id??season.pitches[0].id
    this.fixed=repeat
    this.blind=!repeat
    this.settings.speed=1
    this.planSeason()
  }
  planSeason(start){
    // The idle pitcher and menus use a public sample, never the hidden row.
    const sample=this.fixed??this.repertoire.find(p=>p.id===this.id).sample
    this.preview=makePitch({savant:sample})
    this.armSlot=this.preview.armSlot
    this.sequence=[]
    if(!this.fixed)this.fillSeason(start)
  }
  fillSeason(start){
    const rows=this.blind?this.season.rows:this.repertoire.find(g=>g.id===this.id).rows
    const first=start??Math.floor(Math.random()*rows.length)
    this.sequence=Array.from({length:24},(_,i)=>({savant:rows[(first+i)%rows.length]}))
    this.nextIndex=(first+this.sequence.length)%rows.length
  }
  startTunnel(){
    const starts=tunnelStarts(this.season)
    if(!starts.length)return
    this.fixed=null
    this.blind=true
    this.planSeason(starts[Math.floor(Math.random()*starts.length)])
  }
  useTrack(key,calibrate=true){
    const pitch=TRACKED.find(row=>row.key===key)
    if(!pitch)return
    this.useProfile(null)
    this.tracked=pitch
    this.hand=pitch.hand
    this.armSlot=pitch.armSlot
    this.id=pitch.id
    if(calibrate){
      this.settings.camera='Calibrated'
      this.settings.speed=1
    }
  }
  pickPitch(id){
    if(!this.repertoire.some(p=>p.id===id)) return
    this.tracked=null
    this.id=id
    this.blind=false
    this.sequence=[]
    if(this.season){
      this.fixed=null
      this.planSeason()
    }
  }
  get repertoire(){return this.season?.pitches??this.profile?.pitches??PITCHES}
  get pitchOptions(){
    const option=this.preview??this.tracked??this.options(this.id)
    return this.settings.delivery==='Signature'?option:{...option,delivery:this.settings.delivery}
  }
  get simulated(){return !this.season&&!this.tracked&&this.profile!==BP_COACH}
  get adaptive(){return this.simulated&&this.blind&&this.settings.calling==='Adaptive'}
  get workloadKey(){return (this.profile?.id??'custom')+'-'+this.hand}
  load(session){
    return workload(this.settings.fatigue,session?.workload(this.workloadKey)??0)
  }
  options(id){
    if(this.season){
      // An unrepresented comparison pitch in the guide uses a preset.
      const preset=PITCHES.find(p=>p.id===id)
      return {...preset,hand:this.hand,armSlot:this.armSlot,stature:1}
    }
    const listed=this.size==='Listed'?this.profile:null
    const fit=listed?.releaseFit
    return {...PITCHES.find(p=>p.id===id),...this.repertoire.find(p=>p.id===id),
      ...(this.profile?.motion?{motion:this.profile.motion}:{}),
      extension:this.extension,
      ...(fit?{releaseFit:{...fit,slot:this.profile.armSlot}}:{}),
      ...this.tuning[id],armSlot:this.armSlot,hand:this.hand,stature:listed?listed.height/72:heights[this.size]}
  }
  prepare(){
    if(this.season)return
    this.sequence=[]
    if(!this.blind||this.adaptive)return
    const pitches=this.repertoire
    const total=pitches.reduce((sum,p)=>sum+(p.weight??1),0)
    for(let i=0;i<24;i++){
      let k=Math.random()*total
      const choice=pitches.find(p=> (k-=p.weight??1)<0) || pitches[0]
      this.sequence.push(this.plan(choice.id))
    }
  }
  toggleBlind(){
    this.tracked=null
    this.blind=!this.blind
    if(this.season){
      this.fixed=null
      this.planSeason()
      return
    }
    if(this.blind&&this.target===0&&this.profile!==BP_COACH) this.target=2
    this.prepare()
  }
  plan(id,spot){
    const options={...this.options(id),target:spot??location(this.target),seed:Math.random()}
    const scatter=this.profile?.scatter
    if(scatter){
      const drift=()=>between(scatter)+between(scatter)
      options.target.x=Math.max(-15,Math.min(15,options.target.x+drift()))
      options.target.y=Math.max(-18,Math.min(18,options.target.y+drift()))
      options.mph=Math.round(options.mph+between(2))
      options.rpm=Math.round(options.rpm*(1+between(.1)))
      options.axis+=Math.round(between(14))
    }
    return options
  }
  next(session){
    const {boxIn,boxUp,batter,delivery,variation,windup,fatigue}=this.settings
    const count=session?.count??{balls:0,strikes:0}
    let call=this.adaptive?callPitch(this.repertoire,count,scouting(session?.records??[],batter),batter,this.hand):null
    if(call&&this.target===2)call=exploit(call,readHitter(session?.records??[],batter),count)
    if(!call&&!this.season&&this.blind&&!this.sequence.length)this.prepare()
    // Choose the hitter's position when the delivery starts. Moving
    // between pitches must not change any preselected blind pitches.
    const options=call?this.plan(call.id,this.target===2?call.target:null):this.fixed?{savant:this.fixed}:
      this.tracked??(this.blind||this.season?this.sequence.shift():this.plan(this.id))
    if(this.season&&!this.fixed&&!this.sequence.length)this.fillSeason(this.nextIndex)
    const load=this.simulated&&this.blind&&fatigue!=='Off'?this.load(session):null
    const adjusted=load?tiredPitch(options,load):options
    const pitch=makePitch({...adjusted,boxIn,boxUp,batter,conditions:weatherAt(this.settings,session?.records?.length)})
    pitch.delivery=delivery
    pitch.windup=windup
    if(this.simulated){
      pitch.workloadKey=this.workloadKey
      if(call)pitch.callPlan={balls:count.balls,strikes:count.strikes,reason:call.reason,spot:this.target===2}
      if(load)pitch.work={role:fatigue,number:load.count+1,energy:load.energy,loss:options.mph-adjusted.mph}
      if(variation||load?.strain){
        // Independent of pitch type and location. Save the actual offsets
        // so even a recorded replay uses precisely the same gather.
        const drift=()=>variation?between(1):0
        const strain=load?.strain??0
        pitch.rhythm={tempo:drift()*.055+.035*strain,lift:drift()*1.6-2.8*strain,hands:drift()*1.2-1.5*strain}
      }
    }
    pitch.profile=this.season?this.season.name+' · '+this.season.year:
      this.tracked?'Statcast':this.profile?.name||'Custom'
    return pitch
  }
}
