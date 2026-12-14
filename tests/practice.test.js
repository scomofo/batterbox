import test from 'node:test'
import assert from 'node:assert/strict'
import { Practice,barrel,heights } from '../src/practice.js'
import { makePitch,evaluateSwing } from '../src/physics.js'
import { ROSTER,AA } from '../src/roster.js'

test('Simple tracks an off-center pitch, but timing still determines contact',()=>{
  const p=makePitch({target:{x:-6,y:10}})
  const s=barrel(p,'Simple',{x:9,y:-5})
  assert.equal(s.x,-6)
  assert.equal(s.y,10)
  assert.ok(evaluateSwing(p,{...s,time:p.duration}).contact)
  assert.ok(!evaluateSwing(p,{...s,time:p.duration-.15}).contact)
})
test('Hard mode uses both the barrel position and attack angle',()=>{
  const p=makePitch({target:{x:4,y:-7}})
  const swing=(path,aim=p.target)=>evaluateSwing(p,{...barrel(p,'Hard',aim,path),time:p.duration})
  assert.ok(swing(1).launchAngle>swing(0).launchAngle)
  assert.ok(swing(-1).launchAngle<swing(0).launchAngle)
  assert.ok(!swing(0,{x:-3,y:10}).contact)
})
test('Short and tall release points differ and preserve the intended location',()=>{
  const short=makePitch({stature:heights.Short})
  const tall=makePitch({stature:heights.Tall})
  assert.ok(tall.release.y>short.release.y+10)
  assert.ok(Math.abs(tall.position(tall.duration).y-short.position(short.duration).y)<1e-4)
})
test('Each profile selects valid pitches with normalized usage',()=>{
  for(const profile of [...ROSTER,...AA]){
    const p=new Practice()
    p.useProfile(profile.id)
    assert.equal(p.blind,true)
    assert.equal(p.sequence.length,24)
    assert.equal(profile.pitches.reduce((sum,v)=>sum+v.weight,0),100)
    for (const entry of profile.pitches) {
      const planned=p.plan(entry.id)
      assert.equal(makePitch(planned).id,entry.id)
      assert.equal(planned.hand,profile.hand)
      assert.ok(Math.abs(planned.mph-entry.mph)<=(profile.scatter?2:0))
    }
  }
})
test('Blind mix uses the previously chosen batch and a manual choice stops the sequence',()=>{
  const practice=new Practice()
  practice.toggleBlind()
  const pending=[...practice.sequence]
  for(const planned of pending){
    const delivery=practice.next()
    for(const key of ['id','seed','hand','mph','rpm','armSlot','target'])assert.deepEqual(delivery[key],planned[key])
  }
  practice.next()
  assert.equal(practice.sequence.length,23)
  practice.pickPitch('knuckleball')
  assert.equal(practice.blind,false)
  assert.equal(practice.next().id,'knuckleball')
})
