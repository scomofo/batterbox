import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateDrill } from '../src/drillStats.js'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'
import { barrel } from '../src/practice.js'
import { initJolt } from '../src/jolt.js'
import { sweepContact } from '../src/sweep.js'
import { SEASONS } from '../src/seasons.js'

const saved=record=>JSON.parse(JSON.stringify(record))
const score=(pitch,swing)=>saved({pitch,swing,result:evaluateSwing(pitch,swing)})
function cut(pitch,ms,aim=barrel(pitch,'Simple')){
  return score(pitch,{...aim,time:crossingTime(pitch)+ms/1000})
}

test('the original swing and four retries include foul contact and exclude takes',()=>{
  const pitch=makePitch({seed:.3})
  const take=score(pitch,null)
  const empty={rows:[],contactPct:null,medianMs:null,followupMedianMs:null}
  assert.deepEqual(calculateDrill([]),empty)
  assert.deepEqual(calculateDrill([take]),empty)
  const records=[take,cut(pitch,-126),cut(pitch,70),take,cut(pitch,14),cut(pitch,-39),cut(pitch,0)]
  const before=structuredClone(records)
  const stats=calculateDrill(records)
  assert.deepEqual(records,before)
  assert.deepEqual(stats.rows.map(r=>r.ms),[-126,70,14,-39,0])
  assert.equal(stats.rows[1].outcome,'Foul ball')
  assert.equal(stats.contactPct,80)
  assert.equal(stats.medianMs,39)
  assert.equal(stats.followupMedianMs,26.5)
  const first=calculateDrill(records.slice(0,2))
  assert.equal(first.contactPct,0)
  assert.equal(first.medianMs,126)
  assert.equal(first.followupMedianMs,null)
})

test('timing compares the actual input to the target at the original playback speed',()=>{
  const pitch=makePitch({trackId:'r-ff',boxUp:-12})
  pitch.display={speed:.5}
  const early=cut(pitch,-30)
  const late=cut(pitch,25)
  const windup=cut(pitch,-800)
  const before=calculateDrill([windup,early,late])
  assert.deepEqual(before.rows.map(r=>r.ms),[null,-60,50])
  assert.equal(before.medianMs,55)
  assert.equal(before.followupMedianMs,55)
  windup.swing.triggerMs=-330
  const [row]=calculateDrill([windup]).rows
  assert.equal(row.ms,Math.round(-330-(crossingTime(pitch)-.12)*2000))
  assert.equal(row.contact,false)
  delete early.pitch.display
  assert.equal(calculateDrill([early]).rows[0].ms,-30)
})

test('barrel offsets follow the saved stance and screen coordinates on manual and recorded pitches',()=>{
  for(const source of [{id:'slider',seed:.3},{trackId:'r-ff'},{savant:SEASONS[0].rows[0]}]){
    for(const boxUp of [-12,8]){
      const pitch=makePitch({...source,boxUp})
      const {x,y}=pitch.contactPoint
      const record=cut(pitch,0,{x:x+3,y:y-2})
      const [row]=calculateDrill([record]).rows
      assert.equal(row.ms,0)
      assert.ok(Math.abs(row.dx-3)<1e-6)
      assert.ok(Math.abs(row.dy+2)<1e-6)
      delete record.swing.x
      assert.equal(calculateDrill([record]).rows[0].dx,null)
    }
  }
  for(const batter of ['R','L']){
    const sign=batter==='L'?-1:1
    const pitch=makePitch({seed:.3,boxIn:2,batter,target:{x:sign*15,y:16}})
    const [row]=calculateDrill([cut(pitch,0)]).rows
    assert.equal(row.dx,-sign*3)
    assert.equal(row.dy,-3)
  }
})

test('3D and Standard measure the same committed aim even when first touch shifts the flight clock',async()=>{
  const pitch=makePitch({batter:'R',seed:.3,boxUp:6})
  const swing={...barrel(pitch,'Simple'),time:crossingTime(pitch),batMph:74,swept:true}
  swing.y-=1
  swing.impact=sweepContact(pitch,swing,await initJolt())
  assert.ok(swing.impact)
  pitch.hitTime=swing.impact.time
  assert.notEqual(pitch.hitTime,crossingTime(pitch))
  const standard=cut(pitch,0,{x:swing.x,y:swing.y})
  const {rows}=calculateDrill([score(pitch,swing),standard])
  for(const row of rows){
    assert.equal(row.ms,0)
    assert.equal(row.dx,0)
    assert.equal(row.dy,-1)
    assert.ok(row.contact)
  }
})
