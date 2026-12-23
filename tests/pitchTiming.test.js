import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makePitch } from '../src/physics.js'
import { PitchTiming } from '../src/pitchTiming.js'

const fast=makePitch({trackId:'r-ff'})
test('a release pose or catch alone cannot score a skipped delivery',()=>{
  const timing=new PitchTiming(fast,1)
  assert.equal(timing.missed(fast.duration-.001,fast.catchTime),false)
  assert.equal(timing.missed(fast.duration,fast.catchTime),true)
  timing.drawn(-.01)
  timing.drawn(0)
  timing.drawn(fast.duration)
  timing.drawn(fast.catchTime)
  assert.equal(timing.missed(fast.catchTime,fast.catchTime),true)
  assert.equal(timing.display.frames,1)
})
test('earlier contact ends the visible flight window and a delayed swing never extends it',()=>{
  const timing=new PitchTiming(fast,1)
  const early=fast.duration-.012
  assert.equal(timing.missed(early,early),true)
  assert.equal(timing.missed(fast.duration,fast.duration+.014),true)
  for(let i=.01;i<early;i+=.01)timing.drawn(i)
  assert.equal(timing.missed(fast.duration+.2,early),false)
  assert.equal(timing.display.gapMs,10)
})
test('sparse visible pitches still count, including a fresh retry at slow speed',()=>{
  const timing=new PitchTiming(fast,.5,1)
  timing.drawn(.1)
  assert.equal(timing.missed(fast.duration,fast.catchTime),false)
  assert.deepEqual(timing.display,{speed:.5,frames:1,retries:1,gapMs:Math.round((fast.duration-.1)*2000)})
  const next=new PitchTiming(fast,1)
  assert.equal(next.missed(fast.catchTime,fast.catchTime),true)
  assert.deepEqual(next.display,{speed:1,frames:0,retries:0,gapMs:0})
})
