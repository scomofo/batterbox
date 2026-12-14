import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PITCHES, makePitch, evaluateSwing } from '../src/physics.js'
import { TIPS, LESSONS, movementRead, pitchCue } from '../src/tips.js'
import { breakChart } from '../src/breakChart.js'

test('all 17 recognition lessons pair a preset with another pitch and a practice drill',()=>{
  assert.equal(Object.keys(LESSONS).length,PITCHES.length)
  for(const {id} of PITCHES){
    const {early,finish,difference,drill,compare}=LESSONS[id]
    for(const text of [TIPS[id],early,finish,difference,drill])assert.ok(text?.trim())
    assert.notEqual(id,compare)
    assert.ok(PITCHES.some(p=>p.id===compare))
    const p=makePitch({id})
    assert.equal(pitchCue(p,evaluateSwing(p)),TIPS[id])
    assert.ok(movementRead(p).includes(Math.round(p.duration*1000)+' ms'))
  }
})

test('the ball read and chart reflect handedness, atypical spin and a chase',()=>{
  for(const hand of ['L','R']){
    const p=makePitch({hand}),q=makePitch({hand,id:'two-seam'})
    assert.ok(movementRead(p).endsWith(hand==='L'?'right':'left'))
    assert.ok(breakChart(p,q).includes((hand==='L'?'Glove':'Arm')+' side on the left'))
  }
  const unspun=makePitch({rpm:0,target:{x:0,y:-16}})
  assert.match(movementRead(unspun),/little side break/)
  assert.match(pitchCue(unspun,evaluateSwing(unspun)),/gravity alone/)
  assert.match(pitchCue(unspun,evaluateSwing(unspun,{time:0})),/bottom edge/)
})
