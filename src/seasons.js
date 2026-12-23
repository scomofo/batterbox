// Keep the bulk CSV export in the main app. A saved pitch contains one
// decoded row, so neither the workers nor a replay depend on a table index.
import { makePitch, evaluateSwing } from './physics.js'
import { atDepth } from './tunnel.js'
import { MAJORS } from './roster.js'
import sources from './seasons.json' with {type:'json'}

const types={FF:'four-seam',SI:'sinker',FC:'cutter',SL:'slider',CU:'curveball',KC:'knuckle-curve',CH:'changeup',FS:'splitter',ST:'sweeper'}

// Column order is defined in scripts/savant_seasons.py. Positions are feet
// in Savant coordinates. The optional suffix is absent in the older data.
function decode(source,date,game,row){
  const [ab,no,code,mph,x,y,z,px,pz,vx,vy,vz,ax,ay,az,moveX,moveZ,
    extension=null,effective=null,spin=null,spinAxis=null,arm=null]=row
  return {season:source.key,date,game,ab,no,id:types[code],hand:source.hand,
    reference:source.reference,mph,x,y,z,px,pz,vx,vy,vz,ax,ay,az,moveX,moveZ,
    extension,effective,spin,spinAxis,arm}
}

export const SEASONS=sources.map(source=>{
  const {key,name,year,hand,games,pitcher}=source
  const rows=games.flatMap(([date,game,pitches])=>pitches.map(row=>decode(source,date,game,row)))
  const profile=MAJORS.find(p=>p.id===key)
  // One build and starting point per season, independent of the
  // upcoming throw. Allow up to 12 inches of lateral travel on the rubber.
  // A unit rig can reach roughly 70 inches above the mound in this pose.
  let reach=0,wide=0
  for(const {x,z} of rows){
    const lateral=Math.abs(x*12)
    reach=Math.max(reach,Math.hypot(Math.max(0,lateral-12),12*z-10))
    wide=Math.max(wide,lateral)
  }
  const stature=Math.max(profile?profile.height/72:.96,Math.ceil(reach/70*72)/72)
  // The widest throw can be a tracking outlier. Keep the same start
  // as adjustable practice when the motion has a fitted stance.
  const rubber=profile?.releaseFit?.rubber??Math.min(12,Math.max(0,Math.round(wide-28*stature)))
  const byType=new Map()
  for(const pitch of rows){
    Object.assign(pitch,{stature,rubber,motion:profile?.motion})
    if(!byType.has(pitch.id))byType.set(pitch.id,[])
    byType.get(pitch.id).push(pitch)
  }
  // A few old exports have several inches of pitch-to-pitch noise.
  // Keep the estimated delivery stable within a season. The exact X/Y/Z
  // release is still the hand target on every single throw.
  const median=key=>{
    const ordered=rows.map(p=>p[key]).sort((a,b)=>a-b)
    return ordered[Math.floor(ordered.length/2)]
  }
  const slot=Math.atan2(12*median('z')-10-46*stature,
    Math.max(1,Math.abs(12*median('x'))-rubber-6*stature))*180/Math.PI
  for(const row of rows)if(row.arm==null){
    row.slotEstimate=profile?.armSlot??Math.round(slot)
    row.slotCenter=slot
  }
  const pitches=Array.from(byType,([id,group])=>{
    const sorted=group.slice().sort((a,b)=>a.mph-b.mph)
    const middle=Math.floor(sorted.length/2)
    const sample=sorted[middle]
    const mph=sorted.length%2?sample.mph:(sorted[middle-1].mph+sample.mph)/2
    return {id,rows:group,sample,mph}
  }).sort((a,b)=>b.rows.length-a.rows.length)
  return {key,name,year,hand,pitcher,pitches,rows,games:games.length}
})

export const seasonByKey=id=>SEASONS.find(s=>s.key===id)

// Only pair consecutive pitches from one real plate appearance. Filtering
// a pitch out of the library must never make its neighbors into a pair.
const pairs=new WeakMap()
export function tunnelStarts(season){
  if(pairs.has(season))return pairs.get(season)
  const starts=[]
  const {rows}=season
  for(let i=0;i<rows.length-1;i++){
    const r=rows[i],s=rows[i+1]
    if(r.game!==s.game||r.ab!==s.ab||r.no+1!==s.no||r.id===s.id)continue
    if(12*Math.hypot(r.px-s.px,r.pz-s.pz)<9)continue
    const first=makePitch({savant:r}),second=makePitch({savant:s})
    if(!evaluateSwing(first,null).inZone&&!evaluateSwing(second,null).inZone)continue
    const a=atDepth(first,24),b=atDepth(second,24)
    if(Math.hypot(a.x-b.x,a.y-b.y)<=4)starts.push(i)
  }
  pairs.set(season,starts)
  return starts
}
