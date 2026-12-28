import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HittingDrill } from '../src/hittingDrill.js'
import { Practice, defaults } from '../src/practice.js'
import { Session } from '../src/stats.js'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'
import { SEASONS } from '../src/seasons.js'

const saved=value=>JSON.parse(JSON.stringify(value))
const miss=pitch=>({time:crossingTime(pitch)-.125,x:0,y:0,batMph:68,batter:pitch.batter})

test('a drill reuses the original swing, ignores takes and caps the set at five',()=>{
  const pitch=makePitch({seed:.7})
  const swing=miss(pitch)
  const source=saved({pitch,swing,result:evaluateSwing(pitch,swing)})
  const original=structuredClone(source)
  const drill=new HittingDrill(source,defaults)
  assert.equal(drill.records.length,1)
  const take=drill.next()
  drill.add(take,evaluateSwing(take),null)
  assert.equal(drill.records.length,1)
  for(let i=0;i<4;i++){
    const rep=drill.next()
    assert.ok(!drill.done)
    drill.add(rep,evaluateSwing(rep,swing),swing)
  }
  assert.ok(drill.done)
  assert.equal(drill.next(),null)
  drill.add(pitch,source.result,swing)
  assert.equal(drill.records.length,5)
  assert.deepEqual(source,original)
  assert.equal(new HittingDrill(source,defaults,{fresh:true}).records.length,0)
  assert.equal(new HittingDrill({pitch,result:evaluateSwing(pitch)},defaults).records.length,0)
})

test('an archived pitch restores its delivery and swing setup without replaying the previous hit',()=>{
  for(const options of [{id:'knuckleball',seed:.371},{trackId:'l-ff'},{savant:SEASONS[0].rows[2]}]){
    const pitch=makePitch({...options,boxIn:4,boxUp:-9,batter:'L',windup:2,
      delivery:'Stretch',rhythm:{tempo:.02,lift:1,hands:-1}})
    Object.assign(pitch,{mode:'Hard',camera:'Eyes',profile:'Custom',hitTime:pitch.duration-.007,display:{speed:.5,retries:1}})
    const swing={...miss(pitch),swept:true}
    const record=saved({pitch,swing,result:evaluateSwing(pitch,swing)})
    const settings={...defaults,auto:true}
    const drill=new HittingDrill(record,settings)
    assert.deepEqual(drill.settings,{...defaults,boxIn:4,boxUp:-9,batter:'L',contactPhysics:true,
      mode:'Hard',camera:'Eyes',speed:.5,windup:2,batMph:68})
    const rep=drill.next()
    for(const key of ['seed','profile','motion','contactPoint','release','duration','delivery','windup','rhythm']){
      assert.deepEqual(rep[key],pitch[key],key)
    }
    for(let i=0;i<=20;i++){
      const t=i*pitch.duration/20
      assert.deepEqual(rep.position(t),pitch.position(t))
    }
    assert.deepEqual(settings,{...defaults,auto:true})
    assert.ok(!('hitTime' in rep||'display' in rep))
    rep.hitTime=1
    assert.equal(drill.next().hitTime,undefined)
  }
})

test('drilling a fatigued adaptive pitch leaves scouting, count and workload alone',()=>{
  const practice=new Practice(), session=new Session()
  Object.assign(practice.settings,{delivery:'Stretch',variation:true,fatigue:'Reliever',calling:'Adaptive'})
  practice.useProfile('nolan-ryan')
  let record
  for(let i=0;i<32;i++){
    const p=practice.next(session),swing=miss(p)
    record=session.add(p,evaluateSwing(p,swing),swing)
  }
  const before=saved(session)
  const drill=new HittingDrill(record,practice.settings)
  while(!drill.done){
    const p=drill.next(),swing=miss(p)
    assert.equal(p.mph,record.pitch.mph)
    assert.deepEqual(p.target,record.pitch.target)
    assert.deepEqual(p.rhythm,record.pitch.rhythm)
    assert.ok(!p.workloadKey&&!p.callPlan&&!p.work)
    drill.add(p,evaluateSwing(p,swing),swing)
  }
  assert.deepEqual(saved(session),before)
  const next=practice.next(session)
  assert.equal(next.work.number,33)
  assert.equal(next.callPlan.strikes,session.count.strikes)
})
