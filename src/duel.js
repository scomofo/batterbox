// A simulated pitcher's game plan. Use only completed plays. A hidden pitch,
// its seed and its intended spot stay out of the preview and menu readouts.
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x))
const fast=new Set(['four-seam','two-seam','cutter','sinker'])
const soft=new Set(['changeup','circle-change','splitter','forkball','screwball','knuckleball','eephus'])
const family=id=>fast.has(id)?'hard':soft.has(id)?'soft':'breaking'

export function scouting(records,batter){
  // Twelve recent looks from this batter's side. A recent swing counts more
  // than an old one. Small samples regress toward a neutral approach.
  let pace=0,chase=0,watched=0,n=0,previous,first
  for(let i=records.length-1;i>=0&&n<12;i--){
    const {pitch,result}=records[i]
    if(pitch.batter!==batter)continue
    const weight=.9**n++
    if(!previous){previous=pitch.id;first=pitch.target}
    if(result.swung)pace+=weight*clamp(result.timingMs/55,-1,1)
    if(!result.inZone)chase+=weight*(result.swung?1:-.55)
    if(result.inZone&&!result.swung)watched+=weight
  }
  return {late:clamp(pace/3,-1,1),chase:clamp(chase/3,-1,1),watch:clamp(watched/4),previous,first}
}

// Count leverage, tunnelling off the last pitch and the hitter's decisions
// modify usage weights. Preserve even the rare pitches in an arsenal.
export function callPitch(repertoire,{balls,strikes},read,batter,hand,random=Math.random){
  const two=strikes===2, behind=balls>strikes, protect=balls===3
  const same=hand===batter
  const challenge=protect?1.25:behind?.9:two?-.77:.15
  const weights=repertoire.map(({id,weight=1})=>{
    const type=family(id),hard=type==='hard'
    let bias=hard?challenge+read.late*.95+read.watch*.35:-challenge*.5-read.late*.65
    if(!hard){
      const movesAway=(type==='breaking')===same
      bias+=(movesAway?.34:-.1)+read.chase*.48
      if(read.previous&&fast.has(read.previous))bias+=.28
    }
    if(read.previous===id)bias-=.5
    return weight*Math.exp(clamp(bias,-1.6,1.7))
  })
  let ticket=random()*weights.reduce((a,b)=>a+b,0)
  const index=weights.findIndex(w=>(ticket-=w)<0)
  const {id}=repertoire[index<0?weights.length-1:index]
  const hard=fast.has(id), high=id==='four-seam'
  const sign=batter==='R'?1:-1
  const waste=protect?.06:behind?.12:two?.52:.24
  const expand=random()<clamp(waste+read.chase*(protect?.04:.22)-read.watch*.15,.02,.76)
  const away=random()<(!hard?.72:read.first?.x*sign>4?.36:.55)
  const edge=sign*(away?1:-1)
  const jitter=r=>(random()+random()-1)*r
  let x=edge*(protect?3.3:6)+jitter(3.25)
  let y=(high?7:hard?-3:-8)*(protect?.55:1)+jitter(4.5)
  if(expand){
    if(hard&&!high||random()<.34)x=edge*(11+2.3*random())
    else y=(high?1:-1)*(14+2.4*random())
  }
  const reason=protect?'Three balls · challenge the zone':
    two&&read.chase>.3?'Two strikes · test the chase':
    read.late>.36&&hard?'Late swings · stay with velocity':
    read.late<-.36&&!hard?'Early swings · change speeds':
    two?'Two strikes · work the edges':
    behind?'Behind in the count · look for a strike':
    read.previous&&fast.has(read.previous)&&!hard?'Change speeds off the fastball':
    'Mix speeds and locations'
  return {id,target:{x,y},reason}
}

// These workload curves are training estimates, not medical limits. Start a
// fresh outing after a substitution only when the user explicitly rests him.
export function workload(role,count){
  const limit=role==='Reliever'?25:90
  const u=role==='Off'?0:clamp((count/limit-.27)/.88)
  const strain=u*u*(3-2*u)
  return {count,strain,energy:Math.round(100-80*strain)}
}

export function tiredPitch(options,load,random=Math.random){
  if(!load.strain)return options
  const {strain}=load
  const noise=()=>random()+random()+random()-1.5
  const mph=clamp(Math.round(options.mph-strain*(3.8+noise())),45,105)
  const rpm=Math.round(options.rpm*(1-strain*.047))
  const target={
    x:clamp(options.target.x+noise()*strain*7,-16,16),
    y:clamp(options.target.y+noise()*strain*8-strain*.65,-19,19)
  }
  return {...options,mph,rpm,target}
}
