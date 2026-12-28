// Find a repeatable weakness in one half of the plate, relative to the
// hitter. A base hit in the same area cancels two misses. Old reads expire.
const lanes=['low','high','inside','away']
export function readHitter(records,batter){
  const chart=lanes.map(lane=>({lane,miss:0,chase:0,take:0,hit:0}))
  let looks=0
  for(let i=records.length-1;i>=0&&looks<24;i--){
    const {pitch,result}=records[i]
    if(pitch.batter!==batter||!pitch.target)continue
    looks++
    const {x,y}=pitch.target
    if(Math.abs(x)<3&&Math.abs(y)<4)continue
    const row=chart[Math.abs(y)>1.35*Math.abs(x)?(y<0?0:1):(x*(batter==='R'?1:-1)<0?2:3)]
    if(result.hit)row.hit++
    else if(result.swung&&!result.inZone)row.chase++
    else if(result.swung&&!result.contact)row.miss++
    else if(!result.swung&&result.inZone)row.take++
  }
  const score=r=>r.chase+r.miss+r.take*.75-2*r.hit
  const row=chart.sort((a,b)=>score(b)-score(a))[0]
  const strength=score(row)
  if(strength<2)return {looks,label:'No clear pattern yet'}
  const kind=row.chase>=2?'chase':row.miss>=row.take?'miss':'take'
  const count=row[kind]===1?{chase:'chase',miss:'miss',take:'called strike'}[kind]:
    {chase:'chases',miss:'misses',take:'called strikes'}[kind]
  return {looks,batter,lane:row.lane,kind,strength,label:row.lane.toUpperCase()+' · '+row[kind]+' '+count}
}

export function exploit(options,report,state,random=Math.random){
  if(!report.lane||random()>Math.min(.8,.28+.1*report.strength))return options
  const {lane,kind,batter}=report
  const expand=kind==='chase'&&state.strikes===2&&state.balls<3
  const sign=batter==='R'?1:-1
  const x=(expand?12:6.6)*sign,y=expand?15:9.3
  const target={...options.target}
  if(lane==='low'||lane==='high'){
    target.x=Math.max(-7,Math.min(7,target.x))
    target.y=(lane==='low'?-y:y)+random()*3-1.5
  }else{
    target.x=(lane==='inside'?-x:x)+random()*2-1
    target.y=Math.max(-10,Math.min(10,target.y))
  }
  return {...options,target,reason:report.label+(expand?' · Expand the zone':' · Attack the edge')}
}
