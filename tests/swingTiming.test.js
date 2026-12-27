import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch, evaluateSwing } from '../src/physics.js'
import { crossingTime } from '../src/box.js'
import { bannerTiming, swingTiming } from '../src/pitchTiming.js'

function play(speed,boxUp=0,offset=0){
  const pitch=makePitch({boxUp})
  pitch.display={speed}
  const swing={time:crossingTime(pitch)+offset}
  return {pitch,swing,result:evaluateSwing(pitch,swing)}
}

test('the input clock scales both the swing lead and error without changing the score',()=>{
  for(const [speed,lead] of [[1,120],[.75,160],[.5,240],[.25,480]]){
    for(const offset of [-.03,0,.03]){
      const record=play(speed,0,offset)
      const {arrival,target,start,label}=swingTiming(record)
      assert.equal(Math.round(arrival-target),lead)
      assert.equal(Math.round(start-target),offset*1000/speed)
      assert.equal(record.result.timingMs,offset*1000)
      const expected=offset===0?'On time':30/speed+' ms '+(offset<0?'early':'late')
      assert.equal(label,expected)
      if(speed!==1)assert.equal(bannerTiming(record),expected+' · '+speed+'×')
    }
  }
})

test('target time follows the chosen stance even if the moving bat hits early',()=>{
  for(const depth of [-12,8]){
    const record=play(.5,depth)
    const {pitch}=record
    pitch.hitTime=pitch.contactPoint.time-.006
    const timing=swingTiming(record)
    assert.equal(timing.arrival,pitch.contactPoint.time*2000)
    assert.equal(timing.label,'On time')
    assert.ok(depth>0?timing.arrival<pitch.duration*2000:timing.arrival>pitch.duration*2000)
  }
})

test('swings in the windup use measured input time and legacy records omit unknown times',()=>{
  const record=play(.5,0,-1)
  const old=swingTiming(record)
  assert.equal(old.start,null)
  assert.equal(old.label,'Before release')
  record.swing.triggerMs=-355
  const timing=swingTiming(record)
  assert.equal(timing.start,-355)
  assert.equal(bannerTiming(record),Math.round(timing.target+355)+' ms early · 0.5×')
  const past=play(1,0,.02)
  delete past.pitch.display
  assert.equal(bannerTiming(past),'20 ms late · 1× reference')
})

test('takes show the target without attributing a swing to the player',()=>{
  const {pitch}=play(.25)
  const record={pitch,swing:null,result:evaluateSwing(pitch,null)}
  const {start,label,target,arrival}=swingTiming(record)
  assert.equal(start,null)
  assert.equal(label,'Take')
  assert.equal(Math.round(arrival-target),480)
  assert.equal(bannerTiming(record),'Caught the zone')
})
