import { readHitter, exploit } from './scouting.js'
import { callPitch, scouting } from './duel.js'

// The fixture list specifies opponents independently of promotion. Pitchers have their own arm
// slot, speed band and secondary pitches. All clubs and players are fictional.
const clubs=[
  ['Rookie','Foxes','FOX'],
  ['Triple-A','Comets','COM'],
  ['Majors','Stars','STR'],
]
const opponents=[
  ['Hawks','HWK','Classic','R',55,84,'four-seam','changeup','slider','Look for the fastball. The changeup comes in 9 mph slower.'],
  ['Bears','BER','Canyon','L',46,86,'two-seam','curveball','changeup','Watch the lefty’s two-seamer run across the plate.'],
  ['Owls','OWL','Harbor','R',60,88,'four-seam','curveball','cutter','Stay back on the curve under the fastball.'],
  ['Tides','TID','Harbor','L',41,90,'sinker','slider','changeup','The sinker dives late. Let pitches below the knees go.'],
  ['Lynx','LYN','Classic','R',30,92,'cutter','sweeper','two-seam','Read the horizontal break before committing.'],
  ['Kings','KIN','Toronto','R',54,94,'four-seam','splitter','slider','Look high for heat. The splitter drops late.'],
  ['Wolves','WOL','Canyon','L',56,95,'four-seam','circle-change','curveball','Hold your weight back for the change of speed.'],
  ['Ravens','RAV','Harbor','R',36,96,'two-seam','slider','cutter','The slider and two-seamer break opposite ways.'],
  ['Blaze','BLZ','Toronto','R',49,98,'four-seam','splitter','sweeper','Protect the top rail against a 98 mph fastball.'],
]
export const schedule=opponents.map(([awayName,awayCode,park,hand,armSlot,speed,primary,second,third,scouting],i)=>{
  const [tier,homeName,homeCode]=clubs[Math.floor(i/3)]
  const lights=i%3===2||i===3?'Floodlights':'Sunset'
  const weather=i===4?'Mist':i===7?'Rain':'Clear'
  return {tier,homeName,homeCode,awayName,awayCode,park,hand,armSlot,speed,primary,second,third,
    scouting,lights,weather,game:i+1}
})

// Pitch selection, visitors and teammates each have independent streams.
// The opponent scores the same number of runs whether you hit or strike out.
function stream({season,game},offset){
  const opener=14562 // Fixed slate of close games in the opening season.
  let n=Math.imul(opener+(season-1)*schedule.length+game,0x9e3779b9)+Math.imul(offset,0x85ebca6b)
  n^=n>>>16
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}

const slower={cutter:4,slider:9,sweeper:13,curveball:14,changeup:9,'circle-change':10,splitter:8,'two-seam':2}

export function careerPitch(state,records,batter){
  const {game,hand,armSlot,speed,primary,second,third}=state.career
  const random=stream(state.career,100+records.length)
  const rookie=game<=3
  const mix=[{id:primary,weight:rookie?7:5},{id:second,weight:3},{id:third,weight:2}]
  const read=scouting(records,batter)
  let call=callPitch(mix,state,read,batter,hand,random)
  if(state.career.adaptive)call=exploit(call,readHitter(records,batter),state,stream(state.career,300+records.length))
  const {id,target}=call
  // Open the very first game with a hittable fastball. Thereafter the
  // pitcher adapts to the count and your actual decisions at the plate.
  if(!records.length&&game===1&&state.career.season===1){
    return {id:primary,mph:speed,hand,armSlot,target:{x:0,y:0},seed:random()}
  }
  if(rookie){
    target.x*=.86
    target.y*=.9
  }
  // The catcher's target isn't the actual crossing point. A small miss
  // is common, but even a pitcher behind in the count can miss by a foot.
  // Narrow the spread as the opposition's command improves.
  const angle=random()*2*Math.PI
  const radius=random()**1.5*(16-Math.floor((game-1)/3))
  target.x=Math.max(-18,Math.min(18,target.x+radius*Math.sin(angle)))
  target.y=Math.max(-21,Math.min(21,target.y+radius*Math.cos(angle)))
  const mph=speed-(id===primary?0:slower[id])
  return {id,hand,armSlot,mph:Math.round(10*(mph+random()-random()))/10,target,seed:random()}
}

// Compact simulation of the other hitters. A walk advances only forced
// runners. A two-out single or double can score an extra runner.
function bat(half,random,needed){
  const roll=random()
  if(roll<.665){
    half.outs++
    return
  }
  const bases=half.bases
  if(roll<.75){
    const empty=bases.indexOf(false)
    if(empty<0)half.runs++
    else bases[empty]=true
    return
  }
  const hit=roll<.905?1:roll<.958?2:roll<.965?3:4
  const advance=hit+Number(half.outs===2)
  const next=[false,false,false]
  for(let i=0;i<3;i++)if(bases[i]){
    if(i+advance>=3)half.runs++
    else next[i+hit]=true
  }
  if(hit===4)half.runs++
  else{
    next[hit-1]=true
    half.runs=Math.min(half.runs,needed)
  }
  half.bases=next
}

const empty=()=>[false,false,false]
function halfInning(state,kind){
  const {career,inning}=state
  const away=kind==='away'
  const finish=kind==='finish'
  const half={bases:finish?[...state.bases]:empty(),outs:finish?state.outs:0,runs:0}
  const random=stream(career,inning*4+Number(away)+2*Number(finish))
  const needed=!away&&inning===9?state.away-state.home+1:Infinity
  const before=kind==='before'
  // Give the hitter a chance to bat before a ninth-inning walk-off.
  const limit=before?Math.floor(random()*3):Infinity
  for(let i=0;i<limit&&half.outs<3&&half.runs<needed;i++){
    const previous=before&&inning===9?{...half,bases:[...half.bases]}:null
    bat(half,random,needed)
    if(previous&&half.runs>=needed)return previous
    if(kind==='eighth'&&state.home+half.runs>state.away)break
  }
  if(half.outs===3)half.bases=empty()
  return half
}

function top(state,inning){
  const start={...state,inning,balls:0,strikes:0,outs:0,bases:empty()}
  start.away+=halfInning(start,'away').runs
  return start
}
function bottom(state,kind){
  const {bases,outs,runs}=halfInning(state,kind)
  return {...state,home:state.home+runs,bases,outs}
}

export function firstAppearance(fixture,season){
  const start={away:0,home:0,career:{...fixture,season,pa:1},status:'live'}
  return bottom(top(start,1),'before')
}

// The third appearance is in the eighth if the home team holds or takes
// the lead. Otherwise bat in the ninth. A tie after nine stays a tie.
export function betweenInnings(after){
  if(after.status!=='live')return after
  const {pa}=after.career
  let state=bottom(after,'finish')
  if(pa===3){
    if(after.inning===8){
      state=top(state,9)
      if(state.away>=state.home)state=bottom(state,'finish')
    }
    state.status=state.home===state.away?'tied':state.home>state.away?'won':'lost'
    return state
  }
  state.career={...state.career,pa:pa+1}
  const next=pa===1?5:8
  for(let i=after.inning+1;i<next;i++)state=bottom(top(state,i),'finish')
  state=top(state,next)
  if(next===8&&state.home<=state.away){
    state=bottom(state,'eighth')
    if(state.outs<3)return state
    state=top(state,9)
  }
  return bottom(state,'before')
}
