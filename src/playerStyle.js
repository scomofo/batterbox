// One compact snapshot travels with a pitch and through the stride worker.
// The artwork is derived locally, so no color strings or meshes are trusted
// from a saved session and the replay does not need a player's current kit.
const tones={
  Bronze:'#ae6844', Fair:'#e6a784', Honey:'#d38d55', Umber:'#874932', Deep:'#613427'
}
const builds={Athletic:0,Lean:-.11,Power:.13}
const kits={
  Royal:   {helmet:'#132e5b',accent:'#20488e',strap:'#11254c',guard:'#213b70'},
  Crimson: {helmet:'#972330',accent:'#c53942',strap:'#621b2b',guard:'#9b2737'},
  Forest:  {helmet:'#145343',accent:'#1a8467',strap:'#0d392e',guard:'#186652'},
  Graphite:{helmet:'#262633',accent:'#545365',strap:'#1e1d2b',guard:'#363744'}
}
const finishes={
  Natural:{wood:'#e6a769',grain:[224,157,92]},
  Walnut: {wood:'#8c4e2c',grain:[136,72,38]},
  Ebony:  {wood:'#302935',grain:[40,34,42]},
  Cherry: {wood:'#a13c29',grain:[155,50,30]}
}
export const playerChoices={
  skinTone:Object.keys(tones),build:Object.keys(builds),routine:['Classic','Still','Bat waggle','Rock back'],
  gear:Object.keys(kits),batFinish:Object.keys(finishes),jerseyNumber:Array.from({length:100},(_,i)=>String(i))
}
// Earned styles are available to the career renderer and its replays.
// The regular locker retains its original list of choices.
kits.Lagoon={helmet:'#006361',accent:'#14c0ae',strap:'#043d48',guard:'#068c8d'}
kits.Midnight={helmet:'#181938',accent:'#e7ab3f',strap:'#3d3261',guard:'#bd8529'}
finishes.Gold={wood:'#ffc449',grain:[247,177,46]}
const keys=Object.keys(playerChoices)
export const playerDefaults=Object.fromEntries(keys.map(key=>[key,key==='jerseyNumber'?'24':playerChoices[key][0]]))
export function playerSettings(settings={}){
  const profile={}
  for(const key of keys){
    const value=settings?.[key]
    const allowed=key==='gear'?Object.hasOwn(kits,value):key==='batFinish'?Object.hasOwn(finishes,value):playerChoices[key].includes(value)
    profile[key]=typeof value==='string'&&allowed?value:playerDefaults[key]
  }
  return profile
}

export function samePlayer(a,b){
  return a===b||keys.every(k=>(a?.[k]??playerDefaults[k])===(b?.[k]??playerDefaults[k]))
}

const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
const bronze=rgb(tones.Bronze)
const complexion=Object.fromEntries(Object.entries(tones).map(([key,color])=>{
  const ratio=rgb(color).map((v,i)=>v/bronze[i])
  // The highlight stays closer to the light source than the midtones.
  const palette=new Map()
  function tint(hex){
    if(key==='Bronze')return hex
    if(!palette.has(hex)){
      palette.set(hex,'#'+rgb(hex).map((v,i)=>{
        const n=v*(1+(ratio[i]-1)*(1-.44*(v/255)**3))
        return Math.min(255,Math.round(n)).toString(16).padStart(2,'0')
      }).join(''))
    }
    return palette.get(hex)
  }
  const ramp=['#ffd092','#df9466','#ab6042','#884631','#532623','#311a1f'].map(tint)
  return [key,{color,ratio,tint,ramp}]
}))
// Reuse the current kit across all the vertex and canvas passes.
let last
export function playerStyle(settings={}){
  if(last&&samePlayer(last,settings))return last
  const profile=playerSettings(settings)
  last={...profile,mass:builds[profile.build],skin:complexion[profile.skinTone],
    kit:kits[profile.gear],finish:finishes[profile.batFinish]}
  return last
}
